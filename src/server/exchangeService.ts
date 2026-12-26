import type {
  ArbitrageOpportunity,
  ExchangeId,
  ExchangeInfo,
  FeedSource,
  MarketSnapshotResponse,
  NetworkRouteInfo,
  OrderBookLevel,
  OrderBookSnapshot,
} from '../types/arbitrage.ts';

interface ExchangeStaticMeta {
  id: ExchangeId;
  name: string;
  shortName: string;
  region: 'Global' | 'Brasil' | 'Ásia' | 'EUA';
  takerFeePct: number;
  makerFeePct: number;
  avgWithdrawFeeUsdt: number;
  apiBaseUrl: string;
  pingUrl: string;
  envKeyName: string;
  defaultBalanceUsdt: number;
  defaultAttackPool: boolean;
}

export const EXCHANGE_CATALOG: ExchangeStaticMeta[] = [
  {
    id: 'binance',
    name: 'Binance',
    shortName: 'BNB',
    region: 'Global',
    takerFeePct: 0.1,
    makerFeePct: 0.1,
    avgWithdrawFeeUsdt: 0.8,
    apiBaseUrl: 'https://data-api.binance.vision',
    pingUrl: 'https://data-api.binance.vision/api/v3/ping',
    envKeyName: 'BINANCE_API_KEY',
    defaultBalanceUsdt: 0,
    defaultAttackPool: true,
  },
  {
    id: 'bybit',
    name: 'Bybit',
    shortName: 'BYB',
    region: 'Global',
    takerFeePct: 0.1,
    makerFeePct: 0.1,
    avgWithdrawFeeUsdt: 0.9,
    apiBaseUrl: 'https://api.bybit.com',
    pingUrl: 'https://api.bybit.com/v5/market/time',
    envKeyName: 'BYBIT_API_KEY',
    defaultBalanceUsdt: 0,
    defaultAttackPool: false,
  },
  {
    id: 'okx',
    name: 'OKX',
    shortName: 'OKX',
    region: 'Global',
    takerFeePct: 0.1,
    makerFeePct: 0.08,
    avgWithdrawFeeUsdt: 0.85,
    apiBaseUrl: 'https://www.okx.com',
    pingUrl: 'https://www.okx.com/api/v5/public/time',
    envKeyName: 'OKX_API_KEY',
    defaultBalanceUsdt: 0,
    defaultAttackPool: true,
  },
  {
    id: 'kucoin',
    name: 'KuCoin',
    shortName: 'KCS',
    region: 'Global',
    takerFeePct: 0.1,
    makerFeePct: 0.1,
    avgWithdrawFeeUsdt: 1.0,
    apiBaseUrl: 'https://api.kucoin.com',
    pingUrl: 'https://api.kucoin.com/api/v1/timestamp',
    envKeyName: 'KUCOIN_API_KEY',
    defaultBalanceUsdt: 0,
    defaultAttackPool: true,
  },
  {
    id: 'htx',
    name: 'HTX',
    shortName: 'HTX',
    region: 'Ásia',
    takerFeePct: 0.2,
    makerFeePct: 0.2,
    avgWithdrawFeeUsdt: 1.1,
    apiBaseUrl: 'https://api.huobi.pro',
    pingUrl: 'https://api.huobi.pro/v1/common/timestamp',
    envKeyName: 'HTX_API_KEY',
    defaultBalanceUsdt: 0,
    defaultAttackPool: false,
  },
  {
    id: 'gate',
    name: 'Gate.io',
    shortName: 'GT',
    region: 'Global',
    takerFeePct: 0.2,
    makerFeePct: 0.15,
    avgWithdrawFeeUsdt: 1.2,
    apiBaseUrl: 'https://api.gateio.ws',
    pingUrl: 'https://api.gateio.ws/api/v4/spot/time',
    envKeyName: 'GATE_API_KEY',
    defaultBalanceUsdt: 0,
    defaultAttackPool: true,
  },
  {
    id: 'mexc',
    name: 'MEXC',
    shortName: 'MX',
    region: 'Global',
    takerFeePct: 0.05,
    makerFeePct: 0.0,
    avgWithdrawFeeUsdt: 1.0,
    apiBaseUrl: 'https://api.mexc.com',
    pingUrl: 'https://api.mexc.com/api/v3/ping',
    envKeyName: 'MEXC_API_KEY',
    defaultBalanceUsdt: 0,
    defaultAttackPool: true,
  },
  {
    id: 'bitget',
    name: 'Bitget',
    shortName: 'BGB',
    region: 'Global',
    takerFeePct: 0.1,
    makerFeePct: 0.1,
    avgWithdrawFeeUsdt: 0.9,
    apiBaseUrl: 'https://api.bitget.com',
    pingUrl: 'https://api.bitget.com/api/v2/public/time',
    envKeyName: 'BITGET_API_KEY',
    defaultBalanceUsdt: 0,
    defaultAttackPool: true,
  },
  {
    id: 'mercadobitcoin',
    name: 'Mercado Bitcoin',
    shortName: 'MB',
    region: 'Brasil',
    takerFeePct: 0.3,
    makerFeePct: 0.15,
    avgWithdrawFeeUsdt: 1.5,
    apiBaseUrl: 'https://api.mercadobitcoin.net',
    pingUrl: 'https://api.mercadobitcoin.net/api/v4/tickers?symbols=BTC-BRL',
    envKeyName: 'MERCADOBITCOIN_API_KEY',
    defaultBalanceUsdt: 0,
    defaultAttackPool: true,
  },
  {
    id: 'kraken',
    name: 'Kraken',
    shortName: 'KRK',
    region: 'EUA',
    takerFeePct: 0.26,
    makerFeePct: 0.16,
    avgWithdrawFeeUsdt: 1.25,
    apiBaseUrl: 'https://api.kraken.com',
    pingUrl: 'https://api.kraken.com/0/public/Time',
    envKeyName: 'KRAKEN_API_KEY',
    defaultBalanceUsdt: 0,
    defaultAttackPool: false,
  },
  {
    id: 'coinbase',
    name: 'Coinbase',
    shortName: 'CB',
    region: 'EUA',
    takerFeePct: 0.4,
    makerFeePct: 0.2,
    avgWithdrawFeeUsdt: 1.4,
    apiBaseUrl: 'https://api.exchange.coinbase.com',
    pingUrl: 'https://api.exchange.coinbase.com/time',
    envKeyName: 'COINBASE_API_KEY',
    defaultBalanceUsdt: 0,
    defaultAttackPool: false,
  },
  {
    id: 'cryptocom',
    name: 'Crypto.com',
    shortName: 'CRO',
    region: 'Global',
    takerFeePct: 0.075,
    makerFeePct: 0.075,
    avgWithdrawFeeUsdt: 1.1,
    apiBaseUrl: 'https://api.crypto.com',
    pingUrl: 'https://api.crypto.com/exchange/v1/public/get-tickers',
    envKeyName: 'CRYPTOCOM_API_KEY',
    defaultBalanceUsdt: 0,
    defaultAttackPool: false,
  },
  {
    id: 'upbit',
    name: 'Upbit',
    shortName: 'UPB',
    region: 'Ásia',
    takerFeePct: 0.05,
    makerFeePct: 0.05,
    avgWithdrawFeeUsdt: 1.0,
    apiBaseUrl: 'https://api.upbit.com',
    pingUrl: 'https://api.upbit.com/v1/market/all',
    envKeyName: 'UPBIT_API_KEY',
    defaultBalanceUsdt: 0,
    defaultAttackPool: false,
  },
];

