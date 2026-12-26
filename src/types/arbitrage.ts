export type ExchangeId =
  | 'binance'
  | 'bybit'
  | 'okx'
  | 'kucoin'
  | 'gate'
  | 'mexc'
  | 'htx'
  | 'bitget'
  | 'kraken'
  | 'mercadobitcoin'
  | 'coinbase'
  | 'cryptocom'
  | 'upbit';

export type QuoteCurrency = 'USDT' | 'BRL';

export type NetworkStatus = 'open' | 'congested' | 'maintenance';

export type FeedSource = 'live_api' | 'hybrid_book';

export interface OrderBookLevel {
  price: number;
  quantity: number;
  totalQuote: number;
}

export interface OrderBookSnapshot {
  exchange: ExchangeId;
  symbol: string;
  asks: OrderBookLevel[]; // Sorted ascending by price (best ask first)
  bids: OrderBookLevel[]; // Sorted descending by price (best bid first)
  timestamp: number;
  source: FeedSource;
}

export interface ExchangeInfo {
  id: ExchangeId;
  name: string;
  shortName: string;
  region: 'Global' | 'Brasil' | 'Ásia' | 'EUA';
  takerFeePct: number;
  makerFeePct: number;
  avgWithdrawFeeUsdt: number;
  apiBaseUrl: string;
  publicFeedSupported: boolean;
  privateKeyConfigured: boolean;
  connected: boolean;
  feedSource: FeedSource;
  latencyMs: number;
  lastChecked: number;
  enabledForScan: boolean;
  isAttackPool: boolean;
  balanceUsdt: number;
}

export interface NetworkRouteInfo {
  network: string;
  status: NetworkStatus;
  feeUsdt: number;
  estimatedMinutes: number;
}

export interface ArbitrageOpportunity {
  id: string;
  symbol: string;
  baseAsset: string;
  quoteAsset: 'USDT';
  buyExchange: ExchangeId;
  sellExchange: ExchangeId;
  buyPrice: number;
  sellPrice: number;
  grossSpreadPct: number;
  liquidityUsdt: number; // Estimated usable depth before excessive slippage
  volume24hUsdt: number;
  network: NetworkRouteInfo;
  hasLiquidity: boolean;
  buyBook: OrderBookLevel[]; // Asks on buy exchange
  sellBook: OrderBookLevel[]; // Bids on sell exchange
  feedSource: FeedSource;
  updatedAt: number;
  priceDelta?: 'up' | 'down' | 'flat';
}

export interface ConsumedLevel {
  price: number;
  availableQty: number;
  filledQty: number;
  filledQuote: number;
  cumulativeQuote: number;
  utilizationPct: number;
}

export interface BookAuditResult {
  capitalUsdt: number;
  valid: boolean;
  reason?: string;
  filledBaseQty: number;
  buyCostUsdt: number;
  sellProceedsUsdt: number;
  bestBuyPrice: number;
  vwapBuyPrice: number;
  bestSellPrice: number;
  vwapSellPrice: number;
  grossSpreadPct: number;
  effectiveSpreadPct: number;
  buySlippagePct: number;
  sellSlippagePct: number;
  totalSlippagePct: number;
  buyFeeUsdt: number;
  sellFeeUsdt: number;
  networkFeeUsdt: number;
  totalFeesUsdt: number;
  grossProfitUsdt: number;
  netProfitUsdt: number;
  roiPct: number;
  depthCoveragePct: number;
  buyLevelsConsumed: ConsumedLevel[];
  sellLevelsConsumed: ConsumedLevel[];
}

export interface ProfitCurvePoint {
  capitalUsdt: number;
  netProfitUsdt: number;
  roiPct: number;
  totalSlippagePct: number;
}

export interface ExecutedTrade {
  id: string;
  timestamp: number;
  symbol: string;
  buyExchange: ExchangeId;
  sellExchange: ExchangeId;
  capitalUsdt: number;
  grossSpreadPct: number;
  effectiveSpreadPct: number;
  totalSlippagePct: number;
  totalFeesUsdt: number;
  netProfitUsdt: number;
  roiPct: number;
  network: string;
  origin: 'manual';
  mode: 'paper' | 'live_api';
  status: 'completed' | 'partial' | 'failed';
  buyOrderId?: string;
  sellOrderId?: string;
  note?: string;
}

export interface LiveOrderLegResult {
  ok: boolean;
  exchangeId: ExchangeId;
  side: 'buy' | 'sell';
  orderId?: string;
  executedQty?: number;
  avgPrice?: number;
  quoteAmount?: number;
  message: string;
}

export interface LiveTradeExecutionResponse {
  ok: boolean;
  status: 'completed' | 'partial' | 'failed';
  message: string;
  buyOrder: LiveOrderLegResult;
  sellOrder?: LiveOrderLegResult;
  trade?: ExecutedTrade;
}

export interface TelemetryPoint {
  timestamp: number;
  label: string;
  cumulativeProfitUsdt: number;
  bestSpreadPct: number;
  avgSpreadPct: number;
  totalLiquidityUsdt: number;
}

export interface MarketSnapshotResponse {
  timestamp: number;
  usdToBrl: number;
  totalPairsTracked: number;
  liveExchangesCount: number;
  opportunities: ArbitrageOpportunity[];
  exchanges: ExchangeInfo[];
}

export interface FilterState {
  search: string;
  minSpreadPct: number;
  onlyWithLiquidity: boolean;
  onlyOpenNetworks: boolean;
  buyExchangeFilter: ExchangeId | 'all';
  sellExchangeFilter: ExchangeId | 'all';
  sortBy: 'netProfit' | 'grossSpreadPct' | 'liquidityUsdt' | 'volume24hUsdt';
  sortDir: 'desc' | 'asc';
  auditCapitalUsdt: number;
}

export interface ExchangeCredentialMeta {
  exchangeId: ExchangeId;
  maskedKey: string;
  label: string;
  hasPassphrase: boolean;
  lastTestOk: boolean | null;
  lastTestMsg: string | null;
  lastTestedAt: number | null;
  realBalanceUsdt: number | null;
  withdrawWarning: boolean;
  updatedAt: number;
}

export interface ServerInfoResponse {
  persistentVaultConfigured: boolean;
  sessionSecretConfigured: boolean;
  publicServerIp: string | null;
  liveTestSupportedExchanges: ExchangeId[];
  liveTradeSupportedExchanges?: ExchangeId[];
  passphraseExchanges: ExchangeId[];
}
