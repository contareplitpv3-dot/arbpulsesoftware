import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Activity, BookOpen, Bot, History, Link2, LogOut, Power, TrendingUp } from 'lucide-react';
import type {
  ArbitrageOpportunity,
  AutoTradeConfig,
  ExchangeCredentialMeta,
  ExchangeId,
  ExchangeInfo,
  ExecutedTrade,
  FilterState,
  MarketSnapshotResponse,
  QuoteCurrency,
  ServerInfoResponse,
  TelemetryPoint,
} from './types/arbitrage';
import {
  DEFAULT_USD_TO_BRL,
  filterAndSortOpportunities,
  formatMoney,
  formatPercent,
  sweepOrderBook,
} from './utils/arbitrageEngine';
import { playPulseAlert } from './utils/audioAlert';
import { AssetLogo } from './components/AssetLogo';
import {
  DEFAULT_AUTO_TRADE_CONFIG,
  loadPersistedState,
  savePersistedState,
  type PersistedExchangePrefs,
} from './utils/storage';
import { LivePerformanceChart } from './components/LivePerformanceChart';
import { OpportunityTable } from './components/OpportunityTable';
import { OrderBookAuditor } from './components/OrderBookAuditor';
import { AutoTradeView } from './components/AutoTradeView';
import { ExchangesView } from './components/ExchangesView';
import { HistoryView } from './components/HistoryView';
import { ManualView } from './components/ManualView';
import { ConnectExchangeModal } from './components/ConnectExchangeModal';
import { HomeView, type AuthUser } from './components/HomeView';

type NavTab = 'scanner' | 'autotrade' | 'exchanges' | 'manual' | 'history';

const NAV_ITEMS: Array<{ id: NavTab; label: string; icon: typeof TrendingUp }> = [
  { id: 'scanner', label: 'Scanner', icon: TrendingUp },
  { id: 'autotrade', label: 'Auto Trade', icon: Bot },
  { id: 'exchanges', label: 'Corretoras', icon: Link2 },
  { id: 'manual', label: 'Manual', icon: BookOpen },
  { id: 'history', label: 'Histórico', icon: History },
];