export const ALLOWED_EXCHANGE_IDS = new Set<ExchangeId>(EXCHANGE_CATALOG.map((e) => e.id));

interface AssetMeta {
  baseAsset: string;
  symbol: string;
  network: NetworkRouteInfo;
}

const TRACKED_ASSETS: AssetMeta[] = [
  { baseAsset: 'BTC', symbol: 'BTC/USDT', network: { network: 'BEP20', status: 'open', feeUsdt: 0.55, estimatedMinutes: 2 } },
  { baseAsset: 'ETH', symbol: 'ETH/USDT', network: { network: 'ARB', status: 'open', feeUsdt: 0.6, estimatedMinutes: 2 } },
  { baseAsset: 'SOL', symbol: 'SOL/USDT', network: { network: 'SOL', status: 'open', feeUsdt: 0.45, estimatedMinutes: 1 } },
  { baseAsset: 'NEAR', symbol: 'NEAR/USDT', network: { network: 'NEAR', status: 'open', feeUsdt: 0.25, estimatedMinutes: 1 } },
  { baseAsset: 'XRP', symbol: 'XRP/USDT', network: { network: 'XRP', status: 'open', feeUsdt: 0.3, estimatedMinutes: 1 } },
  { baseAsset: 'ADA', symbol: 'ADA/USDT', network: { network: 'ADA', status: 'open', feeUsdt: 0.9, estimatedMinutes: 4 } },
  { baseAsset: 'DOGE', symbol: 'DOGE/USDT', network: { network: 'BEP20', status: 'open', feeUsdt: 0.35, estimatedMinutes: 2 } },
  { baseAsset: 'AVAX', symbol: 'AVAX/USDT', network: { network: 'AVAXC', status: 'open', feeUsdt: 0.5, estimatedMinutes: 2 } },
  { baseAsset: 'LINK', symbol: 'LINK/USDT', network: { network: 'ARB', status: 'open', feeUsdt: 0.75, estimatedMinutes: 3 } },
  { baseAsset: 'SUI', symbol: 'SUI/USDT', network: { network: 'SUI', status: 'open', feeUsdt: 0.5, estimatedMinutes: 1 } },
  { baseAsset: 'APT', symbol: 'APT/USDT', network: { network: 'APT', status: 'open', feeUsdt: 0.3, estimatedMinutes: 1 } },
  { baseAsset: 'ARB', symbol: 'ARB/USDT', network: { network: 'ARB', status: 'open', feeUsdt: 0.35, estimatedMinutes: 1 } },
  { baseAsset: 'OP', symbol: 'OP/USDT', network: { network: 'OP', status: 'open', feeUsdt: 0.4, estimatedMinutes: 2 } },
  { baseAsset: 'TON', symbol: 'TON/USDT', network: { network: 'TON', status: 'open', feeUsdt: 0.4, estimatedMinutes: 1 } },
  { baseAsset: 'AAVE', symbol: 'AAVE/USDT', network: { network: 'ARB', status: 'open', feeUsdt: 0.7, estimatedMinutes: 2 } },
  { baseAsset: 'INJ', symbol: 'INJ/USDT', network: { network: 'INJ', status: 'open', feeUsdt: 0.65, estimatedMinutes: 2 } },
  { baseAsset: 'FET', symbol: 'FET/USDT', network: { network: 'BEP20', status: 'open', feeUsdt: 0.55, estimatedMinutes: 2 } },
  { baseAsset: 'RENDER', symbol: 'RENDER/USDT', network: { network: 'SOL', status: 'open', feeUsdt: 0.45, estimatedMinutes: 1 } },
  { baseAsset: 'WIF', symbol: 'WIF/USDT', network: { network: 'SOL', status: 'open', feeUsdt: 0.4, estimatedMinutes: 1 } },
  { baseAsset: 'ONDO', symbol: 'ONDO/USDT', network: { network: 'ERC20', status: 'congested', feeUsdt: 4.5, estimatedMinutes: 9 } },
  { baseAsset: 'ETHFI', symbol: 'ETHFI/USDT', network: { network: 'ARB', status: 'open', feeUsdt: 0.7, estimatedMinutes: 2 } },
  { baseAsset: 'ZIL', symbol: 'ZIL/USDT', network: { network: 'ZIL', status: 'open', feeUsdt: 0.9, estimatedMinutes: 2 } },
  { baseAsset: 'DOT', symbol: 'DOT/USDT', network: { network: 'DOT', status: 'open', feeUsdt: 0.6, estimatedMinutes: 3 } },
  { baseAsset: 'ATOM', symbol: 'ATOM/USDT', network: { network: 'ATOM', status: 'open', feeUsdt: 0.2, estimatedMinutes: 2 } },
  { baseAsset: 'UNI', symbol: 'UNI/USDT', network: { network: 'ARB', status: 'open', feeUsdt: 0.65, estimatedMinutes: 2 } },
  { baseAsset: 'LTC', symbol: 'LTC/USDT', network: { network: 'LTC', status: 'open', feeUsdt: 0.15, estimatedMinutes: 5 } },
  { baseAsset: 'TRX', symbol: 'TRX/USDT', network: { network: 'TRC20', status: 'open', feeUsdt: 0.2, estimatedMinutes: 1 } },
  { baseAsset: 'PEPE', symbol: 'PEPE/USDT', network: { network: 'ERC20', status: 'open', feeUsdt: 2.5, estimatedMinutes: 4 } },
];

