import type {
  ArbitrageOpportunity,
  BookAuditResult,
  ConsumedLevel,
  ExchangeId,
  FilterState,
  OrderBookLevel,
  ProfitCurvePoint,
  QuoteCurrency,
} from '../types/arbitrage';

export const DEFAULT_USD_TO_BRL = 5.82;

/**
 * Walks both sides of the order books (Asks on Buy exchange, Bids on Sell exchange)
 * to calculate exact fill volume, VWAP execution prices, slippage, fees, and real net profit.
 * Mirrors the exact real-world liquidity sweep explained in the ARBPULSE workflow.
 */
export function sweepOrderBook(params: {
  capitalUsdt: number;
  buyAsks: OrderBookLevel[];
  sellBids: OrderBookLevel[];
  buyFeePct: number;
  sellFeePct: number;
  networkFeeUsdt: number;
}): BookAuditResult {
  const { capitalUsdt, buyAsks, sellBids, buyFeePct, sellFeePct, networkFeeUsdt } = params;

  const sortedAsks = [...buyAsks].filter((l) => l.price > 0 && l.quantity > 0).sort((a, b) => a.price - b.price);
  const sortedBids = [...sellBids].filter((l) => l.price > 0 && l.quantity > 0).sort((a, b) => b.price - a.price);

  if (capitalUsdt <= 0 || sortedAsks.length === 0 || sortedBids.length === 0) {
    return {
      capitalUsdt,
      valid: false,
      reason: capitalUsdt <= 0 ? 'Informe um capital maior que zero.' : 'Liquidez insuficiente no order book.',
      filledBaseQty: 0,
      buyCostUsdt: 0,
      sellProceedsUsdt: 0,
      bestBuyPrice: sortedAsks[0]?.price ?? 0,
      vwapBuyPrice: 0,
      bestSellPrice: sortedBids[0]?.price ?? 0,
      vwapSellPrice: 0,
      grossSpreadPct: 0,
      effectiveSpreadPct: 0,
      buySlippagePct: 0,
      sellSlippagePct: 0,
      totalSlippagePct: 0,
      buyFeeUsdt: 0,
      sellFeeUsdt: 0,
      networkFeeUsdt,
      totalFeesUsdt: networkFeeUsdt,
      grossProfitUsdt: 0,
      netProfitUsdt: -networkFeeUsdt,
      roiPct: 0,
      depthCoveragePct: 0,
      buyLevelsConsumed: [],
      sellLevelsConsumed: [],
    };
  }

  const bestBuyPrice = sortedAsks[0].price;
  const bestSellPrice = sortedBids[0].price;
  const grossSpreadPct = bestBuyPrice > 0 ? ((bestSellPrice - bestBuyPrice) / bestBuyPrice) * 100 : 0;

  // Step 1: Sweep Buy Asks with available capital (reserve buy fee fraction so total outlay == capitalUsdt)
  const feeMultiplier = 1 + Math.max(0, buyFeePct) / 100;
  let remainingBudgetForAssets = capitalUsdt / feeMultiplier;
  let totalBoughtQty = 0;
  let buyAssetCostUsdt = 0;
  let cumulativeBuyQuote = 0;
  const buyLevelsConsumed: ConsumedLevel[] = [];

  for (const level of sortedAsks) {
    if (remainingBudgetForAssets <= 1e-8) break;
    const levelQuoteCapacity = level.price * level.quantity;
    const quoteUsed = Math.min(remainingBudgetForAssets, levelQuoteCapacity);
    const qtyBought = quoteUsed / level.price;

    totalBoughtQty += qtyBought;
    buyAssetCostUsdt += quoteUsed;
    cumulativeBuyQuote += quoteUsed;
    remainingBudgetForAssets -= quoteUsed;

    buyLevelsConsumed.push({
      price: level.price,
      availableQty: level.quantity,
      filledQty: qtyBought,
      filledQuote: quoteUsed,
      cumulativeQuote: cumulativeBuyQuote,
      utilizationPct: level.quantity > 0 ? Math.min(100, (qtyBought / level.quantity) * 100) : 0,
    });
  }

  const maxBuyDepthAssetQty = totalBoughtQty;
  // Step 2: Sweep Sell Bids with the exact bought asset quantity
  let remainingQtyToSell = maxBuyDepthAssetQty;
  let totalSoldQty = 0;
  let sellGrossProceedsUsdt = 0;
  let cumulativeSellQuote = 0;
  const sellLevelsConsumed: ConsumedLevel[] = [];

  for (const level of sortedBids) {
    if (remainingQtyToSell <= 1e-8) break;
    const qtySold = Math.min(remainingQtyToSell, level.quantity);
    const quoteReceived = qtySold * level.price;

    totalSoldQty += qtySold;
    sellGrossProceedsUsdt += quoteReceived;
    cumulativeSellQuote += quoteReceived;
    remainingQtyToSell -= qtySold;

    sellLevelsConsumed.push({
      price: level.price,
      availableQty: level.quantity,
      filledQty: qtySold,
      filledQuote: quoteReceived,
      cumulativeQuote: cumulativeSellQuote,
      utilizationPct: level.quantity > 0 ? Math.min(100, (qtySold / level.quantity) * 100) : 0,
    });
  }

  // If the sell book can't absorb the entire bought quantity, penalize remaining unfilled qty
  // by assuming forced liquidation at a steep discount beyond the worst bid level (real slippage risk)
  const unfilledQty = Math.max(0, maxBuyDepthAssetQty - totalSoldQty);
  if (unfilledQty > 1e-8) {
    const worstBid = sortedBids[sortedBids.length - 1].price;
    const panicPrice = worstBid * 0.88;
    const panicQuote = unfilledQty * panicPrice;
    sellGrossProceedsUsdt += panicQuote;
  }

  const buyFeeUsdt = buyAssetCostUsdt * (Math.max(0, buyFeePct) / 100);
  const sellFeeUsdt = sellGrossProceedsUsdt * (Math.max(0, sellFeePct) / 100);
  const totalFeesUsdt = buyFeeUsdt + sellFeeUsdt + Math.max(0, networkFeeUsdt);

  const vwapBuyPrice = totalBoughtQty > 0 ? buyAssetCostUsdt / totalBoughtQty : 0;
  const vwapSellPrice = maxBuyDepthAssetQty > 0 ? sellGrossProceedsUsdt / maxBuyDepthAssetQty : 0;

  const buySlippagePct = bestBuyPrice > 0 ? Math.max(0, ((vwapBuyPrice - bestBuyPrice) / bestBuyPrice) * 100) : 0;
  const sellSlippagePct = bestSellPrice > 0 ? Math.max(0, ((bestSellPrice - vwapSellPrice) / bestSellPrice) * 100) : 0;
  const totalSlippagePct = buySlippagePct + sellSlippagePct;

  const effectiveSpreadPct = vwapBuyPrice > 0 ? ((vwapSellPrice - vwapBuyPrice) / vwapBuyPrice) * 100 : 0;
  const grossProfitUsdt = sellGrossProceedsUsdt - buyAssetCostUsdt;
  const netProfitUsdt = sellGrossProceedsUsdt - (buyAssetCostUsdt + buyFeeUsdt + sellFeeUsdt + Math.max(0, networkFeeUsdt));
  const actualCostBasis = buyAssetCostUsdt + buyFeeUsdt;
  const roiPct = actualCostBasis > 0 ? (netProfitUsdt / actualCostBasis) * 100 : 0;

  const requestedAssetBudget = capitalUsdt / feeMultiplier;
  const buyCoverage = requestedAssetBudget > 0 ? (buyAssetCostUsdt / requestedAssetBudget) * 100 : 0;
  const sellCoverage = maxBuyDepthAssetQty > 0 ? (totalSoldQty / maxBuyDepthAssetQty) * 100 : 0;
  const depthCoveragePct = Math.min(100, Math.min(buyCoverage, sellCoverage));

  const valid = unfilledQty <= 1e-6 && buyCoverage >= 99.5;
  const reason = !valid
    ? 'O order book não possui liquidez suficiente para absorver todo o capital sem slippage severo.'
    : undefined;

  return {
    capitalUsdt,
    valid,
    reason,
    filledBaseQty: totalBoughtQty,
    buyCostUsdt: actualCostBasis,
    sellProceedsUsdt: sellGrossProceedsUsdt,
    bestBuyPrice,
    vwapBuyPrice,
    bestSellPrice,
    vwapSellPrice,
    grossSpreadPct,
    effectiveSpreadPct,
    buySlippagePct,
    sellSlippagePct,
    totalSlippagePct,
    buyFeeUsdt,
    sellFeeUsdt,
    networkFeeUsdt: Math.max(0, networkFeeUsdt),
    totalFeesUsdt,
    grossProfitUsdt,
    netProfitUsdt,
    roiPct,
    depthCoveragePct,
    buyLevelsConsumed,
    sellLevelsConsumed,
  };
}

