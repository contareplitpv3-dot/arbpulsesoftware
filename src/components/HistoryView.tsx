import { useMemo, useState } from 'react';
import { ArrowRight, Download, Trash2 } from 'lucide-react';
import type { ExecutedTrade, QuoteCurrency } from '../types/arbitrage';
import { escapeCsvCell, formatMoney, formatPercent } from '../utils/arbitrageEngine';
import { AssetLogo } from './AssetLogo';

interface HistoryViewProps {
  trades: ExecutedTrade[];
  currency: QuoteCurrency;
  usdToBrl: number;
  onClearHistory: () => void;
}

export function HistoryView({ trades, currency, usdToBrl, onClearHistory }: HistoryViewProps) {
  const [originFilter, setOriginFilter] = useState<'all' | 'manual' | 'auto_trade'>('all');

  const filtered = useMemo(() => {
    if (originFilter === 'all') return trades;
    return trades.filter((t) => t.origin === originFilter);
  }, [trades, originFilter]);

  const totals = useMemo(() => {
    const net = filtered.reduce((acc, t) => acc + t.netProfitUsdt, 0);
    const volume = filtered.reduce((acc, t) => acc + t.capitalUsdt, 0);
    const fees = filtered.reduce((acc, t) => acc + t.totalFeesUsdt, 0);
    const wins = filtered.filter((t) => t.netProfitUsdt > 0).length;
    return { net, volume, fees, winRate: filtered.length > 0 ? (wins / filtered.length) * 100 : 0 };
  }, [filtered]);

  const handleExportCsv = () => {
    const header = [
      'Data',
      'Par',
      'Compra',
      'Venda',
      'Capital_USDT',
      'Spread_Bruto_Pct',
      'Spread_Efetivo_Pct',
      'Slippage_Pct',
      'Taxas_USDT',
      'Lucro_Liquido_USDT',
      'Origem',
    ];
    const lines = [
      header.map(escapeCsvCell).join(','),
      ...filtered.map((t) =>
        [
          new Date(t.timestamp).toISOString(),
          t.symbol,
          t.buyExchange,
          t.sellExchange,
          t.capitalUsdt.toFixed(2),
          t.grossSpreadPct.toFixed(2),
          t.effectiveSpreadPct.toFixed(2),
          t.totalSlippagePct.toFixed(2),
          t.totalFeesUsdt.toFixed(2),
          t.netProfitUsdt.toFixed(2),
          t.origin === 'auto_trade' ? 'Auto Trade' : 'Manual',
        ]
          .map(escapeCsvCell)
          .join(',')
      ),
    ];

    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `arbpulse-historico-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col items-center text-center gap-3.5">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-[#F5F5FA]">Histórico de operações</h1>
          <p className="text-sm text-[#A1A1B5] mt-1">
            Registro completo das execuções manuais e automáticas com auditoria de book.
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-2">
          <div className="flex items-center bg-[#08080E] border border-[#222233] rounded-xl p-1">
            {(
              [
                { id: 'all', label: 'Todas' },
                { id: 'manual', label: 'Manual' },
                { id: 'auto_trade', label: 'Auto Trade' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setOriginFilter(tab.id)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-all cursor-pointer whitespace-nowrap ${
                  originFilter === tab.id
                    ? 'cyber-btn-neon'
                    : 'text-[#A1A1B5] hover:text-[#F5F5FA]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            disabled={filtered.length === 0}
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-xl bg-[#1A1A28] border border-[#2C2C42] hover:border-[#FF6B00]/55 text-[#F5F5FA] transition-colors cursor-pointer disabled:opacity-40 whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Exportar CSV</span>
          </button>

          {trades.length > 0 && (
            <button
              type="button"
              onClick={onClearHistory}
              aria-label="Limpar histórico"
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-xl bg-[#1D0D13] border border-[#FF4D6A]/35 hover:border-[#FF4D6A] text-[#FF9BAE] transition-colors cursor-pointer whitespace-nowrap"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Limpar</span>
            </button>
          )}
        </div>
      </div>

      {/* Centered Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="cyber-panel cyber-panel-hover rounded-2xl p-4 flex flex-col items-center justify-center text-center">
          <div className="text-xs text-[#A1A1B5]">Lucro líquido total</div>
          <div
            className={`tabular-nums text-xl font-bold mt-1 ${
              totals.net >= 0 ? 'neon-text-green' : 'neon-text-red'
            }`}
          >
            {formatMoney(totals.net, currency, usdToBrl, { signed: true })}
          </div>
        </div>
        <div className="cyber-panel cyber-panel-hover rounded-2xl p-4 flex flex-col items-center justify-center text-center">
          <div className="text-xs text-[#A1A1B5]">Volume operado</div>
          <div className="tabular-nums text-xl font-bold text-[#F5F5FA] mt-1">
            {formatMoney(totals.volume, currency, usdToBrl, { decimals: 0 })}
          </div>
        </div>
        <div className="cyber-panel cyber-panel-hover rounded-2xl p-4 flex flex-col items-center justify-center text-center">
          <div className="text-xs text-[#A1A1B5]">Taxa de acerto</div>
          <div className="tabular-nums text-xl font-bold text-[#F5F5FA] mt-1">
            {formatPercent(totals.winRate, { decimals: 1 })}
          </div>
        </div>
        <div className="cyber-panel cyber-panel-hover rounded-2xl p-4 flex flex-col items-center justify-center text-center">
          <div className="text-xs text-[#A1A1B5]">Taxas pagas</div>
          <div className="tabular-nums text-xl font-bold text-[#F5F5FA] mt-1">
            {formatMoney(totals.fees, currency, usdToBrl)}
          </div>
        </div>
      </div>

      {/* Centered Ledger Table */}
      <section className="cyber-panel rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-center border-collapse">
            <thead>
              <tr className="border-b border-[#1E1E2E] text-[11px] font-medium text-[#6E6E85] bg-[#08080E]/85">
                <th className="py-3 pl-4 pr-3 whitespace-nowrap text-center">Horário</th>
                <th className="py-3 px-3 whitespace-nowrap text-center">Par</th>
                <th className="py-3 px-3 whitespace-nowrap text-center">Rota</th>
                <th className="py-3 px-3 whitespace-nowrap text-center">Capital</th>
                <th className="py-3 px-3 whitespace-nowrap text-center hidden sm:table-cell">Slippage</th>
                <th className="py-3 px-3 whitespace-nowrap text-center hidden md:table-cell">Taxas</th>
                <th className="py-3 px-3 whitespace-nowrap text-center">Lucro líquido</th>
                <th className="py-3 pl-3 pr-4 whitespace-nowrap text-center">Origem</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#171724] text-sm">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 px-4 text-center text-sm text-[#6E6E85]">
                    Nenhuma operação registrada ainda. Audite um par no Scanner e clique em &ldquo;Executar com Book Auditado&rdquo;.
                  </td>
                </tr>
              ) : (
                filtered.map((t) => (
                  <tr key={t.id} className="hover:bg-[#FF6B00]/[0.04] transition-colors">
                    <td className="py-3 pl-4 pr-3 whitespace-nowrap text-center tabular-nums text-xs text-[#A1A1B5]">
                      {new Date(t.timestamp).toLocaleTimeString('pt-BR', {
                        hour: '2-digit',
                        minute: '2-digit',
                        second: '2-digit',
                      })}
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap text-center font-semibold text-[#F5F5FA]">
                      <div className="inline-flex items-center justify-center gap-2">
                        <AssetLogo symbol={t.symbol} size="xs" />
                        <span>{t.symbol}</span>
                      </div>
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap text-center text-xs text-[#D8D8E6]">
                      <span className="inline-flex items-center justify-center gap-1.5">
                        <span>{t.buyExchange.toUpperCase()}</span>
                        <ArrowRight className="w-3 h-3 text-[#FF7E1D]" />
                        <span>{t.sellExchange.toUpperCase()}</span>
                      </span>
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap text-center tabular-nums text-xs font-medium text-[#D8D8E6]">
                      {formatMoney(t.capitalUsdt, currency, usdToBrl, { decimals: 0 })}
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap text-center tabular-nums text-xs text-[#A1A1B5] hidden sm:table-cell">
                      {formatPercent(t.totalSlippagePct)}
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap text-center tabular-nums text-xs text-[#A1A1B5] hidden md:table-cell">
                      {formatMoney(t.totalFeesUsdt, currency, usdToBrl)}
                    </td>
                    <td
                      className={`py-3 px-3 whitespace-nowrap text-center tabular-nums text-xs font-bold ${
                        t.netProfitUsdt >= 0 ? 'neon-text-green' : 'neon-text-red'
                      }`}
                    >
                      {formatMoney(t.netProfitUsdt, currency, usdToBrl, { signed: true })}
                    </td>
                    <td className="py-3 pl-3 pr-4 whitespace-nowrap text-center text-xs text-[#A1A1B5]">
                      {t.origin === 'auto_trade' ? 'Auto Trade' : 'Manual'}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