const TRACKED_BY_SYMBOL = new Map(TRACKED_ASSETS.map((a) => [a.symbol, a]));
const TRACKED_SYMBOLS_NO_SLASH = new Set(TRACKED_ASSETS.map((a) => `${a.baseAsset}USDT`));
const TRACKED_SYMBOLS_DASH = new Set(TRACKED_ASSETS.map((a) => `${a.baseAsset}-USDT`));
const TRACKED_SYMBOLS_UNDER = new Set(TRACKED_ASSETS.map((a) => `${a.baseAsset}_USDT`));

const KRAKEN_PAIR_MAP: Record<string, string> = {
  BTC: 'XBTUSDT',
  ETH: 'ETHUSDT',
  SOL: 'SOLUSDT',
  XRP: 'XRPUSDT',
  ADA: 'ADAUSDT',
  DOGE: 'XDGUSDT',
  AVAX: 'AVAXUSDT',
  LINK: 'LINKUSDT',
  NEAR: 'NEARUSD',
  DOT: 'DOTUSDT',
  LTC: 'LTCUSDT',
  ATOM: 'ATOMUSDT',
  UNI: 'UNIUSDT',
  AAVE: 'AAVEUSD',
  ARB: 'ARBUSD',
  OP: 'OPUSD',
  SUI: 'SUIUSD',
  APT: 'APTUSD',
  INJ: 'INJUSD',
  TRX: 'TRXUSD',
};
const KRAKEN_REVERSE_MAP: Record<string, string> = {};
for (const [base, kPair] of Object.entries(KRAKEN_PAIR_MAP)) {
  KRAKEN_REVERSE_MAP[kPair] = `${base}/USDT`;
}

interface LiveQuote {
  bid: number;
  ask: number;
  bidQty?: number;
  askQty?: number;
  vol24hUsdt?: number;
  updatedAt: number;
}

type LiveQuoteMatrix = Partial<Record<ExchangeId, Record<string, LiveQuote>>>;

interface OrderBookCacheEntry {
  snapshot: OrderBookSnapshot;
  expiresAt: number;
}

function normalizeLevels(raw: Array<[string | number, string | number]>, priceDivisor = 1): OrderBookLevel[] {
  const levels: OrderBookLevel[] = [];
  for (const row of raw) {
    const rawPrice = Number(row[0]);
    const qty = Number(row[1]);
    if (!Number.isFinite(rawPrice) || !Number.isFinite(qty) || rawPrice <= 0 || qty <= 0) continue;
    const price = rawPrice / priceDivisor;
    levels.push({
      price: Number(price.toPrecision(8)),
      quantity: Number(qty.toFixed(qty < 1 ? 6 : qty < 100 ? 4 : 2)),
      totalQuote: Number((price * qty).toFixed(2)),
    });
  }
  return levels;
}

function quoteToTopBook(price: number, qty: number | undefined, fallbackMinQuote = 0): OrderBookLevel[] {
  const effectiveQty = qty && qty > 0 ? qty : fallbackMinQuote > 0 ? fallbackMinQuote / price : 0;
  if (effectiveQty <= 0 || price <= 0) return [];
  return [
    {
      price: Number(price.toPrecision(8)),
      quantity: Number(effectiveQty.toFixed(effectiveQty < 1 ? 6 : effectiveQty < 100 ? 4 : 2)),
      totalQuote: Number((price * effectiveQty).toFixed(2)),
    },
  ];
}

class ExchangeService {
  private exchanges: Map<ExchangeId, ExchangeInfo> = new Map();
  private liveQuotes: LiveQuoteMatrix = {};
  private orderBookCache = new Map<string, OrderBookCacheEntry>();
  private usdToBrl = 5.7;
  private latestSnapshot: MarketSnapshotResponse;
  private refreshTimer: NodeJS.Timeout | null = null;
  private liveFetchInFlight = false;
  private totalPairsTracked = 0;

  constructor() {
    const now = Date.now();
    for (const meta of EXCHANGE_CATALOG) {
      this.exchanges.set(meta.id, {
        id: meta.id,
        name: meta.name,
        shortName: meta.shortName,
        region: meta.region,
        takerFeePct: meta.takerFeePct,
        makerFeePct: meta.makerFeePct,
        avgWithdrawFeeUsdt: meta.avgWithdrawFeeUsdt,
        apiBaseUrl: meta.apiBaseUrl,
        publicFeedSupported: meta.id !== 'upbit',
        privateKeyConfigured: Boolean(process.env[meta.envKeyName]),
        connected: false,
        feedSource: 'hybrid_book',
        latencyMs: 0,
        lastChecked: now,
        enabledForScan: true,
        isAttackPool: meta.defaultAttackPool,
        balanceUsdt: meta.defaultBalanceUsdt,
      });
    }

    this.latestSnapshot = {
      timestamp: now,
      usdToBrl: this.usdToBrl,
      totalPairsTracked: 0,
      liveExchangesCount: 0,
      opportunities: [],
      exchanges: Array.from(this.exchanges.values()),
    };

    void this.refreshLivePublicFeeds();
    // Refresh real live exchange quotes every 4 seconds
    this.refreshTimer = setInterval(() => {
      void this.refreshLivePublicFeeds();
    }, 4_000);
    if (this.refreshTimer.unref) this.refreshTimer.unref();
  }

  private async fetchJsonWithTimeout(url: string, timeoutMs = 3500): Promise<unknown> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetch(url, {
        signal: controller.signal,
        headers: {
          Accept: 'application/json',
          'User-Agent': 'ARBPULSE/2.0',
        },
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return await res.json();
    } finally {
      clearTimeout(timer);
    }
  }

