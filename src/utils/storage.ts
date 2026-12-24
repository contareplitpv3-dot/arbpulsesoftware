import type { ExchangeId, ExecutedTrade, QuoteCurrency } from '../types/arbitrage';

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
  exchangePrefs: Partial<Record<ExchangeId, PersistedExchangePrefs>>;
  trades: ExecutedTrade[];
}

export function loadPersistedState(): Partial<PersistedAppState> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Partial<PersistedAppState>;
    if (typeof parsed !== 'object' || parsed === null) return {};
    const trades = Array.isArray(parsed.trades)
      ? parsed.trades
          .filter((t) => t && (t.origin as string) !== 'auto_trade')
          .map((t) => ({ ...t, origin: 'manual' as const }))
      : undefined;
    return { ...parsed, trades };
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
