import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Loader2,
  Play,
  RefreshCw,
  ShieldAlert,
  X,
  Zap,
} from 'lucide-react';
import type {
  ArbitrageOpportunity,
  ExchangeCredentialMeta,
  ExchangeId,
  ExchangeInfo,
  OrderBookLevel,
  QuoteCurrency,
} from '../types/arbitrage';
import {
  buildProfitCurve,
  findOptimalCapital,
  formatCryptoPrice,
  formatMoney,
  formatPercent,
  sweepOrderBook,
} from '../utils/arbitrageEngine';
import { AssetLogo } from './AssetLogo';

interface OrderBookAuditorProps {
  opportunity: ArbitrageOpportunity;
  exchangesMap: Map<ExchangeId, ExchangeInfo>;
  credentialsMap: Partial<Record<ExchangeId, ExchangeCredentialMeta>>;
  liveTradeSupported: ExchangeId[];
  capitalUsdt: number;
  onChangeCapital: (capital: number) => void;
  currency: QuoteCurrency;
  usdToBrl: number;
  onClose: () => void;
  onExecute: (opp: ArbitrageOpportunity, capitalUsdt: number, mode: 'paper' | 'live_api') => void;
  onOpenConnect: (exchangeId: ExchangeId) => void;
}

const PRESET_AMOUNTS = [50, 80, 100, 250, 500, 650, 1000];

interface LiveBookPayload {
  buyBook: OrderBookLevel[];
  sellBook: OrderBookLevel[];
  grossSpreadPct: number;
  buySource: 'live_api' | 'hybrid_book';
  sellSource: 'live_api' | 'hybrid_book';
  feedSource: 'live_api' | 'hybrid_book';
  timestamp: number;
}