  private updateExchangeTelemetry(id: ExchangeId, latencyMs: number, ok: boolean): void {
    const ex = this.exchanges.get(id);
    if (!ex) return;
    ex.latencyMs = ok ? Math.max(8, Math.round(latencyMs)) : 0;
    ex.lastChecked = Date.now();
    ex.connected = ok;
    ex.feedSource = ok ? 'live_api' : 'hybrid_book';
  }

  public async pingExchange(id: ExchangeId): Promise<ExchangeInfo | null> {
    const meta = EXCHANGE_CATALOG.find((e) => e.id === id);
    const info = this.exchanges.get(id);
    if (!meta || !info) return null;

    const start = Date.now();
    try {
      await this.fetchJsonWithTimeout(meta.pingUrl, 3000);
      this.updateExchangeTelemetry(id, Date.now() - start, true);
    } catch {
      this.updateExchangeTelemetry(id, 0, false);
    }
    return this.exchanges.get(id) ?? null;
  }

  private async refreshLivePublicFeeds(): Promise<void> {
    if (this.liveFetchInFlight) return;
    this.liveFetchInFlight = true;
    try {
      await Promise.allSettled([
        this.fetchUsdBrl(),
        this.fetchBinance(),
        this.fetchOkx(),
        this.fetchKucoin(),
        this.fetchGate(),
        this.fetchMexc(),
        this.fetchBitget(),
        this.fetchHtx(),
        this.fetchKraken(),
        this.fetchCryptoCom(),
        this.fetchMercadoBitcoin(),
        this.fetchBybit(),
      ]);
      this.latestSnapshot = this.computeRealSnapshot();
    } finally {
      this.liveFetchInFlight = false;
    }
  }

  private async fetchUsdBrl(): Promise<void> {
    try {
      const data = (await this.fetchJsonWithTimeout(
        'https://economia.awesomeapi.com.br/json/last/USD-BRL',
        2800
      )) as Record<string, { bid?: string }>;
      const bid = Number(data?.USDBRL?.bid);
      if (Number.isFinite(bid) && bid > 3 && bid < 12) {
        this.usdToBrl = bid;
      }
    } catch {
      // keep previous usdToBrl
    }
  }

  private async fetchBinance(): Promise<void> {
    const start = Date.now();
    try {
      // Use Binance's official public market data mirror (works globally without geo-blocks)
      const rows = (await this.fetchJsonWithTimeout(
        'https://data-api.binance.vision/api/v3/ticker/bookTicker',
        3500
      )) as Array<{
        symbol: string;
        bidPrice: string;
        bidQty: string;
        askPrice: string;
        askQty: string;
      }>;
      if (!Array.isArray(rows) || rows.length === 0) throw new Error('Empty response');
      const now = Date.now();
      const map: Record<string, LiveQuote> = {};
      for (const r of rows) {
        if (!TRACKED_SYMBOLS_NO_SLASH.has(r.symbol)) continue;
        const base = r.symbol.replace(/USDT$/, '');
        const bid = Number(r.bidPrice);
        const ask = Number(r.askPrice);
        if (bid > 0 && ask > 0 && ask >= bid) {
          map[`${base}/USDT`] = {
            bid,
            ask,
            bidQty: Number(r.bidQty) || undefined,
            askQty: Number(r.askQty) || undefined,
            updatedAt: now,
          };
        }
      }
      this.liveQuotes.binance = map;
      this.updateExchangeTelemetry('binance', Date.now() - start, Object.keys(map).length > 0);
    } catch {
      this.updateExchangeTelemetry('binance', 0, false);
    }
  }

  private async fetchBybit(): Promise<void> {
    const start = Date.now();
    try {
      const data = (await this.fetchJsonWithTimeout(
        'https://api.bybit.com/v5/market/tickers?category=spot',
        3000
      )) as {
        result?: {
          list?: Array<{
            symbol: string;
            bid1Price: string;
            bid1Size: string;
            ask1Price: string;
            ask1Size: string;
            turnover24h: string;
          }>;
        };
      };
      const list = data?.result?.list;
      if (!Array.isArray(list) || list.length === 0) throw new Error('Empty response');
      const now = Date.now();
      const map: Record<string, LiveQuote> = {};
      for (const item of list) {
        if (!TRACKED_SYMBOLS_NO_SLASH.has(item.symbol)) continue;
        const base = item.symbol.replace(/USDT$/, '');
        const bid = Number(item.bid1Price);
        const ask = Number(item.ask1Price);
        if (bid > 0 && ask > 0 && ask >= bid) {
          map[`${base}/USDT`] = {
            bid,
            ask,
            bidQty: Number(item.bid1Size) || undefined,
            askQty: Number(item.ask1Size) || undefined,
            vol24hUsdt: Number(item.turnover24h) || undefined,
            updatedAt: now,
          };
        }
      }
      this.liveQuotes.bybit = map;
      this.updateExchangeTelemetry('bybit', Date.now() - start, Object.keys(map).length > 0);
    } catch {
      this.updateExchangeTelemetry('bybit', 0, false);
    }
  }

  private async fetchOkx(): Promise<void> {
    const start = Date.now();
    try {
      const data = (await this.fetchJsonWithTimeout(
        'https://www.okx.com/api/v5/market/tickers?instType=SPOT',
        3500
      )) as {
        data?: Array<{
          instId: string;
          bidPx: string;
          bidSz: string;
          askPx: string;
          askSz: string;
          volCcy24h: string;
        }>;
      };
      const rows = data?.data;
      if (!Array.isArray(rows) || rows.length === 0) throw new Error('Empty response');
      const now = Date.now();
      const map: Record<string, LiveQuote> = {};
      for (const row of rows) {
        if (!TRACKED_SYMBOLS_DASH.has(row.instId)) continue;
        const pair = row.instId.replace('-', '/');
        const bid = Number(row.bidPx);
        const ask = Number(row.askPx);
        if (bid > 0 && ask > 0 && ask >= bid) {
          map[pair] = {
            bid,
            ask,
            bidQty: Number(row.bidSz) || undefined,
            askQty: Number(row.askSz) || undefined,
            vol24hUsdt: Number(row.volCcy24h) || undefined,
            updatedAt: now,
          };
        }
      }
      this.liveQuotes.okx = map;
      this.updateExchangeTelemetry('okx', Date.now() - start, Object.keys(map).length > 0);
    } catch {
      this.updateExchangeTelemetry('okx', 0, false);
    }
  }