export default function App() {
  const persisted = useMemo(() => loadPersistedState(), []);

  // Session token kept strictly in memory (never in localStorage/sessionStorage)
  const [authToken, setAuthToken] = useState<string | null>(null);
  const [authUser, setAuthUser] = useState<AuthUser | null>(null);

  const [activeTab, setActiveTab] = useState<NavTab>('scanner');
  const [currency, setCurrency] = useState<QuoteCurrency>(persisted.currency ?? 'USDT');
  const [viewMode, setViewMode] = useState<'list' | 'catalog'>(persisted.viewMode ?? 'list');
  const [usdToBrl, setUsdToBrl] = useState<number>(DEFAULT_USD_TO_BRL);
  const [totalPairsTracked, setTotalPairsTracked] = useState<number>(211);
  const [opportunities, setOpportunities] = useState<ArbitrageOpportunity[]>([]);
  const [exchanges, setExchanges] = useState<ExchangeInfo[]>([]);
  const [exchangePrefs, setExchangePrefs] = useState<Partial<Record<ExchangeId, PersistedExchangePrefs>>>(
    persisted.exchangePrefs ?? {}
  );
  const [autoTrade, setAutoTrade] = useState<AutoTradeConfig>({
    ...DEFAULT_AUTO_TRADE_CONFIG,
    ...(persisted.autoTrade ?? {}),
  });
  const [trades, setTrades] = useState<ExecutedTrade[]>(persisted.trades ?? []);
  const [telemetry, setTelemetry] = useState<TelemetryPoint[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [streamError, setStreamError] = useState<string | null>(null);
  const [auditedId, setAuditedId] = useState<string | null>(null);
  const [connectExchangeId, setConnectExchangeId] = useState<ExchangeId | null>(null);
  const [credentialsMap, setCredentialsMap] = useState<Partial<Record<ExchangeId, ExchangeCredentialMeta>>>({});
  const [serverInfo, setServerInfo] = useState<ServerInfoResponse | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [lastBotStatus, setLastBotStatus] = useState<string>('Aguardando ativação do usuário.');

  const [filters, setFilters] = useState<FilterState>({
    search: '',
    minSpreadPct: 0,
    onlyWithLiquidity: false,
    onlyOpenNetworks: false,
    buyExchangeFilter: 'all',
    sellExchangeFilter: 'all',
    sortBy: 'grossSpreadPct',
    sortDir: 'desc',
    auditCapitalUsdt: persisted.auditCapitalUsdt ?? 500,
  });

  const lastAlertAtRef = useRef<number>(0);
  const lastAutoRunAtRef = useRef<number>(0);
  const tradesRef = useRef<ExecutedTrade[]>(trades);
  const exchangesRef = useRef<ExchangeInfo[]>([]);
  const exchangePrefsRef = useRef(exchangePrefs);
  const autoTradeRef = useRef(autoTrade);
  const currencyRef = useRef(currency);
  const usdToBrlRef = useRef(usdToBrl);

  useEffect(() => { tradesRef.current = trades; }, [trades]);
  useEffect(() => { exchangePrefsRef.current = exchangePrefs; }, [exchangePrefs]);
  useEffect(() => { autoTradeRef.current = autoTrade; }, [autoTrade]);
  useEffect(() => { currencyRef.current = currency; }, [currency]);
  useEffect(() => { usdToBrlRef.current = usdToBrl; }, [usdToBrl]);

  // Persist user settings and trade ledger
  useEffect(() => {
    savePersistedState({
      currency,
      auditCapitalUsdt: filters.auditCapitalUsdt,
      viewMode,
      autoTrade,
      exchangePrefs,
      trades,
    });
  }, [currency, filters.auditCapitalUsdt, viewMode, autoTrade, exchangePrefs, trades]);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
  }, []);

  useEffect(() => {
    if (!toastMsg) return;
    const t = setTimeout(() => setToastMsg(null), 3200);
    return () => clearTimeout(t);
  }, [toastMsg]);

  // Merge backend exchange telemetry with user local preferences/balances
  const mergedExchanges = useMemo<ExchangeInfo[]>(() => {
    return exchanges.map((ex) => {
      const pref = exchangePrefs[ex.id];
      if (!pref) return ex;
      return {
        ...ex,
        enabledForScan: pref.enabledForScan,
        isAttackPool: pref.isAttackPool,
        balanceUsdt: pref.balanceUsdt,
      };
    });
  }, [exchanges, exchangePrefs]);

  useEffect(() => { exchangesRef.current = mergedExchanges; }, [mergedExchanges]);

  const exchangesMap = useMemo(() => {
    const map = new Map<ExchangeId, ExchangeInfo>();
    for (const ex of mergedExchanges) map.set(ex.id, ex);
    return map;
  }, [mergedExchanges]);

  const enabledExchangeIds = useMemo(
    () => new Set<ExchangeId>(mergedExchanges.filter((e) => e.enabledForScan).map((e) => e.id)),
    [mergedExchanges]
  );

  const feeLookup = useCallback(
    (id: ExchangeId) => exchangesMap.get(id)?.takerFeePct ?? 0.1,
    [exchangesMap]
  );

  const executeTrade = useCallback(
    (opp: ArbitrageOpportunity, capitalUsdt: number, origin: 'manual' | 'auto_trade') => {
      const currentExchanges = exchangesRef.current;
      const exMap = new Map<ExchangeId, ExchangeInfo>();
      for (const e of currentExchanges) exMap.set(e.id, e);
      const buyEx = exMap.get(opp.buyExchange);
      const sellEx = exMap.get(opp.sellExchange);

      const audit = sweepOrderBook({
        capitalUsdt,
        buyAsks: opp.buyBook,
        sellBids: opp.sellBook,
        buyFeePct: buyEx?.takerFeePct ?? 0.1,
        sellFeePct: sellEx?.takerFeePct ?? 0.1,
        networkFeeUsdt: opp.network.feeUsdt,
      });

      const trade: ExecutedTrade = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        timestamp: Date.now(),
        symbol: opp.symbol,
        buyExchange: opp.buyExchange,
        sellExchange: opp.sellExchange,
        capitalUsdt,
        grossSpreadPct: audit.grossSpreadPct,
        effectiveSpreadPct: audit.effectiveSpreadPct,
        totalSlippagePct: audit.totalSlippagePct,
        totalFeesUsdt: audit.totalFeesUsdt,
        netProfitUsdt: audit.netProfitUsdt,
        roiPct: audit.roiPct,
        network: opp.network.network,
        origin,
        mode: autoTradeRef.current.mode,
        status: audit.valid ? 'completed' : 'partial',
      };

      setTrades((prev) => [trade, ...prev]);

      // Smart capital repositioning across buy -> sell exchange (mirrors transcript workflow)
      if (autoTradeRef.current.repositionCapital || origin === 'manual') {
        setExchangePrefs((prev) => {
          const next = { ...prev };
          const curBuy = next[opp.buyExchange] ?? {
            enabledForScan: buyEx?.enabledForScan ?? true,
            isAttackPool: buyEx?.isAttackPool ?? true,
            balanceUsdt: buyEx?.balanceUsdt ?? 1000,
          };
          const curSell = next[opp.sellExchange] ?? {
            enabledForScan: sellEx?.enabledForScan ?? true,
            isAttackPool: sellEx?.isAttackPool ?? true,
            balanceUsdt: sellEx?.balanceUsdt ?? 1000,
          };

          next[opp.buyExchange] = {
            ...curBuy,
            balanceUsdt: Math.max(0, Math.round((curBuy.balanceUsdt - capitalUsdt) * 100) / 100),
          };
          next[opp.sellExchange] = {
            ...curSell,
            isAttackPool: true, // Destination exchange becomes next attack hub
            balanceUsdt: Math.max(
              0,
              Math.round((curSell.balanceUsdt + capitalUsdt + audit.netProfitUsdt) * 100) / 100
            ),
          };
          return next;
        });
      }

      if (autoTradeRef.current.soundAlertEnabled) {
        playPulseAlert('trade');
      }

      const formattedNet = formatMoney(audit.netProfitUsdt, currencyRef.current, usdToBrlRef.current, {
        signed: true,
      });
      showToast(
        `${origin === 'auto_trade' ? 'Auto Trade' : 'Ordem executada'}: ${opp.symbol} (${formattedNet})`
      );
      if (origin === 'auto_trade') {
        setLastBotStatus(
          `Última execução: ${opp.symbol} (${opp.buyExchange.toUpperCase()} → ${opp.sellExchange.toUpperCase()}) com ${formattedNet}.`
        );
      }
    },
    [showToast]
  );

  // Process incoming 1-second snapshot
  const applySnapshot = useCallback(
    (snap: MarketSnapshotResponse) => {
      setLoading(false);
      setStreamError(null);
      setUsdToBrl(snap.usdToBrl);
      setTotalPairsTracked(snap.totalPairsTracked);
      setOpportunities(snap.opportunities);
      setExchanges(snap.exchanges);

      const bestSpread = snap.opportunities.reduce((max, o) => Math.max(max, o.grossSpreadPct), 0);
      const avgSpread =
        snap.opportunities.length > 0
          ? snap.opportunities.reduce((sum, o) => sum + o.grossSpreadPct, 0) / snap.opportunities.length
          : 0;
      const totalLiq = snap.opportunities.reduce((sum, o) => sum + o.liquidityUsdt, 0);
      const cumProfit = tradesRef.current.reduce((sum, t) => sum + t.netProfitUsdt, 0);
      const label = new Date(snap.timestamp).toLocaleTimeString('pt-BR', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      });

      setTelemetry((prev) => [
        ...prev.slice(-179),
        {
          timestamp: snap.timestamp,
          label,
          cumulativeProfitUsdt: cumProfit,
          bestSpreadPct: bestSpread,
          avgSpreadPct: avgSpread,
          totalLiquidityUsdt: totalLiq,
        },
      ]);

      // In-dashboard sound alert for strong spreads
      const cfg = autoTradeRef.current;
      const now = Date.now();
      if (
        cfg.soundAlertEnabled &&
        bestSpread >= cfg.soundAlertMinSpreadPct &&
        now - lastAlertAtRef.current > 45_000
      ) {
        lastAlertAtRef.current = now;
        playPulseAlert('opportunity');
      }

      // Autonomous Auto Trade execution check
      if (cfg.enabled && now - lastAutoRunAtRef.current >= cfg.intervalSeconds * 1000) {
        const curEx = exchangesRef.current.length > 0 ? exchangesRef.current : snap.exchanges;
        const exMap = new Map<ExchangeId, ExchangeInfo>();
        for (const e of curEx) exMap.set(e.id, e);

        let bestCandidate: { opp: ArbitrageOpportunity; profit: number } | null = null;
        for (const opp of snap.opportunities) {
          const buyEx = exMap.get(opp.buyExchange);
          const sellEx = exMap.get(opp.sellExchange);
          if (buyEx && !buyEx.enabledForScan) continue;
          if (sellEx && !sellEx.enabledForScan) continue;
          if (cfg.restrictBuyToAttackPool && buyEx && !buyEx.isAttackPool) continue;
          if (cfg.fastNetworkOnly && (opp.network.status !== 'open' || opp.network.estimatedMinutes > cfg.maxNetworkMinutes)) {
            continue;
          }

          const audit = sweepOrderBook({
            capitalUsdt: cfg.capitalPerTradeUsdt,
            buyAsks: opp.buyBook,
            sellBids: opp.sellBook,
            buyFeePct: buyEx?.takerFeePct ?? 0.1,
            sellFeePct: sellEx?.takerFeePct ?? 0.1,
            networkFeeUsdt: opp.network.feeUsdt,
          });

          if (
            audit.valid &&
            audit.effectiveSpreadPct >= cfg.minNetSpreadPct &&
            audit.netProfitUsdt >= cfg.minNetProfitUsdt &&
            audit.totalSlippagePct <= cfg.maxSlippagePct
          ) {
            if (!bestCandidate || audit.netProfitUsdt > bestCandidate.profit) {
              bestCandidate = { opp, profit: audit.netProfitUsdt };
            }
          }
        }

        lastAutoRunAtRef.current = now;
        if (bestCandidate) {
          executeTrade(bestCandidate.opp, cfg.capitalPerTradeUsdt, 'auto_trade');
        } else {
          setLastBotStatus(
            `Varrendo ${snap.opportunities.length} pares · Nenhuma rota atingiu lucro mín. e limite de slippage.`
          );
        }
      }
    },
    [executeTrade]
  );

  // Connect to 1-second SSE stream only after the user signs in
  useEffect(() => {
    if (!authUser) return;
    let closed = false;
    let source: EventSource | null = null;
    let fallbackInterval: ReturnType<typeof setInterval> | null = null;

    const startPolling = () => {
      if (fallbackInterval) return;
      const poll = async () => {
        try {
          const res = await fetch('/api/market/snapshot');
          if (!res.ok) throw new Error('Falha ao buscar mercado');
          const data = (await res.json()) as MarketSnapshotResponse;
          if (!closed) applySnapshot(data);
        } catch {
          if (!closed) setStreamError('Sem conexão temporária com o servidor de cotações.');
        }
      };
      void poll();
      fallbackInterval = setInterval(() => void poll(), 1000);
    };

    try {
      source = new EventSource('/api/market/stream');
      source.onmessage = (evt) => {
        if (closed) return;
        try {
          const snap = JSON.parse(evt.data) as MarketSnapshotResponse;
          applySnapshot(snap);
        } catch {
          // ignore malformed event
        }
      };
      source.onerror = () => {
        source?.close();
        source = null;
        startPolling();
      };
    } catch {
      startPolling();
    }

    return () => {
      closed = true;
      source?.close();
      if (fallbackInterval) clearInterval(fallbackInterval);
    };
  }, [applySnapshot, authUser]);

  const filteredOpportunities = useMemo(
    () =>
      filterAndSortOpportunities({
        opportunities,
        filters,
        enabledExchangeIds,
        feeLookup,
      }),
    [opportunities, filters, enabledExchangeIds, feeLookup]
  );

  const auditedOpportunity = useMemo(
    () => opportunities.find((o) => o.id === auditedId) ?? null,
    [opportunities, auditedId]
  );

  // KPI calculations
  const kpis = useMemo(() => {
    const totalProfit = trades.reduce((acc, t) => acc + t.netProfitUsdt, 0);
    const liquidCount = opportunities.filter((o) => o.hasLiquidity).length;
    const avgSpread =
      opportunities.length > 0
        ? opportunities.reduce((sum, o) => sum + o.grossSpreadPct, 0) / opportunities.length
        : 0;
    const bestOpp = opportunities.reduce<ArbitrageOpportunity | null>(
      (best, cur) => (!best || cur.grossSpreadPct > best.grossSpreadPct ? cur : best),
      null
    );
    return { totalProfit, liquidCount, avgSpread, bestOpp };
  }, [trades, opportunities]);

  const handleToggleScan = (id: ExchangeId) => {
    const ex = exchangesMap.get(id);
    if (!ex) return;
    setExchangePrefs((prev) => ({
      ...prev,
      [id]: {
        enabledForScan: !ex.enabledForScan,
        isAttackPool: ex.isAttackPool,
        balanceUsdt: ex.balanceUsdt,
      },
    }));
  };

  const handleToggleAttackPool = (id: ExchangeId) => {
    const ex = exchangesMap.get(id);
    if (!ex) return;
    setExchangePrefs((prev) => ({
      ...prev,
      [id]: {
        enabledForScan: ex.enabledForScan,
        isAttackPool: !ex.isAttackPool,
        balanceUsdt: ex.balanceUsdt,
      },
    }));
  };

  const handleUpdateBalance = (id: ExchangeId, balanceUsdt: number) => {
    const ex = exchangesMap.get(id);
    if (!ex) return;
    setExchangePrefs((prev) => ({
      ...prev,
      [id]: {
        enabledForScan: ex.enabledForScan,
        isAttackPool: ex.isAttackPool,
        balanceUsdt,
      },
    }));
  };

  const handlePingExchange = async (id: ExchangeId) => {
    const res = await fetch(`/api/exchanges/ping/${encodeURIComponent(id)}`, { method: 'POST' });
    if (!res.ok) return;
    const updated = (await res.json()) as ExchangeInfo;
    setExchanges((prev) => prev.map((e) => (e.id === id ? updated : e)));
    showToast(`${updated.name}: ${updated.latencyMs}ms`);
  };

  // Load per-user masked exchange credentials and VPS info after login
  useEffect(() => {
    if (!authToken || !authUser) {
      setCredentialsMap({});
      setServerInfo(null);
      return;
    }
    let cancelled = false;
    const headers = { Authorization: `Bearer ${authToken}` };

    void (async () => {
      try {
        const [credRes, infoRes] = await Promise.all([
          fetch('/api/credentials', { headers }),
          fetch('/api/server/info', { headers }),
        ]);
        if (!cancelled && credRes.ok) {
          const data = (await credRes.json()) as { credentials: ExchangeCredentialMeta[] };
          const nextMap: Partial<Record<ExchangeId, ExchangeCredentialMeta>> = {};
          for (const c of data.credentials) nextMap[c.exchangeId] = c;
          setCredentialsMap(nextMap);
        }
        if (!cancelled && infoRes.ok) {
          const info = (await infoRes.json()) as ServerInfoResponse;
          setServerInfo(info);
        }
      } catch {
        // Non-fatal on transient reconnect
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [authToken, authUser]);

  const handleSaveCredential = useCallback(
    async (payload: {
      exchangeId: ExchangeId;
      apiKey: string;
      apiSecret: string;
      passphrase?: string;
      label?: string;
    }) => {
      if (!authToken) return { ok: false, error: 'Sessão expirada. Entre novamente.' };
      try {
        const res = await fetch(`/api/credentials/${encodeURIComponent(payload.exchangeId)}`, {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${authToken}`,
          },
          body: JSON.stringify({
            apiKey: payload.apiKey,
            apiSecret: payload.apiSecret,
            passphrase: payload.passphrase,
            label: payload.label,
            testNow: true,
          }),
        });
        const data = (await res.json()) as { error?: string; credential?: ExchangeCredentialMeta | null };
        if (!res.ok) return { ok: false, error: data.error || 'Erro ao salvar chave.' };
        if (data.credential) {
          setCredentialsMap((prev) => ({ ...prev, [payload.exchangeId]: data.credential! }));
          showToast(
            data.credential.lastTestOk === false
              ? `Chave salva (${payload.exchangeId.toUpperCase()} retornou alerta)`
              : `${payload.exchangeId.toUpperCase()} conectada`
          );
        }
        return { ok: true, credential: data.credential };
      } catch {
        return { ok: false, error: 'Falha de conexão com o servidor.' };
      }
    },
    [authToken, showToast]
  );

  const handleTestCredential = useCallback(
    async (exchangeId: ExchangeId) => {
      if (!authToken) return { ok: false, error: 'Sessão expirada. Entre novamente.' };
      try {
        const res = await fetch(`/api/credentials/${encodeURIComponent(exchangeId)}/test`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${authToken}` },
        });
        const data = (await res.json()) as { error?: string; credential?: ExchangeCredentialMeta | null };
        if (!res.ok) return { ok: false, error: data.error || 'Falha ao testar conexão.' };
        if (data.credential) {
          setCredentialsMap((prev) => ({ ...prev, [exchangeId]: data.credential! }));
        }
        return { ok: true, credential: data.credential };
      } catch {
        return { ok: false, error: 'Falha de conexão com o servidor.' };
      }
    },
    [authToken]
  );

  const handleDeleteCredential = useCallback(
    async (exchangeId: ExchangeId) => {
      if (!authToken) return { ok: false, error: 'Sessão expirada. Entre novamente.' };
      try {
        const res = await fetch(`/api/credentials/${encodeURIComponent(exchangeId)}`, {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${authToken}` },
        });
        if (!res.ok) return { ok: false, error: 'Não foi possível desconectar.' };
        setCredentialsMap((prev) => {
          const next = { ...prev };
          delete next[exchangeId];
          return next;
        });
        showToast(`${exchangeId.toUpperCase()} desconectada`);
        return { ok: true };
      } catch {
        return { ok: false, error: 'Falha de conexão com o servidor.' };
      }
    },
    [authToken, showToast]
  );

  const handleAuthenticated = useCallback(({ token, user }: { token: string; user: AuthUser }) => {
    setAuthToken(token);
    setAuthUser(user);
    setActiveTab('scanner');
    setLoading(true);
    setStreamError(null);
    showToast(`Bem-vindo, ${user.name}`);
  }, [showToast]);

  const handleLogout = useCallback(async () => {
    const token = authToken;
    setAuthToken(null);
    setAuthUser(null);
    setAuditedId(null);
    setConnectExchangeId(null);
    setCredentialsMap({});
    setServerInfo(null);
    setOpportunities([]);
    setTelemetry([]);
    setAutoTrade((prev) => ({ ...prev, enabled: false }));
    if (token) {
      try {
        await fetch('/api/auth/logout', {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}` },
        });
      } catch {
        // Ignore network failure on client logout
      }
    }
  }, [authToken]);

  if (!authUser) {
    return <HomeView onAuthenticated={handleAuthenticated} />;
  }

  return (
    <div className="min-h-screen text-[#F5F5FA] flex flex-col">
      {/* Top Bar Contract: Brand — Nav Links — Primary Action */}
      <header className="sticky top-0 z-30 h-16 border-b border-[#1E1E2E] bg-[#06060A] neon-header-line">
        <div className="max-w-[1440px] mx-auto h-full px-4 sm:px-6 flex items-center justify-between md:grid md:grid-cols-[1fr_auto_1fr] gap-4">
          {/* Zone 1: Single-line Brand Wordmark */}
          <div className="flex items-center justify-start">
            <button
              type="button"
              onClick={() => setActiveTab('scanner')}
              className="inline-flex items-center gap-2 text-lg font-bold tracking-tight text-[#F5F5FA] whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Activity className="w-5 h-5 text-[#FF7E1D] neon-logo-glow shrink-0" />
              <span>
                ARB<span className="neon-text-orange">PULSE</span>
              </span>
            </button>
          </div>

          {/* Zone 2: Clean single-line navigation links pinned to true center */}
          <nav aria-label="Navegação principal" className="hidden md:flex items-center justify-center gap-7 text-sm font-medium">
            {NAV_ITEMS.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`py-1 border-b-2 transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'border-[#FF7E1D] text-[#F5F5FA] neon-nav-active'
                      : 'border-transparent text-[#A1A1B5] hover:text-[#F5F5FA]'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Single Primary Action + Compact Logout */}
          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => {
                const next = !autoTrade.enabled;
                setAutoTrade((prev) => ({ ...prev, enabled: next }));
                setLastBotStatus(
                  next ? 'Auto Trade ativo — analisando liquidez em tempo real.' : 'Auto Trade pausado pelo usuário.'
                );
                showToast(next ? 'Auto Trade ativado' : 'Auto Trade pausado');
              }}
              className={`inline-flex items-center gap-2 px-3.5 sm:px-4 py-2 rounded-xl text-xs font-bold transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                autoTrade.enabled
                  ? 'cyber-btn-neon'
                  : 'bg-[#12121B] border border-[#FF6B00]/45 text-[#F5F5FA] hover:border-[#FF8A2B] hover:shadow-[0_0_16px_-4px_rgba(255,107,0,0.6)]'
              }`}
            >
              <Power className="w-3.5 h-3.5" />
              <span>{autoTrade.enabled ? 'Robô ativo' : 'Ativar robô'}</span>
            </button>
            <button
              type="button"
              onClick={() => void handleLogout()}
              aria-label={`Sair da conta (${authUser.email})`}
              title={`Sair (${authUser.name})`}
              className="p-2 rounded-xl bg-[#0C0C14] border border-[#222233] text-[#A1A1B5] hover:text-[#F5F5FA] hover:border-[#FF4D6A]/50 transition-colors cursor-pointer shrink-0"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-[1440px] w-full mx-auto px-4 sm:px-6 pt-6 pb-24 md:pb-10">
        {streamError && (
          <div className="mb-4 rounded-xl bg-[#1D0D13] border border-[#FF4D6A]/40 px-4 py-2.5 text-xs text-center text-[#FF9BAE]">
            {streamError}
          </div>
        )}

        {activeTab === 'scanner' && (
          <div className="flex flex-col gap-6">
            {/* Centered Compact Context Strip */}
            <div className="flex flex-col items-center text-center gap-3">
              <div className="max-w-2xl">
                <h1 className="text-xl sm:text-2xl font-bold text-[#F5F5FA] tracking-tight">
                  Scanner em tempo real
                </h1>
                <p className="text-xs sm:text-sm text-[#A1A1B5] mt-1 tabular-nums">
                  {totalPairsTracked} pares monitorados em {mergedExchanges.length} corretoras · Clique em qualquer oportunidade para auditar liquidez e slippage.
                </p>
              </div>

              <div className="flex items-center justify-center bg-[#08080E] border border-[#222233] rounded-xl p-1">
                {(['USDT', 'BRL'] as const).map((cur) => (
                  <button
                    key={cur}
                    type="button"
                    onClick={() => setCurrency(cur)}
                    className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-all cursor-pointer whitespace-nowrap ${
                      currency === cur
                        ? 'cyber-btn-neon'
                        : 'text-[#A1A1B5] hover:text-[#F5F5FA]'
                    }`}
                  >
                    {cur}
                  </button>
                ))}
              </div>
            </div>

            {/* 4-Column Centered KPI Strip */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="cyber-panel cyber-panel-hover rounded-2xl p-4 flex flex-col items-center justify-center text-center">
                <div className="text-xs text-[#A1A1B5]">Lucro da sessão</div>
                <div
                  className={`tabular-nums text-xl sm:text-2xl font-bold mt-1 ${
                    kpis.totalProfit >= 0 ? 'neon-text-green' : 'neon-text-red'
                  }`}
                >
                  {formatMoney(kpis.totalProfit, currency, usdToBrl, { signed: true })}
                </div>
                <div className="text-[11px] text-[#6E6E85] mt-0.5 tabular-nums">
                  {trades.length} {trades.length === 1 ? 'operação' : 'operações'}
                </div>
              </div>

              <div className="cyber-panel cyber-panel-hover rounded-2xl p-4 flex flex-col items-center justify-center text-center">
                <div className="text-xs text-[#A1A1B5]">Maior spread agora</div>
                <div className="tabular-nums text-xl sm:text-2xl font-bold neon-text-orange mt-1">
                  {kpis.bestOpp ? formatPercent(kpis.bestOpp.grossSpreadPct) : '0,00%'}
                </div>
                <div className="text-[11px] text-[#6E6E85] mt-0.5 flex items-center justify-center gap-1.5 min-w-0 max-w-full">
                  {kpis.bestOpp ? (
                    <>
                      <AssetLogo symbol={kpis.bestOpp.baseAsset} size="xs" />
                      <span className="truncate">
                        {`${kpis.bestOpp.symbol} · ${kpis.bestOpp.buyExchange.toUpperCase()} → ${kpis.bestOpp.sellExchange.toUpperCase()}`}
                      </span>
                    </>
                  ) : (
                    <span>Carregando...</span>
                  )}
                </div>
              </div>

              <div className="cyber-panel cyber-panel-hover rounded-2xl p-4 flex flex-col items-center justify-center text-center">
                <div className="text-xs text-[#A1A1B5] truncate max-w-full">Com liquidez</div>
                <div className="tabular-nums text-xl sm:text-2xl font-bold text-[#F5F5FA] mt-1">
                  {kpis.liquidCount}
                  <span className="text-sm font-normal text-[#6E6E85]"> / {opportunities.length}</span>
                </div>
                <div className="text-[11px] text-[#6E6E85] mt-0.5 truncate max-w-full">Redes abertas e book ativo</div>
              </div>

              <div className="cyber-panel cyber-panel-hover rounded-2xl p-4 flex flex-col items-center justify-center text-center">
                <div className="text-xs text-[#A1A1B5]">Spread médio ativo</div>
                <div className="tabular-nums text-xl sm:text-2xl font-bold text-[#F5F5FA] mt-1">
                  {formatPercent(kpis.avgSpread)}
                </div>
                <div className="text-[11px] text-[#6E6E85] mt-0.5 tabular-nums">
                  USD/BRL R$ {usdToBrl.toFixed(2).replace('.', ',')}
                </div>
              </div>
            </div>

            {/* Real-time Chart */}
            <LivePerformanceChart points={telemetry} currency={currency} usdToBrl={usdToBrl} />

            {/* Scanner Table */}
            {loading ? (
              <div className="cyber-panel rounded-2xl p-6 flex flex-col gap-3">
                {[0, 1, 2, 3, 4].map((i) => (
                  <div key={i} className="h-10 rounded-lg bg-[#161622] animate-pulse" />
                ))}
              </div>
            ) : (
              <OpportunityTable
                opportunities={filteredOpportunities}
                exchanges={mergedExchanges}
                exchangesMap={exchangesMap}
                filters={filters}
                onChangeFilters={(next) => setFilters((prev) => ({ ...prev, ...next }))}
                viewMode={viewMode}
                onChangeViewMode={setViewMode}
                currency={currency}
                usdToBrl={usdToBrl}
                onAudit={(opp) => setAuditedId(opp.id)}
              />
            )}
          </div>
        )}

        {activeTab === 'autotrade' && (
          <AutoTradeView
            config={autoTrade}
            onChangeConfig={(next) => setAutoTrade((prev) => ({ ...prev, ...next }))}
            exchanges={mergedExchanges}
            onToggleAttackPool={handleToggleAttackPool}
            trades={trades}
            currency={currency}
            usdToBrl={usdToBrl}
            lastBotStatus={lastBotStatus}
          />
        )}

        {activeTab === 'exchanges' && (
          <ExchangesView
            exchanges={mergedExchanges}
            credentialsMap={credentialsMap}
            serverInfo={serverInfo}
            currency={currency}
            usdToBrl={usdToBrl}
            onToggleScan={handleToggleScan}
            onToggleAttackPool={handleToggleAttackPool}
            onUpdateBalance={handleUpdateBalance}
            onPingExchange={handlePingExchange}
            onOpenConnect={(id) => setConnectExchangeId(id)}
            onOpenManual={() => setActiveTab('manual')}
          />
        )}

        {activeTab === 'manual' && (
          <ManualView
            serverInfo={serverInfo}
            onGoToExchanges={() => setActiveTab('exchanges')}
            onGoToScanner={() => setActiveTab('scanner')}
          />
        )}

        {activeTab === 'history' && (
          <HistoryView
            trades={trades}
            currency={currency}
            usdToBrl={usdToBrl}
            onClearHistory={() => {
              setTrades([]);
              showToast('Histórico limpo');
            }}
          />
        )}
      </main>

      {/* Mobile Bottom Navigation (compact <= 64px) */}
      <nav
        aria-label="Navegação móvel"
        className="md:hidden fixed bottom-0 inset-x-0 z-30 h-16 bg-[#08080E] border-t border-[#1E1E2E] grid grid-cols-5"
      >
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className={`flex flex-col items-center justify-center gap-1 text-[11px] font-semibold transition-colors cursor-pointer ${
                active ? 'neon-text-orange' : 'text-[#6E6E85]'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span className="truncate">{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Order Book Auditor Drawer */}
      {auditedOpportunity && (
        <OrderBookAuditor
          opportunity={auditedOpportunity}
          exchangesMap={exchangesMap}
          capitalUsdt={filters.auditCapitalUsdt}
          onChangeCapital={(cap) => setFilters((prev) => ({ ...prev, auditCapitalUsdt: cap }))}
          currency={currency}
          usdToBrl={usdToBrl}
          onClose={() => setAuditedId(null)}
          onExecute={(opp, cap) => {
            executeTrade(opp, cap, 'manual');
            setAuditedId(null);
          }}
        />
      )}

      {/* Connect Exchange API Key Modal */}
      {connectExchangeId && exchangesMap.get(connectExchangeId) && (
        <ConnectExchangeModal
          exchange={exchangesMap.get(connectExchangeId)!}
          credential={credentialsMap[connectExchangeId] ?? null}
          serverInfo={serverInfo}
          currency={currency}
          usdToBrl={usdToBrl}
          onClose={() => setConnectExchangeId(null)}
          onSave={handleSaveCredential}
          onTest={handleTestCredential}
          onDelete={handleDeleteCredential}
        />
      )}

      {/* Subtle Toast Notification (in-dashboard, no Telegram) */}
      {toastMsg && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-20 md:bottom-6 right-4 sm:right-6 z-50 bg-[#10101A] neon-ring-orange border text-[#F5F5FA] px-4 py-2.5 rounded-xl text-xs font-semibold shadow-lg"
        >
          {toastMsg}
        </div>
      )}
    </div>
  );
}
