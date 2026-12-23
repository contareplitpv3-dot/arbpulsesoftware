import { useMemo } from 'react';
import { ArrowRight, ArrowUpDown, BookOpen, LayoutGrid, List, Search } from 'lucide-react';
import type {
  ArbitrageOpportunity,
  ExchangeId,
  ExchangeInfo,
  FilterState,
  QuoteCurrency,
} from '../types/arbitrage';
import {
  formatCryptoPrice,
  formatMoney,
  formatPercent,
  sweepOrderBook,
} from '../utils/arbitrageEngine';
import { AssetLogo } from './AssetLogo';

interface OpportunityTableProps {
  opportunities: ArbitrageOpportunity[];
  exchanges: ExchangeInfo[];
  exchangesMap: Map<ExchangeId, ExchangeInfo>;
  filters: FilterState;
  onChangeFilters: (next: Partial<FilterState>) => void;
  viewMode: 'list' | 'catalog';
  onChangeViewMode: (mode: 'list' | 'catalog') => void;
  currency: QuoteCurrency;
  usdToBrl: number;
  onAudit: (opp: ArbitrageOpportunity) => void;
}

export function OpportunityTable({
  opportunities,
  exchanges,
  exchangesMap,
  filters,
  onChangeFilters,
  viewMode,
  onChangeViewMode,
  currency,
  usdToBrl,
  onAudit,
}: OpportunityTableProps) {
  const rows = useMemo(() => {
    return opportunities.map((opp) => {
      const buyEx = exchangesMap.get(opp.buyExchange);
      const sellEx = exchangesMap.get(opp.sellExchange);
      const audit = sweepOrderBook({
        capitalUsdt: filters.auditCapitalUsdt,
        buyAsks: opp.buyBook,
        sellBids: opp.sellBook,
        buyFeePct: buyEx?.takerFeePct ?? 0.1,
        sellFeePct: sellEx?.takerFeePct ?? 0.1,
        networkFeeUsdt: opp.network.feeUsdt,
      });
      return { opp, buyEx, sellEx, audit };
    });
  }, [opportunities, exchangesMap, filters.auditCapitalUsdt]);

  const toggleSort = (col: FilterState['sortBy']) => {
    if (filters.sortBy === col) {
      onChangeFilters({ sortDir: filters.sortDir === 'desc' ? 'asc' : 'desc' });
    } else {
      onChangeFilters({ sortBy: col, sortDir: 'desc' });
    }
  };

  const capitalDisplay =
    currency === 'BRL'
      ? Math.round(filters.auditCapitalUsdt * usdToBrl)
      : filters.auditCapitalUsdt;

  const resetFilters = () =>
    onChangeFilters({
      search: '',
      minSpreadPct: 0,
      onlyWithLiquidity: false,
      onlyOpenNetworks: false,
      buyExchangeFilter: 'all',
      sellExchangeFilter: 'all',
    });

  return (
    <section
      aria-label="Oportunidades de arbitragem"
      className="cyber-panel rounded-2xl overflow-hidden flex flex-col"
    >
      {/* Centered Toolbar */}
      <div className="p-4 border-b border-[#1E1E2E] flex flex-col items-center justify-center gap-3">
        <div className="flex flex-wrap items-center justify-center gap-2.5 w-full">
          <div className="relative flex-1 min-w-[200px] max-w-[300px]">
            <Search className="w-4 h-4 text-[#6E6E85] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              aria-label="Buscar par ou corretora"
              placeholder="Buscar par ou corretora..."
              value={filters.search}
              onChange={(e) => onChangeFilters({ search: e.target.value })}
              className="cyber-input w-full rounded-xl py-2 pl-9 pr-3 text-xs placeholder-[#6E6E85]"
            />
          </div>

          <select
            aria-label="Filtrar corretora de compra"
            value={filters.buyExchangeFilter}
            onChange={(e) =>
              onChangeFilters({ buyExchangeFilter: e.target.value as ExchangeId | 'all' })
            }
            className="cyber-input rounded-xl py-2 px-3 text-xs cursor-pointer"
          >
            <option value="all">Compra: Todas</option>
            {exchanges.map((ex) => (
              <option key={ex.id} value={ex.id}>
                Compra: {ex.name}
              </option>
            ))}
          </select>

          <label className="flex items-center gap-2 text-xs text-[#A1A1B5] bg-[#08080E] border border-[#222233] rounded-xl px-3 py-1.5">
            <span>Spread mín.</span>
            <input
              type="number"
              aria-label="Spread mínimo percentual"
              min={0}
              max={20}
              step={0.1}
              value={filters.minSpreadPct}
              onChange={(e) => {
                const v = Number(e.target.value);
                if (Number.isFinite(v) && v >= 0) onChangeFilters({ minSpreadPct: v });
              }}
              className="w-12 bg-transparent text-[#F5F5FA] font-semibold tabular-nums text-center outline-none"
            />
            <span>%</span>
          </label>

          <label className="flex items-center gap-2 text-xs text-[#A1A1B5] bg-[#08080E] border border-[#222233] rounded-xl px-3 py-1.5">
            <span>Capital</span>
            <span className="text-[#6E6E85]">{currency === 'BRL' ? 'R$' : '$'}</span>
            <input
              type="number"
              aria-label="Capital base para cálculo de lucro líquido"
              min={10}
              max={50000}
              step={50}
              value={capitalDisplay}
              onChange={(e) => {
                const v = Number(e.target.value);
                if (Number.isFinite(v) && v >= 10) {
                  onChangeFilters({
                    auditCapitalUsdt: currency === 'BRL' ? Math.round(v / usdToBrl) : Math.round(v),
                  });
                }
              }}
              className="w-16 bg-transparent text-[#F5F5FA] font-semibold tabular-nums text-center outline-none"
            />
          </label>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-2">
          <button
            type="button"
            onClick={() => onChangeFilters({ onlyWithLiquidity: !filters.onlyWithLiquidity })}
            className={`px-3 py-2 text-xs font-semibold rounded-xl border transition-all cursor-pointer whitespace-nowrap shrink-0 ${
              filters.onlyWithLiquidity
                ? 'bg-[#FF6B00]/16 neon-ring-orange text-[#FF943D]'
                : 'bg-[#08080E] border-[#222233] text-[#A1A1B5] hover:text-[#F5F5FA] hover:border-[#32324A]'
            }`}
          >
            Com liquidez
          </button>

          <button
            type="button"
            onClick={() => onChangeFilters({ onlyOpenNetworks: !filters.onlyOpenNetworks })}
            className={`px-3 py-2 text-xs font-semibold rounded-xl border transition-all cursor-pointer whitespace-nowrap shrink-0 ${
              filters.onlyOpenNetworks
                ? 'bg-[#FF6B00]/16 neon-ring-orange text-[#FF943D]'
                : 'bg-[#08080E] border-[#222233] text-[#A1A1B5] hover:text-[#F5F5FA] hover:border-[#32324A]'
            }`}
          >
            Rede aberta
          </button>

          {/* List vs Catalog view switch */}
          <div
            role="group"
            aria-label="Modo de visualização"
            className="flex items-center bg-[#08080E] border border-[#222233] rounded-xl p-1"
          >
            <button
              type="button"
              onClick={() => onChangeViewMode('list')}
              aria-pressed={viewMode === 'list'}
              aria-label="Visualizar em lista"
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold rounded-lg transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                viewMode === 'list'
                  ? 'cyber-btn-neon'
                  : 'text-[#A1A1B5] hover:text-[#F5F5FA]'
              }`}
            >
              <List className="w-3.5 h-3.5" />
              <span>Lista</span>
            </button>
            <button
              type="button"
              onClick={() => onChangeViewMode('catalog')}
              aria-pressed={viewMode === 'catalog'}
              aria-label="Visualizar em catálogo"
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold rounded-lg transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                viewMode === 'catalog'
                  ? 'cyber-btn-neon'
                  : 'text-[#A1A1B5] hover:text-[#F5F5FA]'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              <span>Catálogo</span>
            </button>
          </div>
        </div>
      </div>

      {/* Empty State */}
      {rows.length === 0 ? (
        <div className="py-12 px-4 text-center">
          <p className="text-sm text-[#A1A1B5]">
            Nenhuma oportunidade encontrada com os filtros atuais.
          </p>
          <button
            type="button"
            onClick={resetFilters}
            className="mt-3 px-4 py-2 text-xs font-semibold rounded-xl bg-[#1A1A28] hover:bg-[#242438] text-[#F5F5FA] border border-[#2D2D44] transition-colors cursor-pointer"
          >
            Limpar filtros
          </button>
        </div>
      ) : viewMode === 'catalog' ? (
        /* Catalog Card Grid View */
        <div
          data-testid="opportunities-catalog"
          className="p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4"
        >
          {rows.map(({ opp, buyEx, sellEx, audit }) => {
            const netPositive = audit.netProfitUsdt > 0;
            const highSpread = opp.grossSpreadPct >= 5;
            const cardTickClass =
              opp.priceDelta === 'up'
                ? 'animate-tick-up'
                : opp.priceDelta === 'down'
                  ? 'animate-tick-down'
                  : '';

            return (
              <article
                key={opp.id}
                onClick={() => onAudit(opp)}
                className={`rounded-2xl p-4 flex flex-col items-center text-center gap-3.5 cursor-pointer group border transition-all bg-[#0A0A11] hover:border-[#FF7300]/55 ${
                  highSpread ? 'border-[#FF7300]/35' : 'border-[#1E1E2E]'
                } ${cardTickClass}`}
              >
                {/* Centered Header: Logo + Pair + Spread */}
                <div className="flex flex-col items-center gap-1.5 w-full">
                  <AssetLogo symbol={opp.baseAsset} size="lg" />
                  <h3 className="text-base font-bold text-[#F5F5FA] tracking-tight truncate max-w-full">
                    {opp.symbol}
                  </h3>
                  <div className="text-[11px] text-[#6E6E85] tabular-nums truncate max-w-full">
                    Vol {formatMoney(opp.volume24hUsdt / 1_000_000, currency, usdToBrl, { decimals: 1 })}M
                    <span aria-hidden="true"> · </span>
                    {opp.feedSource === 'live_api' ? (
                      <span className="text-[#10F598] font-medium">API</span>
                    ) : (
                      <span>Híbrido</span>
                    )}
                  </div>
                  <div className="mt-0.5">
                    <div
                      className={`tabular-nums text-xl font-bold leading-tight ${
                        highSpread
                          ? 'neon-text-orange'
                          : opp.grossSpreadPct >= 2
                            ? 'text-[#F5F5FA]'
                            : 'text-[#A1A1B5]'
                      }`}
                    >
                      {formatPercent(opp.grossSpreadPct)}
                    </div>
                    <div className="text-[11px] text-[#6E6E85]">spread</div>
                  </div>
                </div>

                {/* Centered Route: Buy -> Sell */}
                <div className="w-full grid grid-cols-[1fr_auto_1fr] items-center gap-2 bg-[#07070C] border border-[#1A1A28] rounded-xl px-3 py-2.5">
                  <div className="min-w-0 text-center">
                    <div className="text-[11px] text-[#6E6E85]">Compra</div>
                    <div className="text-xs font-semibold text-[#E4E4EE] truncate">
                      {buyEx?.name ?? opp.buyExchange}
                    </div>
                    <div className="tabular-nums text-xs text-[#A1A1B5]">
                      {formatCryptoPrice(opp.buyPrice, currency, usdToBrl)}
                    </div>
                  </div>

                  <ArrowRight className="w-4 h-4 text-[#FF7E1D] shrink-0" />

                  <div className="min-w-0 text-center">
                    <div className="text-[11px] text-[#6E6E85]">Venda</div>
                    <div className="text-xs font-semibold text-[#E4E4EE] truncate">
                      {sellEx?.name ?? opp.sellExchange}
                    </div>
                    <div className="tabular-nums text-xs text-[#A1A1B5]">
                      {formatCryptoPrice(opp.sellPrice, currency, usdToBrl)}
                    </div>
                  </div>
                </div>

                {/* Centered Network / Liquidity / Slippage */}
                <div className="w-full grid grid-cols-3 gap-2 text-[11px] pt-0.5 text-center">
                  <div>
                    <div className="text-[#6E6E85]">Rede {opp.network.network}</div>
                    <div
                      className={`font-medium truncate ${
                        opp.network.status === 'open' ? 'text-[#10F598]' : 'text-[#F59E0B]'
                      }`}
                    >
                      {opp.network.status === 'open' ? `${opp.network.estimatedMinutes} min` : 'Lenta'}
                    </div>
                  </div>
                  <div>
                    <div className="text-[#6E6E85]">Liquidez</div>
                    <div className="tabular-nums font-semibold text-[#D8D8E6]">
                      {formatMoney(opp.liquidityUsdt, currency, usdToBrl, { decimals: 0 })}
                    </div>
                  </div>
                  <div>
                    <div className="text-[#6E6E85]">Slippage</div>
                    <div className="tabular-nums font-semibold text-[#D8D8E6]">
                      {formatPercent(audit.totalSlippagePct)}
                    </div>
                  </div>
                </div>

                {/* Centered Footer: Real net profit + Auditar */}
                <div className="mt-auto pt-3 border-t border-[#181826] w-full flex flex-col items-center gap-2.5">
                  <div>
                    <div className="text-[11px] text-[#6E6E85]">
                      Lucro ({formatMoney(filters.auditCapitalUsdt, currency, usdToBrl, { decimals: 0 })})
                    </div>
                    <div
                      className={`tabular-nums text-base font-bold ${
                        netPositive ? 'neon-text-green' : 'neon-text-red'
                      }`}
                    >
                      {formatMoney(audit.netProfitUsdt, currency, usdToBrl, { signed: true })}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onAudit(opp);
                    }}
                    aria-label={`Auditar order book de ${opp.symbol}`}
                    className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-xl bg-[#1A1A28] border border-[#2C2C42] group-hover:bg-[#FF6B00] group-hover:border-[#FF7E1D] group-hover:text-[#08080C] text-[#F5F5FA] transition-all cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <BookOpen className="w-3.5 h-3.5" />
                    <span>Auditar</span>
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        /* Centered List Table View */
        <div className="overflow-x-auto">
          <table className="w-full text-center border-collapse">
            <thead>
              <tr className="border-b border-[#1E1E2E] text-[11px] font-medium text-[#6E6E85] bg-[#08080E]/85">
                <th className="py-3 pl-4 pr-3 whitespace-nowrap text-center">Par</th>
                <th className="py-3 px-3 whitespace-nowrap text-center">Compra</th>
                <th className="py-3 px-3 whitespace-nowrap text-center">Venda</th>
                <th className="py-3 px-3 whitespace-nowrap text-center">
                  <button
                    type="button"
                    onClick={() => toggleSort('grossSpreadPct')}
                    className="inline-flex items-center justify-center gap-1 hover:text-[#F5F5FA] cursor-pointer"
                  >
                    <span>Spread</span>
                    <ArrowUpDown className="w-3 h-3" />
                  </button>
                </th>
                <th className="py-3 px-3 whitespace-nowrap text-center hidden md:table-cell">Rede</th>
                <th className="py-3 px-3 whitespace-nowrap text-center hidden sm:table-cell">
                  <button
                    type="button"
                    onClick={() => toggleSort('liquidityUsdt')}
                    className="inline-flex items-center justify-center gap-1 hover:text-[#F5F5FA] cursor-pointer"
                  >
                    <span>Liquidez</span>
                    <ArrowUpDown className="w-3 h-3" />
                  </button>
                </th>
                <th className="py-3 px-3 whitespace-nowrap text-center">
                  <button
                    type="button"
                    onClick={() => toggleSort('netProfit')}
                    className="inline-flex items-center justify-center gap-1 hover:text-[#F5F5FA] cursor-pointer"
                  >
                    <span>Lucro real ({formatMoney(filters.auditCapitalUsdt, currency, usdToBrl, { decimals: 0 })})</span>
                    <ArrowUpDown className="w-3 h-3" />
                  </button>
                </th>
                <th className="py-3 pl-3 pr-4 whitespace-nowrap text-center">Ação</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#171724] text-sm">
              {rows.map(({ opp, buyEx, sellEx, audit }) => {
                const netPositive = audit.netProfitUsdt > 0;
                const rowTickClass =
                  opp.priceDelta === 'up'
                    ? 'animate-tick-up'
                    : opp.priceDelta === 'down'
                      ? 'animate-tick-down'
                      : '';
                return (
                  <tr
                    key={opp.id}
                    onClick={() => onAudit(opp)}
                    className={`hover:bg-[#FF6B00]/[0.05] transition-colors cursor-pointer group ${rowTickClass}`}
                  >
                    <td className="py-3 pl-4 pr-3 whitespace-nowrap text-center">
                      <div className="inline-flex items-center justify-center gap-2.5 text-left">
                        <AssetLogo symbol={opp.baseAsset} size="sm" />
                        <div>
                          <div className="font-semibold text-[#F5F5FA] tracking-tight">{opp.symbol}</div>
                          <div className="text-[11px] text-[#6E6E85] tabular-nums">
                            Vol {formatMoney(opp.volume24hUsdt / 1_000_000, currency, usdToBrl, { decimals: 1 })}M
                            <span aria-hidden="true"> · </span>
                            {opp.feedSource === 'live_api' ? (
                              <span className="text-[#10F598]">API</span>
                            ) : (
                              <span>Híbrido</span>
                            )}
                          </div>
                        </div>
                      </div>
                    </td>

                    <td className="py-3 px-3 whitespace-nowrap text-center">
                      <div className="text-xs font-medium text-[#D8D8E6]">{buyEx?.name ?? opp.buyExchange}</div>
                      <div className="tabular-nums text-xs text-[#A1A1B5]">
                        {formatCryptoPrice(opp.buyPrice, currency, usdToBrl)}
                      </div>
                    </td>

                    <td className="py-3 px-3 whitespace-nowrap text-center">
                      <div className="inline-flex items-center justify-center gap-1.5 text-xs font-medium text-[#D8D8E6]">
                        <ArrowRight className="w-3 h-3 text-[#6E6E85] group-hover:text-[#FF7E1D] transition-colors shrink-0" />
                        <span>{sellEx?.name ?? opp.sellExchange}</span>
                      </div>
                      <div className="tabular-nums text-xs text-[#A1A1B5]">
                        {formatCryptoPrice(opp.sellPrice, currency, usdToBrl)}
                      </div>
                    </td>

                    <td className="py-3 px-3 whitespace-nowrap text-center tabular-nums">
                      <span
                        className={`font-bold ${
                          opp.grossSpreadPct >= 5
                            ? 'neon-text-orange'
                            : opp.grossSpreadPct >= 2
                              ? 'text-[#F5F5FA]'
                              : 'text-[#A1A1B5]'
                        }`}
                      >
                        {formatPercent(opp.grossSpreadPct)}
                      </span>
                    </td>

                    <td className="py-3 px-3 whitespace-nowrap text-center hidden md:table-cell">
                      <div className="text-xs text-[#D8D8E6]">{opp.network.network}</div>
                      <div
                        className={`text-[11px] font-medium ${
                          opp.network.status === 'open' ? 'text-[#10F598]' : 'text-[#F59E0B]'
                        }`}
                      >
                        {opp.network.status === 'open'
                          ? `Aberta · ${opp.network.estimatedMinutes}m`
                          : 'Congestionada'}
                      </div>
                    </td>

                    <td className="py-3 px-3 whitespace-nowrap text-center tabular-nums hidden sm:table-cell">
                      <span className="text-xs font-medium text-[#D8D8E6]">
                        {formatMoney(opp.liquidityUsdt, currency, usdToBrl, { decimals: 0 })}
                      </span>
                    </td>

                    <td className="py-3 px-3 whitespace-nowrap text-center tabular-nums">
                      <div
                        className={`text-xs font-bold ${
                          netPositive ? 'neon-text-green' : 'neon-text-red'
                        }`}
                      >
                        {formatMoney(audit.netProfitUsdt, currency, usdToBrl, { signed: true })}
                      </div>
                      <div className="text-[11px] text-[#6E6E85]">
                        Slip {formatPercent(audit.totalSlippagePct)}
                      </div>
                    </td>

                    <td className="py-3 pl-3 pr-4 whitespace-nowrap text-center">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onAudit(opp);
                        }}
                        aria-label={`Auditar order book de ${opp.symbol}`}
                        className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-[#1A1A28] border border-[#2C2C42] hover:bg-[#FF6B00] hover:border-[#FF7E1D] hover:shadow-[0_0_16px_-2px_rgba(255,107,0,0.65)] text-[#F5F5FA] hover:text-[#08080C] transition-all cursor-pointer whitespace-nowrap shrink-0"
                      >
                        <BookOpen className="w-3.5 h-3.5" />
                        <span>Auditar</span>
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