/**
 * Computes a curve of net profit across capital sizes to visually reveal the optimal entry amount.
 */
export function buildProfitCurve(params: {
  buyAsks: OrderBookLevel[];
  sellBids: OrderBookLevel[];
  buyFeePct: number;
  sellFeePct: number;
  networkFeeUsdt: number;
  steps?: number[];
}): ProfitCurvePoint[] {
  const defaultSteps = [50, 80, 100, 150, 250, 350, 500, 650, 800, 1000, 1500, 2500];
  const steps = params.steps ?? defaultSteps;

  return steps.map((capitalUsdt) => {
    const audit = sweepOrderBook({
      capitalUsdt,
      buyAsks: params.buyAsks,
      sellBids: params.sellBids,
      buyFeePct: params.buyFeePct,
      sellFeePct: params.sellFeePct,
      networkFeeUsdt: params.networkFeeUsdt,
    });
    return {
      capitalUsdt,
      netProfitUsdt: audit.netProfitUsdt,
      roiPct: audit.roiPct,
      totalSlippagePct: audit.totalSlippagePct,
    };
  });
}

/**
 * Finds the capital entry that maximizes net profit before slippage erodes the spread.
 */
export function findOptimalCapital(curve: ProfitCurvePoint[]): ProfitCurvePoint | null {
  if (curve.length === 0) return null;
  let best = curve[0];
  for (const pt of curve) {
    if (pt.netProfitUsdt > best.netProfitUsdt) {
      best = pt;
    }
  }
  return best;
}

