import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildProfitCurve,
  escapeCsvCell,
  filterAndSortOpportunities,
  findOptimalCapital,
  sweepOrderBook,
} from './arbitrageEngine';
import type { ArbitrageOpportunity, ExchangeId, OrderBookLevel } from '../types/arbitrage';

function level(price: number, quantity: number): OrderBookLevel {
  return { price, quantity, totalQuote: price * quantity };
}

test('sweepOrderBook mirrors shallow-book slippage paradox ($500 profitable vs $1000 loss)', () => {
  // Shallow top-of-book: ~12.5% headline spread, ~$520 of clean liquidity, then sharp dropoff
  const buyAsks: OrderBookLevel[] = [
    level(0.35, 1450), // ~$507.50 available at 0.35
    level(0.41, 2000), // sharp ask spike above $507
    level(0.44, 5000),
  ];
  const sellBids: OrderBookLevel[] = [
    level(0.399, 1300), // ~$518.70 available at 0.399
    level(0.33, 2500),  // sharp bid dropoff
    level(0.31, 5000),
  ];

  const audit500 = sweepOrderBook({
    capitalUsdt: 500,
    buyAsks,
    sellBids,
    buyFeePct: 0.1,
    sellFeePct: 0.1,
    networkFeeUsdt: 1.5,
  });

  const audit1000 = sweepOrderBook({
    capitalUsdt: 1000,
    buyAsks,
    sellBids,
    buyFeePct: 0.1,
    sellFeePct: 0.1,
    networkFeeUsdt: 1.5,
  });

  assert.equal(audit500.valid, true);
  assert.ok(audit500.netProfitUsdt > 55, `Expected $500 net profit > $55, got ${audit500.netProfitUsdt}`);
  assert.ok(audit1000.netProfitUsdt < 0, `Expected $1000 net loss on thin book, got ${audit1000.netProfitUsdt}`);
  assert.ok(audit1000.totalSlippagePct > audit500.totalSlippagePct);
});

test('buildProfitCurve and findOptimalCapital locate peak liquidity entry', () => {
  const buyAsks: OrderBookLevel[] = [
    level(1.0, 260),
    level(1.04, 300),
    level(1.12, 1000),
  ];
  const sellBids: OrderBookLevel[] = [
    level(1.1, 260),
    level(1.02, 300),
    level(0.95, 1000),
  ];

  const curve = buildProfitCurve({
    buyAsks,
    sellBids,
    buyFeePct: 0.1,
    sellFeePct: 0.1,
    networkFeeUsdt: 1,
    steps: [50, 100, 250, 500, 1000],
  });

  const optimal = findOptimalCapital(curve);
  assert.ok(optimal !== null);
  assert.equal(optimal.capitalUsdt, 250);
  assert.ok(optimal.netProfitUsdt > 20);
});

test('sweepOrderBook handles zero capital and empty books safely', () => {
  const res = sweepOrderBook({
    capitalUsdt: 0,
    buyAsks: [],
    sellBids: [],
    buyFeePct: 0.1,
    sellFeePct: 0.1,
    networkFeeUsdt: 2,
  });
  assert.equal(res.valid, false);
  assert.equal(res.filledBaseQty, 0);
  assert.equal(res.netProfitUsdt, -2);
});

test('filterAndSortOpportunities respects liquidity, search, and enabled exchanges', () => {
  const mkOpp = (overrides: Partial<ArbitrageOpportunity>): ArbitrageOpportunity => ({
    id: 'opp-1',
    symbol: 'ZIL/USDT',
    baseAsset: 'ZIL',
    quoteAsset: 'USDT',
    buyExchange: 'htx',
    sellExchange: 'kucoin',
    buyPrice: 0.35,
    sellPrice: 0.399,
    grossSpreadPct: 14,
    liquidityUsdt: 800,
    volume24hUsdt: 500000,
    network: { network: 'TRC20', status: 'open', feeUsdt: 1, estimatedMinutes: 2 },
    hasLiquidity: true,
    buyBook: [level(0.35, 3000)],
    sellBook: [level(0.399, 3000)],
    feedSource: 'live_api',
    updatedAt: Date.now(),
    ...overrides,
  });

  const opps = [
    mkOpp({ id: '1', symbol: 'ZIL/USDT', buyExchange: 'htx', sellExchange: 'kucoin', grossSpreadPct: 14 }),
    mkOpp({ id: '2', symbol: 'MOVE/USDT', buyExchange: 'binance', sellExchange: 'okx', grossSpreadPct: 3.2, hasLiquidity: false }),
    mkOpp({ id: '3', symbol: 'BTC/USDT', buyExchange: 'bybit', sellExchange: 'binance', grossSpreadPct: 1.5, network: { network: 'ARB', status: 'congested', feeUsdt: 0.8, estimatedMinutes: 12 } }),
  ];

  const enabled = new Set<ExchangeId>(['htx', 'kucoin', 'binance', 'okx', 'bybit']);

  const liqOnly = filterAndSortOpportunities({
    opportunities: opps,
    filters: {
      search: '',
      minSpreadPct: 1,
      onlyWithLiquidity: true,
      onlyOpenNetworks: true,
      buyExchangeFilter: 'all',
      sellExchangeFilter: 'all',
      sortBy: 'grossSpreadPct',
      sortDir: 'desc',
      auditCapitalUsdt: 500,
    },
    enabledExchangeIds: enabled,
    feeLookup: () => 0.1,
  });

  assert.equal(liqOnly.length, 1);
  assert.equal(liqOnly[0].symbol, 'ZIL/USDT');

  const searchMove = filterAndSortOpportunities({
    opportunities: opps,
    filters: {
      search: 'move',
      minSpreadPct: 0,
      onlyWithLiquidity: false,
      onlyOpenNetworks: false,
      buyExchangeFilter: 'all',
      sellExchangeFilter: 'all',
      sortBy: 'grossSpreadPct',
      sortDir: 'desc',
      auditCapitalUsdt: 500,
    },
    enabledExchangeIds: enabled,
    feeLookup: () => 0.1,
  });
  assert.equal(searchMove.length, 1);
  assert.equal(searchMove[0].symbol, 'MOVE/USDT');
});

test('escapeCsvCell neutralizes spreadsheet formula injection', () => {
  assert.equal(escapeCsvCell('=SUM(A1:A2)'), `"'=SUM(A1:A2)"`);
  assert.equal(escapeCsvCell('+cmd'), `"'+cmd"`);
  assert.equal(escapeCsvCell('Binance'), `"Binance"`);
  assert.equal(escapeCsvCell('a "quote"'), `"a ""quote"""`);
});
