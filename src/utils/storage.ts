import type { AutoTradeConfig, ExchangeId, ExecutedTrade, QuoteCurrency } from '../types/arbitrage';

const STORAGE_KEY = 'arbpulse_state_v1';

export interface PersistedExchangePrefs {
  enabledForScan: boolean;
  isAttackPool: boolean;
  balanceUsdt: number;
}

export interface PersistedAppState {
  currency: QuoteCurrency;
  auditCapitalUsdt: number;
  viewMode?: 'list' | 'catalog';
  autoTrade: AutoTradeConfig;
  exchangePrefs: Partial<Record<ExchangeId, PersistedExchangePrefs>>;
  trades: ExecutedTrade[];
}

export const DEFAULT_AUTO_TRADE_CONFIG: AutoTradeConfig = {
  enabled: false,
  mode: 'paper',
  capitalPerTradeUsdt: 500,
  minNetSpreadPct: 1.0,
  minNetProfitUsdt: 5,
  maxSlippagePct: 1.2,
  fastNetworkOnly: true,
  maxNetworkMinutes: 5,
  intervalSeconds: 4,
  soundAlertEnabled: true,
  soundAlertMinSpreadPct: 5.0,
  repositionCapital: true,
  restrictBuyToAttackPool: false,
};

export function loadPersistedState(): Partial<PersistedAppState> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Partial<PersistedAppState>;
    return typeof parsed === 'object' && parsed !== null ? parsed : {};
  } catch {
    return {};
  }
}

export function savePersistedState(state: PersistedAppState): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify({
      ...state,
      trades: state.trades.slice(0, 250),
    }));
  } catch {
    // Ignore storage quota errors
  }
}