  private async fetchKucoin(): Promise<void> {
    const start = Date.now();
    try {
      const data = (await this.fetchJsonWithTimeout(
        'https://api.kucoin.com/api/v1/market/allTickers',
        3500
      )) as {
        data?: {
          ticker?: Array<{
            symbol: string;
            buy: string;
            bestBidSize: string;
            sell: string;
            bestAskSize: string;
            volValue: string;
          }>;
        };
      };
      const tickers = data?.data?.ticker;
      if (!Array.isArray(tickers) || tickers.length === 0) throw new Error('Empty response');
      const now = Date.now();
      const map: Record<string, LiveQuote> = {};
      for (const t of tickers) {
        if (!TRACKED_SYMBOLS_DASH.has(t.symbol)) continue;
        const pair = t.symbol.replace('-', '/');
        const bid = Number(t.buy);
        const ask = Number(t.sell);
        if (bid > 0 && ask > 0 && ask >= bid) {
          map[pair] = {
            bid,
            ask,
            bidQty: Number(t.bestBidSize) || undefined,
            askQty: Number(t.bestAskSize) || undefined,
            vol24hUsdt: Number(t.volValue) || undefined,
            updatedAt: now,
          };
        }
      }
      this.liveQuotes.kucoin = map;
      this.updateExchangeTelemetry('kucoin', Date.now() - start, Object.keys(map).length > 0);
    } catch {
      this.updateExchangeTelemetry('kucoin', 0, false);
    }
  }

  private async fetchGate(): Promise<void> {
    const start = Date.now();
    try {
      const rows = (await this.fetchJsonWithTimeout(
        'https://api.gateio.ws/api/v4/spot/tickers',
        3500
      )) as Array<{
        currency_pair: string;
        highest_bid: string;
        lowest_ask: string;
        quote_volume: string;
      }>;
      if (!Array.isArray(rows) || rows.length === 0) throw new Error('Empty response');
      const now = Date.now();
      const map: Record<string, LiveQuote> = {};
      for (const row of rows) {
        if (!TRACKED_SYMBOLS_UNDER.has(row.currency_pair)) continue;
        const pair = row.currency_pair.replace('_', '/');
        const bid = Number(row.highest_bid);
        const ask = Number(row.lowest_ask);
        if (bid > 0 && ask > 0 && ask >= bid) {
          map[pair] = {
            bid,
            ask,
            vol24hUsdt: Number(row.quote_volume) || undefined,
            updatedAt: now,
          };
        }
      }
      this.liveQuotes.gate = map;
      this.updateExchangeTelemetry('gate', Date.now() - start, Object.keys(map).length > 0);
    } catch {
      this.updateExchangeTelemetry('gate', 0, false);
    }
  }

  private async fetchMexc(): Promise<void> {
    const start = Date.now();
    try {
      const rows = (await this.fetchJsonWithTimeout(
        'https://api.mexc.com/api/v3/ticker/bookTicker',
        3500
      )) as Array<{
        symbol: string;
        bidPrice: string;
        bidQty: string;
        askPrice: string;
        askQty: string;
      }>;
      if (!Array.isArray(rows) || rows.length === 0) throw new Error('Empty response');
      const now = Date.now();
      const map: Record<string, LiveQuote> = {};
      for (const r of rows) {
        if (!TRACKED_SYMBOLS_NO_SLASH.has(r.symbol)) continue;
        const base = r.symbol.replace(/USDT$/, '');
        const bid = Number(r.bidPrice);
        const ask = Number(r.askPrice);
        if (bid > 0 && ask > 0 && ask >= bid) {
          map[`${base}/USDT`] = {
            bid,
            ask,
            bidQty: Number(r.bidQty) || undefined,
            askQty: Number(r.askQty) || undefined,
            updatedAt: now,
          };
        }
      }
      this.liveQuotes.mexc = map;
      this.updateExchangeTelemetry('mexc', Date.now() - start, Object.keys(map).length > 0);
    } catch {
      this.updateExchangeTelemetry('mexc', 0, false);
    }
  }

  private async fetchBitget(): Promise<void> {
    const start = Date.now();
    try {
      const data = (await this.fetchJsonWithTimeout(
        'https://api.bitget.com/api/v2/spot/market/tickers',
        3500
      )) as {
        data?: Array<{
          symbol: string;
          bidPr: string;
          bidSz: string;
          askPr: string;
          askSz: string;
          quoteVolume: string;
        }>;
      };
      const rows = data?.data;
      if (!Array.isArray(rows) || rows.length === 0) throw new Error('Empty response');
      const now = Date.now();
      const map: Record<string, LiveQuote> = {};
      for (const row of rows) {
        if (!TRACKED_SYMBOLS_NO_SLASH.has(row.symbol)) continue;
        const base = row.symbol.replace(/USDT$/, '');
        const bid = Number(row.bidPr);
        const ask = Number(row.askPr);
        if (bid > 0 && ask > 0 && ask >= bid) {
          map[`${base}/USDT`] = {
            bid,
            ask,
            bidQty: Number(row.bidSz) || undefined,
            askQty: Number(row.askSz) || undefined,
            vol24hUsdt: Number(row.quoteVolume) || undefined,
            updatedAt: now,
          };
        }
      }
      this.liveQuotes.bitget = map;
      this.updateExchangeTelemetry('bitget', Date.now() - start, Object.keys(map).length > 0);
    } catch {
      this.updateExchangeTelemetry('bitget', 0, false);
    }
  }

