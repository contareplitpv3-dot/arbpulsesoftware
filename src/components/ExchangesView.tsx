import { useState } from 'react';
import { RefreshCw, ShieldCheck } from 'lucide-react';
import type { ExchangeId, ExchangeInfo, QuoteCurrency } from '../types/arbitrage';
import { formatMoney, formatPercent } from '../utils/arbitrageEngine';

interface ExchangesViewProps {
  exchanges: ExchangeInfo[];
  currency: QuoteCurrency;
  usdToBrl: number;
  onToggleScan: (id: ExchangeId) => void;
  onToggleAttackPool: (id: ExchangeId) => void;
  onUpdateBalance: (id: ExchangeId, balanceUsdt: number) => void;
  onPingExchange: (id: ExchangeId) => Promise<void>;
}

export function ExchangesView({
  exchanges,
  currency,
  usdToBrl,
  onToggleScan,
  onToggleAttackPool,
  onUpdateBalance,
  onPingExchange,
}: ExchangesViewProps) {
  const [pingingId, setPingingId] = useState<ExchangeId | null>(null);

  const liveCount = exchanges.filter((e) => e.feedSource === 'live_api').length;
  const enabledCount = exchanges.filter((e) => e.enabledForScan).length;

  const handlePing = async (id: ExchangeId) => {
    setPingingId(id);
    try {
      await onPingExchange(id);
    } finally {
      setPingingId(null);
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col items-center text-center gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-[#F5F5FA]">Corretoras conectadas</h1>
          <p className="text-sm text-[#A1A1B5] mt-1 tabular-nums">
            {exchanges.length} corretoras integradas · {enabledCount} ativas no scanner · {liveCount} com API pública direta no momento
          </p>
        </div>

        <div className="cyber-panel inline-flex items-center justify-center gap-2.5 rounded-xl px-4 py-2.5 text-xs text-[#A1A1B5] max-w-xl text-center">
          <ShieldCheck className="w-4 h-4 text-[#FF7E1D] shrink-0" />
          <span>
            Chaves privadas de execução real ficam apenas em variáveis de ambiente do servidor (<code className="text-[#F5F5FA] font-medium">.env</code>), nunca no navegador.
          </span>
        </div>
      </div>

      <section className="cyber-panel rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-center border-collapse">
            <thead>
              <tr className="border-b border-[#1E1E2E] text-[11px] font-medium text-[#6E6E85] bg-[#08080E]/85">
                <th className="py-3 pl-4 pr-3 whitespace-nowrap text-center">Corretora</th>
                <th className="py-3 px-3 whitespace-nowrap text-center">Feed</th>
                <th className="py-3 px-3 whitespace-nowrap text-center">Latência</th>
                <th className="py-3 px-3 whitespace-nowrap text-center">Taxa Taker</th>
                <th className="py-3 px-3 whitespace-nowrap text-center">Saldo simulado ({currency})</th>
                <th className="py-3 px-3 whitespace-nowrap text-center">Scanner</th>
                <th className="py-3 px-3 whitespace-nowrap text-center">Ataque</th>
                <th className="py-3 pl-3 pr-4 whitespace-nowrap text-center">Teste</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#171724] text-sm">
              {exchanges.map((ex) => {
                const displayBal =
                  currency === 'BRL' ? Math.round(ex.balanceUsdt * usdToBrl) : Math.round(ex.balanceUsdt);
                const isPinging = pingingId === ex.id;
                return (
                  <tr key={ex.id} className="hover:bg-[#FF6B00]/[0.04] transition-colors">
                    <td className="py-3 pl-4 pr-3 whitespace-nowrap">
                      <div className="font-semibold text-[#F5F5FA]">{ex.name}</div>
                      <div className="text-[11px] text-[#6E6E85]">
                        {ex.region}
                        <span aria-hidden="true"> · </span>
                        {ex.privateKeyConfigured ? 'Chave .env ativa' : 'Leitura pública'}
                      </div>
                    </td>

                    <td className="py-3 px-3 whitespace-nowrap text-xs">
                      <span
                        className={
                          ex.feedSource === 'live_api' ? 'neon-text-green font-semibold' : 'text-[#A1A1B5]'
                        }
                      >
                        {ex.feedSource === 'live_api' ? 'API ao vivo' : 'Híbrido'}
                      </span>
                    </td>

                    <td className="py-3 px-3 whitespace-nowrap text-center tabular-nums text-xs font-medium text-[#D8D8E6]">
                      {ex.latencyMs}ms
                    </td>

                    <td className="py-3 px-3 whitespace-nowrap text-center tabular-nums text-xs font-medium text-[#D8D8E6]">
                      {formatPercent(ex.takerFeePct, { decimals: 2 })}
                    </td>

                    <td className="py-3 px-3 whitespace-nowrap text-center">
                      <input
                        type="number"
                        aria-label={`Saldo na ${ex.name}`}
                        min={0}
                        max={1000000}
                        step={50}
                        value={displayBal}
                        onChange={(e) => {
                          const v = Number(e.target.value);
                          if (Number.isFinite(v) && v >= 0) {
                            const inUsdt = currency === 'BRL' ? v / usdToBrl : v;
                            onUpdateBalance(ex.id, Math.round(inUsdt));
                          }
                        }}
                        className="cyber-input w-24 rounded-lg px-2 py-1 text-xs font-semibold tabular-nums text-center"
                      />
                    </td>

                    <td className="py-3 px-3 whitespace-nowrap text-center">
                      <input
                        type="checkbox"
                        aria-label={`Ativar ${ex.name} no scanner`}
                        checked={ex.enabledForScan}
                        onChange={() => onToggleScan(ex.id)}
                        className="accent-[#FF6B00] w-4 h-4 cursor-pointer"
                      />
                    </td>

                    <td className="py-3 px-3 whitespace-nowrap text-center">
                      <input
                        type="checkbox"
                        aria-label={`Usar ${ex.name} como corretora de ataque`}
                        checked={ex.isAttackPool}
                        onChange={() => onToggleAttackPool(ex.id)}
                        className="accent-[#FF6B00] w-4 h-4 cursor-pointer"
                      />
                    </td>

                    <td className="py-3 pl-3 pr-4 whitespace-nowrap text-center">
                      <button
                        type="button"
                        disabled={isPinging}
                        onClick={() => void handlePing(ex.id)}
                        aria-label={`Testar latência da ${ex.name}`}
                        className="inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold rounded-lg bg-[#1A1A28] border border-[#2C2C42] hover:border-[#FF6B00]/55 text-[#F5F5FA] transition-colors cursor-pointer disabled:opacity-50"
                      >
                        <RefreshCw className={`w-3.5 h-3.5 ${isPinging ? 'animate-spin' : ''}`} />
                        <span>Ping</span>
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <div className="px-4 py-3 border-t border-[#1E1E2E] text-xs text-[#6E6E85] flex flex-col items-center justify-center text-center gap-1">
          <span>
            Saldo total alocado:{' '}
            <strong className="text-[#F5F5FA] font-bold tabular-nums">
              {formatMoney(
                exchanges.reduce((acc, e) => acc + e.balanceUsdt, 0),
                currency,
                usdToBrl
              )}
            </strong>
          </span>
          <span>Feeds públicos consultados em Binance, Bybit, OKX, KuCoin, Gate.io e Mercado Bitcoin.</span>
        </div>
      </section>
    </div>
  );
}