export function OrderBookAuditor({
  opportunity,
  exchangesMap,
  credentialsMap,
  liveTradeSupported,
  capitalUsdt,
  onChangeCapital,
  currency,
  usdToBrl,
  onClose,
  onExecute,
  onOpenConnect,
}: OrderBookAuditorProps) {
  const [liveBook, setLiveBook] = useState<LiveBookPayload | null>(null);
  const [bookLoading, setBookLoading] = useState<boolean>(true);
  const [bookError, setBookError] = useState<string | null>(null);
  const [refreshTick, setRefreshTick] = useState<number>(0);

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [onClose]);

  // Fetch REAL Level-2 order books directly from both exchanges every 2.5s
  useEffect(() => {
    let cancelled = false;
    let first = true;

    const loadBook = async () => {
      if (first) setBookLoading(true);
      try {
        const params = new URLSearchParams({
          symbol: opportunity.symbol,
          buyExchange: opportunity.buyExchange,
          sellExchange: opportunity.sellExchange,
        });
        const res = await fetch(`/api/market/orderbook?${params.toString()}`);
        if (!res.ok) {
          const errBody = (await res.json().catch(() => ({}))) as { error?: string };
          throw new Error(errBody.error || `HTTP ${res.status}`);
        }
        const data = (await res.json()) as LiveBookPayload;
        if (!cancelled) {
          setLiveBook(data);
          setBookError(null);
          setBookLoading(false);
        }
      } catch (err) {
        if (!cancelled) {
          setBookError(err instanceof Error ? err.message : 'Erro ao consultar book real.');
          setBookLoading(false);
        }
      }
      first = false;
    };

    void loadBook();
    const timer = setInterval(() => void loadBook(), 2500);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [opportunity.symbol, opportunity.buyExchange, opportunity.sellExchange, refreshTick]);

  const effectiveBuyBook = liveBook && liveBook.buyBook.length > 0 ? liveBook.buyBook : opportunity.buyBook;
  const effectiveSellBook = liveBook && liveBook.sellBook.length > 0 ? liveBook.sellBook : opportunity.sellBook;
  const isRealBookReady = Boolean(
    liveBook && liveBook.buySource === 'live_api' && liveBook.sellSource === 'live_api' && liveBook.buyBook.length > 0 && liveBook.sellBook.length > 0
  );

  const buyEx = exchangesMap.get(opportunity.buyExchange);
  const sellEx = exchangesMap.get(opportunity.sellExchange);
  const buyFeePct = buyEx?.takerFeePct ?? 0.1;
  const sellFeePct = sellEx?.takerFeePct ?? 0.1;

  const audit = useMemo(
    () =>
      sweepOrderBook({
        capitalUsdt,
        buyAsks: effectiveBuyBook,
        sellBids: effectiveSellBook,
        buyFeePct,
        sellFeePct,
        networkFeeUsdt: opportunity.network.feeUsdt,
      }),
    [capitalUsdt, effectiveBuyBook, effectiveSellBook, buyFeePct, sellFeePct, opportunity.network.feeUsdt]
  );

  const profitCurve = useMemo(
    () =>
      buildProfitCurve({
        buyAsks: effectiveBuyBook,
        sellBids: effectiveSellBook,
        buyFeePct,
        sellFeePct,
        networkFeeUsdt: opportunity.network.feeUsdt,
      }),
    [effectiveBuyBook, effectiveSellBook, buyFeePct, sellFeePct, opportunity.network.feeUsdt]
  );

  const optimal = useMemo(() => findOptimalCapital(profitCurve), [profitCurve]);

  const curveSvg = useMemo(() => {
    const W = 400;
    const H = 96;
    const padX = 10;
    const padY = 12;
    const profits = profitCurve.map((p) => p.netProfitUsdt);
    const minP = Math.min(0, ...profits);
    const maxP = Math.max(10, ...profits);
    const range = Math.max(1, maxP - minP);

    const pts = profitCurve.map((p, i) => {
      const x = padX + (i / Math.max(1, profitCurve.length - 1)) * (W - padX * 2);
      const y = padY + ((maxP - p.netProfitUsdt) / range) * (H - padY * 2);
      return { x, y, p };
    });

    const zeroY = padY + ((maxP - 0) / range) * (H - padY * 2);
    const lineD = pts.map((pt, i) => `${i === 0 ? 'M' : 'L'} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`).join(' ');

    return { pts, zeroY, lineD, W, H };
  }, [profitCurve]);

  const isProfitable = audit.netProfitUsdt > 0;
  const maxBookAskQuote = Math.max(...effectiveBuyBook.map((l) => l.totalQuote), 1);
  const maxBookBidQuote = Math.max(...effectiveSellBook.map((l) => l.totalQuote), 1);
  const networkOpen = opportunity.network.status === 'open';

  const hasBuyCred = Boolean(credentialsMap[opportunity.buyExchange]);
  const hasSellCred = Boolean(credentialsMap[opportunity.sellExchange]);
  const supportsLiveBuy = liveTradeSupported.includes(opportunity.buyExchange);
  const supportsLiveSell = liveTradeSupported.includes(opportunity.sellExchange);
  const canExecuteLive = hasBuyCred && hasSellCred && supportsLiveBuy && supportsLiveSell;

  const buyConsumedMap = useMemo(() => {
    const map = new Map<number, number>();
    audit.buyLevelsConsumed.forEach((c) => map.set(c.price, c.utilizationPct));
    return map;
  }, [audit.buyLevelsConsumed]);

  const sellConsumedMap = useMemo(() => {
    const map = new Map<number, number>();
    audit.sellLevelsConsumed.forEach((c) => map.set(c.price, c.utilizationPct));
    return map;
  }, [audit.sellLevelsConsumed]);

  const displayCapital = currency === 'BRL' ? Math.round(capitalUsdt * usdToBrl) : capitalUsdt;

  const hydratedOpp: ArbitrageOpportunity = useMemo(
    () => ({
      ...opportunity,
      buyBook: effectiveBuyBook,
      sellBook: effectiveSellBook,
      buyPrice: effectiveBuyBook[0]?.price ?? opportunity.buyPrice,
      sellPrice: effectiveSellBook[0]?.price ?? opportunity.sellPrice,
      grossSpreadPct: isRealBookReady && liveBook ? liveBook.grossSpreadPct : opportunity.grossSpreadPct,
      feedSource: isRealBookReady ? 'live_api' : opportunity.feedSource,
    }),
    [opportunity, effectiveBuyBook, effectiveSellBook, isRealBookReady, liveBook]
  );

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/75"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={`Auditor de order book para ${opportunity.symbol}`}
    >
      <aside
        className="w-full max-w-[540px] h-full bg-[#0C0C12] border-l border-[#FF6B00]/30 shadow-[-16px_0_48px_-12px_rgba(255,107,0,0.18)] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Drawer Header */}
        <div className="flex items-center justify-between gap-4 px-5 py-4 border-b border-[#1E1E2E] shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <AssetLogo symbol={opportunity.baseAsset} size="lg" />
            <div className="min-w-0">
              <h2 className="text-lg font-bold text-[#F5F5FA] truncate">
                Auditoria {opportunity.symbol}
              </h2>
              <div className="flex items-center gap-2 text-xs text-[#A1A1B5] mt-0.5">
                <span>{buyEx?.name ?? opportunity.buyExchange}</span>
                <ArrowRight className="w-3 h-3 text-[#FF7E1D]" />
                <span>{sellEx?.name ?? opportunity.sellExchange}</span>
                <span aria-hidden="true">·</span>
                <span>Rede {opportunity.network.network}</span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => setRefreshTick((t) => t + 1)}
              aria-label="Atualizar order book real"
              title="Atualizar book agora"
              className="p-2 rounded-lg text-[#A1A1B5] hover:text-[#F5F5FA] hover:bg-[#1B1B29] transition-colors cursor-pointer"
            >
              <RefreshCw className={`w-4 h-4 ${bookLoading ? 'animate-spin' : ''}`} />
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Fechar auditor"
              className="p-2 rounded-lg text-[#A1A1B5] hover:text-[#F5F5FA] hover:bg-[#1B1B29] transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-5 flex flex-col gap-5">
          {/* Live Order Book Source Notice */}
          <div
            className={`rounded-xl px-3 py-2 text-[11px] font-medium flex items-center justify-between gap-2 border ${
              isRealBookReady
                ? 'bg-[#081912] border-[#10F598]/30 text-[#6CFAC0]'
                : bookLoading
                  ? 'bg-[#12121C] border-[#26263A] text-[#A1A1B5]'
                  : 'bg-[#1E150B] border-[#F59E0B]/35 text-[#FCD34D]'
            }`}
          >
            <div className="flex items-center gap-2 min-w-0">
              {bookLoading ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
              ) : isRealBookReady ? (
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
              ) : (
                <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
              )}
              <span className="truncate">
                {bookLoading
                  ? 'Consultando order book real nas corretoras...'
                  : isRealBookReady
                    ? `Order book REAL ao vivo (${buyEx?.shortName} + ${sellEx?.shortName}) · 20 níveis`
                    : bookError || 'Book parcial — uma das corretoras não respondeu agora.'}
              </span>
            </div>
            {liveBook && (
              <span className="tabular-nums opacity-80 shrink-0">
                {new Date(liveBook.timestamp).toLocaleTimeString('pt-BR')}
              </span>
            )}
          </div>

          {/* Centered Primary Result Banner */}
          <div
            className={`rounded-2xl p-4 border text-center flex flex-col items-center gap-2 ${
              isProfitable
                ? 'bg-[#081912] neon-border-green'
                : 'bg-[#1D0D13] neon-border-red'
            }`}
          >
            <div className="text-xs text-[#A1A1B5]">
              {isProfitable ? 'Lucro líquido estimado após varredura' : 'Prejuízo líquido estimado após taxas e book'}
            </div>
            <div
              className={`tabular-nums text-3xl font-bold tracking-tight ${
                isProfitable ? 'neon-text-green' : 'neon-text-red'
              }`}
            >
              {formatMoney(audit.netProfitUsdt, currency, usdToBrl, { signed: true })}
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2 text-xs text-[#A1A1B5] tabular-nums font-medium">
              <span>ROI {formatPercent(audit.roiPct, { signed: true })}</span>
              <span aria-hidden="true">·</span>
              <span>Spread real {formatPercent(audit.effectiveSpreadPct)}</span>
              <span aria-hidden="true">·</span>
              <span>
                Bruto <strong className="neon-text-orange">{formatPercent(audit.grossSpreadPct)}</strong>
              </span>
            </div>
            <div
              className={`inline-flex items-center justify-center gap-1 text-xs font-semibold ${
                networkOpen ? 'text-[#10F598]' : 'text-[#F59E0B]'
              }`}
            >
              {networkOpen ? (
                <CheckCircle2 className="w-3.5 h-3.5" />
              ) : (
                <AlertTriangle className="w-3.5 h-3.5" />
              )}
              <span>
                {networkOpen ? `Rede ${opportunity.network.network} (~${opportunity.network.estimatedMinutes} min)` : 'Rede congestionada'}
              </span>
            </div>
          </div>

          {/* Capital Entry Simulator */}
          <div className="flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-center">
              <label htmlFor="audit-capital-input" className="text-xs font-medium text-[#A1A1B5]">
                Capital de entrada ({currency})
              </label>
              {optimal && optimal.netProfitUsdt > 0 && (
                <button
                  type="button"
                  onClick={() => onChangeCapital(optimal.capitalUsdt)}
                  className="text-xs font-semibold neon-text-orange hover:brightness-125 transition-all cursor-pointer"
                >
                  Usar ótimo: {formatMoney(optimal.capitalUsdt, currency, usdToBrl)} (
                  {formatMoney(optimal.netProfitUsdt, currency, usdToBrl, { signed: true })})
                </button>
              )}
            </div>

            <div className="flex items-center justify-center gap-3">
              <div className="relative flex-1">
                <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-sm text-[#6E6E85] font-medium">
                  {currency === 'BRL' ? 'R$' : '$'}
                </span>
                <input
                  id="audit-capital-input"
                  type="number"
                  min={10}
                  max={50000}
                  step={10}
                  value={displayCapital}
                  onChange={(e) => {
                    const parsed = Number(e.target.value);
                    if (Number.isFinite(parsed) && parsed >= 0) {
                      const inUsdt = currency === 'BRL' ? parsed / usdToBrl : parsed;
                      onChangeCapital(Math.min(50000, Math.round(inUsdt)));
                    }
                  }}
                  className="cyber-input w-full rounded-xl py-2.5 px-9 text-base font-semibold tabular-nums text-center"
                />
              </div>
            </div>

            <input
              type="range"
              aria-label="Ajustar capital de entrada"
              min={50}
              max={2500}
              step={10}
              value={Math.min(2500, Math.max(50, capitalUsdt))}
              onChange={(e) => onChangeCapital(Number(e.target.value))}
              className="arbpulse-range w-full"
            />

            <div className="flex flex-wrap justify-center gap-1.5">
              {PRESET_AMOUNTS.map((amt) => {
                const active = Math.abs(capitalUsdt - amt) < 5;
                return (
                  <button
                    key={amt}
                    type="button"
                    onClick={() => onChangeCapital(amt)}
                    className={`px-2.5 py-1.5 text-xs tabular-nums rounded-lg border transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                      active
                        ? 'cyber-btn-neon border-[#FF7A18] font-bold'
                        : 'bg-[#08080E] border-[#222233] text-[#A1A1B5] hover:text-[#F5F5FA] hover:border-[#FF6B00]/45 font-medium'
                    }`}
                  >
                    {currency === 'BRL'
                      ? `R$ ${Math.round(amt * usdToBrl).toLocaleString('pt-BR')}`
                      : `$${amt.toLocaleString('pt-BR')}`}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Profit vs Capital Curve */}
          <div className="border-t border-[#1E1E2E] pt-4">
            <div className="flex items-center justify-between text-xs text-[#A1A1B5] mb-2">
              <span>Curva de lucro por capital (efeito liquidez)</span>
              <span className="tabular-nums font-medium text-[#F5F5FA]">
                Pico em {optimal ? formatMoney(optimal.capitalUsdt, currency, usdToBrl) : '-'}
              </span>
            </div>
            <svg viewBox={`0 0 ${curveSvg.W} ${curveSvg.H}`} className="w-full h-[96px] overflow-visible">
              <line
                x1="10"
                x2={curveSvg.W - 10}
                y1={curveSvg.zeroY}
                y2={curveSvg.zeroY}
                stroke="#303046"
                strokeDasharray="3 4"
                strokeWidth="1"
              />
              <path
                d={curveSvg.lineD}
                fill="none"
                stroke="rgba(255, 115, 0, 0.28)"
                strokeWidth="6.5"
                strokeLinejoin="round"
                strokeLinecap="round"
              />
              <path
                d={curveSvg.lineD}
                fill="none"
                stroke="#FF8A2B"
                strokeWidth="2.2"
                strokeLinejoin="round"
                strokeLinecap="round"
              />
              {curveSvg.pts.map((pt) => {
                const isBest = optimal && pt.p.capitalUsdt === optimal.capitalUsdt;
                return (
                  <g key={pt.p.capitalUsdt}>
                    {isBest && (
                      <circle cx={pt.x} cy={pt.y} r={8.5} fill="rgba(16, 245, 152, 0.22)" />
                    )}
                    <circle
                      cx={pt.x}
                      cy={pt.y}
                      r={isBest ? 4.5 : 2.5}
                      fill={pt.p.netProfitUsdt >= 0 ? (isBest ? '#10F598' : '#FF7E1D') : '#FF4D6A'}
                      stroke="#0C0C12"
                      strokeWidth="1.5"
                    />
                  </g>
                );
              })}
            </svg>
          </div>

          {/* Detailed Cost Breakdown */}
          <div className="border-t border-[#1E1E2E] pt-4 grid grid-cols-2 gap-x-6 gap-y-2.5 text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[#A1A1B5]">Slippage compra</span>
              <span className={`tabular-nums font-semibold ${audit.buySlippagePct > 1 ? 'neon-text-red' : 'text-[#F5F5FA]'}`}>
                {formatPercent(audit.buySlippagePct)}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-[#A1A1B5]">Slippage venda</span>
              <span className={`tabular-nums font-semibold ${audit.sellSlippagePct > 1 ? 'neon-text-red' : 'text-[#F5F5FA]'}`}>
                {formatPercent(audit.sellSlippagePct)}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-[#A1A1B5]">Preço médio compra</span>
              <span className="tabular-nums font-medium text-[#F5F5FA]">
                {formatCryptoPrice(audit.vwapBuyPrice, currency, usdToBrl)}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-[#A1A1B5]">Preço médio venda</span>
              <span className="tabular-nums font-medium text-[#F5F5FA]">
                {formatCryptoPrice(audit.vwapSellPrice, currency, usdToBrl)}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-[#A1A1B5]">Taxas corretoras</span>
              <span className="tabular-nums font-medium text-[#F5F5FA]">
                {formatMoney(audit.buyFeeUsdt + audit.sellFeeUsdt, currency, usdToBrl)}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-[#A1A1B5]">Taxa rede ({opportunity.network.network})</span>
              <span className="tabular-nums font-medium text-[#F5F5FA]">
                {formatMoney(audit.networkFeeUsdt, currency, usdToBrl)}
              </span>
            </div>
          </div>

          {!audit.valid && audit.reason && (
            <div className="rounded-xl bg-[#1D0D13] border border-[#FF4D6A]/40 px-3 py-2.5 text-xs text-[#FF9BAE]">
              {audit.reason}
            </div>
          )}

          {/* Side-by-Side Real Order Book Depth */}
          <div className="border-t border-[#1E1E2E] pt-4">
            <div className="text-xs font-semibold text-[#F5F5FA] mb-3">
              Profundidade real do order book
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <div className="flex items-center justify-between text-[11px] text-[#A1A1B5] mb-1.5 pb-1 border-b border-[#1E1E2E]">
                  <span>Compra · {buyEx?.shortName}</span>
                  <span>Volume</span>
                </div>
                <div className="flex flex-col gap-1">
                  {effectiveBuyBook.slice(0, 8).map((lvl, idx) => {
                    const pctWidth = Math.min(100, (lvl.totalQuote / maxBookAskQuote) * 100);
                    const consumedPct = buyConsumedMap.get(lvl.price) ?? 0;
                    return (
                      <div
                        key={`ask-${idx}`}
                        className={`relative overflow-hidden rounded-lg px-2 py-1 flex items-center justify-between text-[11px] font-medium tabular-nums border ${
                          consumedPct > 0 ? 'neon-ring-orange' : 'border-transparent'
                        }`}
                      >
                        <div
                          className="absolute inset-y-0 right-0 bg-[#FF4D6A]/18 pointer-events-none"
                          style={{ width: `${pctWidth}%` }}
                        />
                        <span className="relative text-[#FF9BAE]">
                          {formatCryptoPrice(lvl.price, currency, usdToBrl)}
                        </span>
                        <span className="relative text-[#E4E4EE]">
                          {formatMoney(lvl.totalQuote, currency, usdToBrl, { decimals: 0 })}
                        </span>
                      </div>
                    );
                  })}
                  {effectiveBuyBook.length === 0 && (
                    <div className="text-[11px] text-[#6E6E85] py-2 text-center">Sem níveis recebidos</div>
                  )}
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between text-[11px] text-[#A1A1B5] mb-1.5 pb-1 border-b border-[#1E1E2E]">
                  <span>Venda · {sellEx?.shortName}</span>
                  <span>Volume</span>
                </div>
                <div className="flex flex-col gap-1">
                  {effectiveSellBook.slice(0, 8).map((lvl, idx) => {
                    const pctWidth = Math.min(100, (lvl.totalQuote / maxBookBidQuote) * 100);
                    const consumedPct = sellConsumedMap.get(lvl.price) ?? 0;
                    return (
                      <div
                        key={`bid-${idx}`}
                        className={`relative overflow-hidden rounded-lg px-2 py-1 flex items-center justify-between text-[11px] font-medium tabular-nums border ${
                          consumedPct > 0 ? 'neon-ring-orange' : 'border-transparent'
                        }`}
                      >
                        <div
                          className="absolute inset-y-0 right-0 bg-[#10F598]/16 pointer-events-none"
                          style={{ width: `${pctWidth}%` }}
                        />
                        <span className="relative text-[#6CFAC0]">
                          {formatCryptoPrice(lvl.price, currency, usdToBrl)}
                        </span>
                        <span className="relative text-[#E4E4EE]">
                          {formatMoney(lvl.totalQuote, currency, usdToBrl, { decimals: 0 })}
                        </span>
                      </div>
                    );
                  })}
                  {effectiveSellBook.length === 0 && (
                    <div className="text-[11px] text-[#6E6E85] py-2 text-center">Sem níveis recebidos</div>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* API Key Connection Hints for Real Trading */}
          {!canExecuteLive && (
            <div className="rounded-xl bg-[#141420] border border-[#28283D] p-3 flex flex-col gap-2 text-xs text-[#A1A1B5]">
              <div className="flex items-center gap-2 font-semibold text-[#F5F5FA]">
                <ShieldAlert className="w-4 h-4 text-[#FF8A2B] shrink-0" />
                <span>Para executar de verdade via API:</span>
              </div>
              {(!supportsLiveBuy || !supportsLiveSell) ? (
                <p>
                  Execução automática via API disponível para: <strong className="text-[#F5F5FA]">{liveTradeSupported.map((e) => e.toUpperCase()).join(', ')}</strong>.
                </p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {!hasBuyCred && (
                    <button
                      type="button"
                      onClick={() => onOpenConnect(opportunity.buyExchange)}
                      className="px-2.5 py-1.5 rounded-lg bg-[#FF6B00]/15 border border-[#FF6B00]/45 text-[#FF9E52] font-semibold cursor-pointer hover:bg-[#FF6B00]/25"
                    >
                      Conectar chave {buyEx?.name ?? opportunity.buyExchange}
                    </button>
                  )}
                  {!hasSellCred && (
                    <button
                      type="button"
                      onClick={() => onOpenConnect(opportunity.sellExchange)}
                      className="px-2.5 py-1.5 rounded-lg bg-[#FF6B00]/15 border border-[#FF6B00]/45 text-[#FF9E52] font-semibold cursor-pointer hover:bg-[#FF6B00]/25"
                    >
                      Conectar chave {sellEx?.name ?? opportunity.sellExchange}
                    </button>
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Sticky Drawer Footer Actions */}
        <div className="p-4 border-t border-[#1E1E2E] bg-[#08080E] shrink-0 flex flex-col gap-2">
          <button
            type="button"
            disabled={!canExecuteLive || !isRealBookReady}
            onClick={() => onExecute(hydratedOpp, capitalUsdt, 'live_api')}
            className="w-full py-3 px-4 rounded-xl text-sm font-bold inline-flex items-center justify-center gap-2 transition-all cursor-pointer whitespace-nowrap cyber-btn-neon disabled:opacity-45 disabled:cursor-not-allowed"
          >
            <Zap className="w-4 h-4 fill-current" />
            <span>
              {canExecuteLive
                ? `Executar REAL via API (${formatMoney(capitalUsdt, currency, usdToBrl, { decimals: 0 })})`
                : 'Executar REAL via API (conecte as 2 chaves)'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => onExecute(hydratedOpp, capitalUsdt, 'paper')}
            className="w-full py-2.5 px-4 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-2 bg-[#161622] hover:bg-[#222234] border border-[#2C2C42] text-[#E4E4EE] transition-colors cursor-pointer whitespace-nowrap"
          >
            <Play className="w-3.5 h-3.5 fill-current" />
            <span>
              Simular operação (Paper Trade) · {formatMoney(audit.netProfitUsdt, currency, usdToBrl, { signed: true })}
            </span>
          </button>
        </div>
      </aside>
    </div>
  );
}