  private async fetchHtx(): Promise<void> {
    const start = Date.now();
    try {
      const data = (await this.fetchJsonWithTimeout('https://api.huobi.pro/market/tickers', 3500)) as {
        data?: Array<{
          symbol: string;
          bid: number;
          bidSize: number;
          ask: number;
          askSize: number;
          vol: number;
        }>;
      };
      const rows = data?.data;
      if (!Array.isArray(rows) || rows.length === 0) throw new Error('Empty response');
      const now = Date.now();
      const map: Record<string, LiveQuote> = {};
      for (const row of rows) {
        const upper = row.symbol.toUpperCase();
        if (!TRACKED_SYMBOLS_NO_SLASH.has(upper)) continue;
        const base = upper.replace(/USDT$/, '');
        const bid = Number(row.bid);
        const ask = Number(row.ask);
        if (bid > 0 && ask > 0 && ask >= bid) {
          map[`${base}/USDT`] = {
            bid,
            ask,
            bidQty: Number(row.bidSize) || undefined,
            askQty: Number(row.askSize) || undefined,
            vol24hUsdt: Number(row.vol) || undefined,
            updatedAt: now,
          };
        }
      }
      this.liveQuotes.htx = map;
      this.updateExchangeTelemetry('htx', Date.now() - start, Object.keys(map).length > 0);
    } catch {
      this.updateExchangeTelemetry('htx', 0, false);
    }
  }

  private async fetchKraken(): Promise<void> {
    const start = Date.now();
    try {
      const pairsParam = Object.values(KRAKEN_PAIR_MAP).join(',');
      const data = (await this.fetchJsonWithTimeout(
        `https://api.kraken.com/0/public/Ticker?pair=${encodeURIComponent(pairsParam)}`,
        3500
      )) as {
        error?: string[];
        result?: Record<string, { b?: [string, string, string]; a?: [string, string, string]; v?: [string, string] }>;
      };
      if (!data?.result) throw new Error('Empty Kraken result');
      const now = Date.now();
      const map: Record<string, LiveQuote> = {};
      for (const [respKey, val] of Object.entries(data.result)) {
        const mapped =
          KRAKEN_REVERSE_MAP[respKey] ||
          Object.entries(KRAKEN_PAIR_MAP).reduce<string | undefined>((acc, [base, kp]) => {
            if (acc) return acc;
            if (respKey.includes(kp) || respKey === kp) return `${base}/USDT`;
            return undefined;
          }, undefined);
        if (!mapped) continue;
        const bid = Number(val.b?.[0]);
        const ask = Number(val.a?.[0]);
        if (bid > 0 && ask > 0 && ask >= bid) {
          map[mapped] = {
            bid,
            ask,
            bidQty: Number(val.b?.[2]) || undefined,
            askQty: Number(val.a?.[2]) || undefined,
            vol24hUsdt: val.v?.[1] ? Number(val.v[1]) * ((bid + ask) / 2) : undefined,
            updatedAt: now,
          };
        }
      }
      this.liveQuotes.kraken = map;
      this.updateExchangeTelemetry('kraken', Date.now() - start, Object.keys(map).length > 0);
    } catch {
      this.updateExchangeTelemetry('kraken', 0, false);
    }
  }

  private async fetchCryptoCom(): Promise<void> {
    const start = Date.now();
    try {
      const data = (await this.fetchJsonWithTimeout(
        'https://api.crypto.com/exchange/v1/public/get-tickers',
        3500
      )) as {
        result?: {
          data?: Array<{ i: string; b: string; k: string; vv: string }>;
        };
      };
      const rows = data?.result?.data;
      if (!Array.isArray(rows) || rows.length === 0) throw new Error('Empty response');
      const now = Date.now();
      const map: Record<string, LiveQuote> = {};
      for (const row of rows) {
        if (!TRACKED_SYMBOLS_UNDER.has(row.i)) continue;
        const pair = row.i.replace('_', '/');
        const bid = Number(row.b);
        const ask = Number(row.k);
        if (bid > 0 && ask > 0 && ask >= bid) {
          map[pair] = {
            bid,
            ask,
            vol24hUsdt: Number(row.vv) || undefined,
            updatedAt: now,
          };
        }
      }
      this.liveQuotes.cryptocom = map;
      this.updateExchangeTelemetry('cryptocom', Date.now() - start, Object.keys(map).length > 0);
    } catch {
      this.updateExchangeTelemetry('cryptocom', 0, false);
    }
  }

  private async fetchMercadoBitcoin(): Promise<void> {
    const start = Date.now();
    try {
      const brlSymbols = [
        'USDT-BRL',
        ...TRACKED_ASSETS.map((a) => `${a.baseAsset}-BRL`),
      ].join(',');
      const data = (await this.fetchJsonWithTimeout(
        `https://api.mercadobitcoin.net/api/v4/tickers?symbols=${brlSymbols}`,
        3500
      )) as Array<{ pair: string; buy: string; sell: string; vol: string }>;
      if (!Array.isArray(data) || data.length === 0) throw new Error('Empty response');
      const now = Date.now();
      const usdtBrl = data.find((d) => d.pair === 'USDT-BRL');
      if (usdtBrl && Number(usdtBrl.buy) > 3 && Number(usdtBrl.sell) > 3) {
        this.usdToBrl = (Number(usdtBrl.buy) + Number(usdtBrl.sell)) / 2;
      }
      const map: Record<string, LiveQuote> = {};
      for (const item of data) {
        if (item.pair === 'USDT-BRL') continue;
        const base = item.pair.replace('-BRL', '');
        const symbol = `${base}/USDT`;
        if (!TRACKED_BY_SYMBOL.has(symbol)) continue;
        const bid = Number(item.buy) / this.usdToBrl;
        const ask = Number(item.sell) / this.usdToBrl;
        if (bid > 0 && ask > 0 && ask >= bid) {
          map[symbol] = {
            bid,
            ask,
            vol24hUsdt: Number(item.vol) ? Number(item.vol) * ((bid + ask) / 2) : undefined,
            updatedAt: now,
          };
        }
      }
      this.liveQuotes.mercadobitcoin = map;
      this.updateExchangeTelemetry('mercadobitcoin', Date.now() - start, Object.keys(map).length > 0);
    } catch {
      this.updateExchangeTelemetry('mercadobitcoin', 0, false);
    }
  }

  /**
   * Fetches the REAL Level-2 order book directly from the target exchange public REST API.
   * Cached briefly (1.5s) to stay responsive while respecting exchange rate limits.
   */
  public async fetchLiveOrderBook(exchange: ExchangeId, symbol: string): Promise<OrderBookSnapshot | null> {
    const cacheKey = `${exchange}:${symbol}`;
    const cached = this.orderBookCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      return cached.snapshot;
    }

    const [base, quote] = symbol.split('/');
    if (!base || !quote) return null;