/**
 * Filters and sorts arbitrage opportunities according to active UI filters and enabled exchanges.
 */
export function filterAndSortOpportunities(params: {
  opportunities: ArbitrageOpportunity[];
  filters: FilterState;
  enabledExchangeIds: Set<ExchangeId>;
  feeLookup: (exchange: ExchangeId) => number;
}): ArbitrageOpportunity[] {
  const { opportunities, filters, enabledExchangeIds, feeLookup } = params;
  const query = filters.search.trim().toLowerCase();

  const filtered = opportunities.filter((opp) => {
    if (!enabledExchangeIds.has(opp.buyExchange) || !enabledExchangeIds.has(opp.sellExchange)) {
      return false;
    }
    if (query) {
      const haystack = `${opp.symbol} ${opp.baseAsset} ${opp.buyExchange} ${opp.sellExchange}`.toLowerCase();
      if (!haystack.includes(query)) return false;
    }
    if (opp.grossSpreadPct < filters.minSpreadPct) return false;
    if (filters.onlyWithLiquidity && !opp.hasLiquidity) return false;
    if (filters.onlyOpenNetworks && opp.network.status !== 'open') return false;
    if (filters.buyExchangeFilter !== 'all' && opp.buyExchange !== filters.buyExchangeFilter) return false;
    if (filters.sellExchangeFilter !== 'all' && opp.sellExchange !== filters.sellExchangeFilter) return false;
    return true;
  });

  const profitCache = new Map<string, number>();
  if (filters.sortBy === 'netProfit') {
    for (const opp of filtered) {
      const audit = sweepOrderBook({
        capitalUsdt: filters.auditCapitalUsdt,
        buyAsks: opp.buyBook,
        sellBids: opp.sellBook,
        buyFeePct: feeLookup(opp.buyExchange),
        sellFeePct: feeLookup(opp.sellExchange),
        networkFeeUsdt: opp.network.feeUsdt,
      });
      profitCache.set(opp.id, audit.netProfitUsdt);
    }
  }

  return [...filtered].sort((a, b) => {
    let valA = 0;
    let valB = 0;
    switch (filters.sortBy) {
      case 'netProfit':
        valA = profitCache.get(a.id) ?? 0;
        valB = profitCache.get(b.id) ?? 0;
        break;
      case 'grossSpreadPct':
        valA = a.grossSpreadPct;
        valB = b.grossSpreadPct;
        break;
      case 'liquidityUsdt':
        valA = a.liquidityUsdt;
        valB = b.liquidityUsdt;
        break;
      case 'volume24hUsdt':
        valA = a.volume24hUsdt;
        valB = b.volume24hUsdt;
        break;
    }
    return filters.sortDir === 'desc' ? valB - valA : valA - valB;
  });
}

export function formatMoney(
  valueUsdt: number,
  currency: QuoteCurrency,
  usdToBrl: number = DEFAULT_USD_TO_BRL,
  options?: { signed?: boolean; decimals?: number }
): string {
  const rate = currency === 'BRL' ? usdToBrl : 1;
  const converted = valueUsdt * rate;
  const abs = Math.abs(converted);
  const decimals = options?.decimals ?? (abs >= 1000 ? 0 : abs >= 10 ? 2 : 2);
  const prefix = currency === 'BRL' ? 'R$ ' : '$';
  const sign = converted < 0 ? '-' : options?.signed && converted > 0 ? '+' : '';
  const formatted = abs.toLocaleString('pt-BR', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
  return `${sign}${prefix}${formatted}`;
}

export function formatCryptoPrice(priceUsdt: number, currency: QuoteCurrency, usdToBrl: number = DEFAULT_USD_TO_BRL): string {
  const rate = currency === 'BRL' ? usdToBrl : 1;
  const val = priceUsdt * rate;
  const prefix = currency === 'BRL' ? 'R$ ' : '$';
  let decimals = 2;
  if (val < 0.01) decimals = 6;
  else if (val < 1) decimals = 4;
  else if (val < 100) decimals = 3;
  else decimals = 2;
  return `${prefix}${val.toLocaleString('pt-BR', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  })}`;
}

export function formatPercent(value: number, options?: { signed?: boolean; decimals?: number }): string {
  const decimals = options?.decimals ?? 2;
  const sign = value < 0 ? '-' : options?.signed && value > 0 ? '+' : '';
  return `${sign}${Math.abs(value).toLocaleString('pt-BR', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  })}%`;
}

/**
 * Safely escapes CSV cells to prevent spreadsheet formula injection.
 */
export function escapeCsvCell(raw: string | number): string {
  const str = String(raw);
  const neutralized = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${neutralized.replace(/"/g, '""')}"`;
}