    const now = Date.now();
    try {
      let asks: OrderBookLevel[] = [];
      let bids: OrderBookLevel[] = [];

      switch (exchange) {
        case 'binance': {
          const data = (await this.fetchJsonWithTimeout(
            `https://data-api.binance.vision/api/v3/depth?symbol=${base}${quote}&limit=20`,
            3500
          )) as { asks?: Array<[string, string]>; bids?: Array<[string, string]> };
          asks = normalizeLevels(data.asks ?? []);
          bids = normalizeLevels(data.bids ?? []);
          break;
        }
        case 'bybit': {
          const data = (await this.fetchJsonWithTimeout(
            `https://api.bybit.com/v5/market/orderbook?category=spot&symbol=${base}${quote}&limit=20`,
            3000
          )) as { result?: { a?: Array<[string, string]>; b?: Array<[string, string]> } };
          asks = normalizeLevels(data.result?.a ?? []);
          bids = normalizeLevels(data.result?.b ?? []);
          break;
        }
        case 'okx': {
          const data = (await this.fetchJsonWithTimeout(
            `https://www.okx.com/api/v5/market/books?instId=${base}-${quote}&sz=20`,
            3500
          )) as { data?: Array<{ asks?: Array<[string, string]>; bids?: Array<[string, string]> }> };
          const book = data.data?.[0];
          asks = normalizeLevels(book?.asks ?? []);
          bids = normalizeLevels(book?.bids ?? []);
          break;
        }
        case 'kucoin': {
          const data = (await this.fetchJsonWithTimeout(
            `https://api.kucoin.com/api/v1/market/orderbook/level2_20?symbol=${base}-${quote}`,
            3500
          )) as { data?: { asks?: Array<[string, string]>; bids?: Array<[string, string]> } };
          asks = normalizeLevels(data.data?.asks ?? []);
          bids = normalizeLevels(data.data?.bids ?? []);
          break;
        }
        case 'gate': {
          const data = (await this.fetchJsonWithTimeout(
            `https://api.gateio.ws/api/v4/spot/order_book?currency_pair=${base}_${quote}&limit=20`,
            3500
          )) as { asks?: Array<[string, string]>; bids?: Array<[string, string]> };
          asks = normalizeLevels(data.asks ?? []);
          bids = normalizeLevels(data.bids ?? []);
          break;
        }
        case 'mexc': {
          const data = (await this.fetchJsonWithTimeout(
            `https://api.mexc.com/api/v3/depth?symbol=${base}${quote}&limit=20`,
            3500
          )) as { asks?: Array<[string, string]>; bids?: Array<[string, string]> };
          asks = normalizeLevels(data.asks ?? []);
          bids = normalizeLevels(data.bids ?? []);
          break;
        }
        case 'bitget': {
          const data = (await this.fetchJsonWithTimeout(
            `https://api.bitget.com/api/v2/spot/market/orderbook?symbol=${base}${quote}&limit=20`,
            3500
          )) as { data?: { asks?: Array<[string, string]>; bids?: Array<[string, string]> } };
          asks = normalizeLevels(data.data?.asks ?? []);
          bids = normalizeLevels(data.data?.bids ?? []);
          break;
        }
        case 'htx': {
          const data = (await this.fetchJsonWithTimeout(
            `https://api.huobi.pro/market/depth?symbol=${base.toLowerCase()}${quote.toLowerCase()}&type=step0`,
            3500
          )) as { tick?: { asks?: Array<[number, number]>; bids?: Array<[number, number]> } };
          asks = normalizeLevels((data.tick?.asks ?? []).slice(0, 20));
          bids = normalizeLevels((data.tick?.bids ?? []).slice(0, 20));
          break;
        }
        case 'kraken': {
          const kPair = KRAKEN_PAIR_MAP[base] ?? `${base}${quote}`;
          const data = (await this.fetchJsonWithTimeout(
            `https://api.kraken.com/0/public/Depth?pair=${encodeURIComponent(kPair)}&count=20`,
            3500
          )) as { result?: Record<string, { asks?: Array<[string, string, number]>; bids?: Array<[string, string, number]> }> };
          const first = Object.values(data.result ?? {})[0];
          asks = normalizeLevels((first?.asks ?? []).map((l) => [l[0], l[1]]));
          bids = normalizeLevels((first?.bids ?? []).map((l) => [l[0], l[1]]));
          break;
        }
        case 'coinbase': {
          const data = (await this.fetchJsonWithTimeout(
            `https://api.exchange.coinbase.com/products/${base}-USD/book?level=2`,
            3500
          )) as { asks?: Array<[string, string, number]>; bids?: Array<[string, string, number]> };
          asks = normalizeLevels((data.asks ?? []).slice(0, 20).map((l) => [l[0], l[1]]));
          bids = normalizeLevels((data.bids ?? []).slice(0, 20).map((l) => [l[0], l[1]]));
          break;
        }
        case 'cryptocom': {
          const data = (await this.fetchJsonWithTimeout(
            `https://api.crypto.com/exchange/v1/public/get-book?instrument_name=${base}_${quote}&depth=20`,
            3500
          )) as { result?: { data?: Array<{ asks?: Array<[string, string]>; bids?: Array<[string, string]> }> } };
          const book = data.result?.data?.[0];
          asks = normalizeLevels(book?.asks ?? []);
          bids = normalizeLevels(book?.bids ?? []);
          break;
        }
        case 'mercadobitcoin': {
          const data = (await this.fetchJsonWithTimeout(
            `https://api.mercadobitcoin.net/api/v4/${base}-BRL/orderbook?limit=20`,
            3500
          )) as { asks?: Array<[string, string]>; bids?: Array<[string, string]> };
          asks = normalizeLevels(data.asks ?? [], this.usdToBrl);
          bids = normalizeLevels(data.bids ?? [], this.usdToBrl);
          break;
        }
        default:
          return null;
      }

      if (asks.length === 0 && bids.length === 0) return null;

      asks.sort((a, b) => a.price - b.price);
      bids.sort((a, b) => b.price - a.price);

      const snapshot: OrderBookSnapshot = {
        exchange,
        symbol,
        asks,
        bids,
        timestamp: now,
        source: 'live_api',
      };
      this.orderBookCache.set(cacheKey, { snapshot, expiresAt: now + 1500 });
      return snapshot;
    } catch {
      return null;
    }
  }

  public async getLiveOrderBookForPair(symbol: string, buyExchange: ExchangeId, sellExchange: ExchangeId) {
    const [buySnap, sellSnap] = await Promise.all([
      this.fetchLiveOrderBook(buyExchange, symbol),
      this.fetchLiveOrderBook(sellExchange, symbol),
    ]);

    if (!buySnap && !sellSnap) {
      return null;
    }

    const buyBook = buySnap?.asks ?? [];
    const sellBook = sellSnap?.bids ?? [];
    const bestBuy = buyBook[0]?.price ?? 0;
    const bestSell = sellBook[0]?.price ?? 0;
    const grossSpreadPct = bestBuy > 0 && bestSell > 0 ? ((bestSell - bestBuy) / bestBuy) * 100 : 0;

    return {
      symbol,
      buyExchange,
      sellExchange,
      buyBook,
      sellBook,
      grossSpreadPct: Number(grossSpreadPct.toFixed(4)),
      buySource: buySnap?.source ?? 'hybrid_book',
      sellSource: sellSnap?.source ?? 'hybrid_book',
      feedSource: buySnap && sellSnap ? 'live_api' : 'hybrid_book',
      timestamp: Date.now(),
    };
  }

  /**
   * Computes ONLY real cross-exchange arbitrage pairs from live public quotes.
   * Zero synthetic prices or fake sine-wave spreads.
   */
  private computeRealSnapshot(): MarketSnapshotResponse {
    const now = Date.now();
    const freshCutoff = now - 60_000;
    const opportunities: ArbitrageOpportunity[] = [];
    let trackedPairCount = 0;

    for (const asset of TRACKED_ASSETS) {
      const liveEntries: Array<{ exchange: ExchangeId; quote: LiveQuote }> = [];
      for (const ex of EXCHANGE_CATALOG) {
        const q = this.liveQuotes[ex.id]?.[asset.symbol];
        if (!q || q.updatedAt < freshCutoff || q.ask <= 0 || q.bid <= 0) continue;
        liveEntries.push({ exchange: ex.id, quote: q });
      }

      if (liveEntries.length < 2) continue;
      trackedPairCount += liveEntries.length * (liveEntries.length - 1);

      // Find the best (lowest) real ask and best (highest) real bid across distinct exchanges
      let bestBuy: { exchange: ExchangeId; quote: LiveQuote } | null = null;
      let bestSell: { exchange: ExchangeId; quote: LiveQuote } | null = null;

      // Evaluate all distinct ordered pairs to pick the maximum real positive (or least negative) spread
      let bestSpread = -Infinity;
      for (const buyCandidate of liveEntries) {
        for (const sellCandidate of liveEntries) {
          if (buyCandidate.exchange === sellCandidate.exchange) continue;
          const spread = ((sellCandidate.quote.bid - buyCandidate.quote.ask) / buyCandidate.quote.ask) * 100;
          // Discard obvious bad-ticker outliers (> 35% between major venues usually indicates mismatched symbol or delisted pair)
          if (spread > 35 || spread < -25) continue;
          if (spread > bestSpread) {
            bestSpread = spread;
            bestBuy = buyCandidate;
            bestSell = sellCandidate;
          }
        }
      }

      if (!bestBuy || !bestSell) continue;

      const buyPrice = bestBuy.quote.ask;
      const sellPrice = bestSell.quote.bid;
      const grossSpreadPct = ((sellPrice - buyPrice) / buyPrice) * 100;

      // Seed top-of-book directly from live ticker quote (full L2 depth fetched live when user opens Auditor)
      const buyBook = quoteToTopBook(buyPrice, bestBuy.quote.askQty);
      const sellBook = quoteToTopBook(sellPrice, bestSell.quote.bidQty);
      const buyTopQuote = buyBook[0]?.totalQuote ?? 0;
      const sellTopQuote = sellBook[0]?.totalQuote ?? 0;
      const liquidityUsdt = buyTopQuote > 0 && sellTopQuote > 0 ? Math.min(buyTopQuote, sellTopQuote) : 0;

      const volCandidates = liveEntries
        .map((e) => e.quote.vol24hUsdt ?? 0)
        .filter((v) => v > 0);
      const volume24hUsdt = volCandidates.length > 0 ? Math.round(volCandidates.reduce((a, b) => a + b, 0)) : 0;

      opportunities.push({
        id: `${asset.symbol}-${bestBuy.exchange}-${bestSell.exchange}`,
        symbol: asset.symbol,
        baseAsset: asset.baseAsset,
        quoteAsset: 'USDT',
        buyExchange: bestBuy.exchange,
        sellExchange: bestSell.exchange,
        buyPrice: Number(buyPrice.toPrecision(7)),
        sellPrice: Number(sellPrice.toPrecision(7)),
        grossSpreadPct: Number(grossSpreadPct.toFixed(2)),
        liquidityUsdt: Math.round(liquidityUsdt),
        volume24hUsdt,
        network: asset.network,
        hasLiquidity: liquidityUsdt >= 100 || (buyTopQuote === 0 && sellTopQuote === 0),
        buyBook,
        sellBook,
        feedSource: 'live_api',
        updatedAt: Math.min(bestBuy.quote.updatedAt, bestSell.quote.updatedAt),
        priceDelta: grossSpreadPct > 0.15 ? 'up' : grossSpreadPct < -0.15 ? 'down' : 'flat',
      });
    }

    opportunities.sort((a, b) => b.grossSpreadPct - a.grossSpreadPct);
    this.totalPairsTracked = trackedPairCount;

    const exchanges = Array.from(this.exchanges.values());
    const liveExchangesCount = exchanges.filter((e) => e.connected && e.feedSource === 'live_api').length;

    return {
      timestamp: now,
      usdToBrl: Number(this.usdToBrl.toFixed(2)),
      totalPairsTracked: trackedPairCount,
      liveExchangesCount,
      opportunities,
      exchanges,
    };
  }

  public buildSnapshot(): MarketSnapshotResponse {
    return this.latestSnapshot;
  }

  public getLatestSnapshot(): MarketSnapshotResponse {
    return this.latestSnapshot;
  }
}

export const exchangeService = new ExchangeService();
