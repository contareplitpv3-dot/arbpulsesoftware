import { ArrowRight, Play, Square, Volume2, VolumeX } from 'lucide-react';
import type {
  AutoTradeConfig,
  ExchangeId,
  ExchangeInfo,
  ExecutedTrade,
  QuoteCurrency,
} from '../types/arbitrage';
import { formatMoney, formatPercent } from '../utils/arbitrageEngine';
import { AssetLogo } from './AssetLogo';

interface AutoTradeViewProps {
  config: AutoTradeConfig;
  onChangeConfig: (next: Partial<AutoTradeConfig>) => void;
  exchanges: ExchangeInfo[];
  onToggleAttackPool: (id: ExchangeId) => void;
  trades: ExecutedTrade[];
  currency: QuoteCurrency;
  usdToBrl: number;
  lastBotStatus: string;
}

export function AutoTradeView({
  config,
  onChangeConfig,
  exchanges,
  onToggleAttackPool,
  trades,
  currency,
  usdToBrl,
  lastBotStatus,
}: AutoTradeViewProps) {
  const autoTrades = trades.filter((t) => t.origin === 'auto_trade');
  const autoProfit = autoTrades.reduce((acc, t) => acc + t.netProfitUsdt, 0);
  const attackExchanges = exchanges.filter((e) => e.isAttackPool);
  const totalAttackBalance = attackExchanges.reduce((acc, e) => acc + e.balanceUsdt, 0);

  const capitalDisplay =
    currency === 'BRL' ? Math.round(config.capitalPerTradeUsdt * usdToBrl) : config.capitalPerTradeUsdt;

  return (
    <div className="flex flex-col gap-6">
      {/* Centered Control Banner */}
      <section className="cyber-panel rounded-2xl p-6 flex flex-col items-center justify-center text-center gap-4 relative overflow-hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              'radial-gradient(ellipse 55% 100% at 50% 0%, rgba(255, 115, 0, 0.14), transparent 70%)',
          }}
        />
        <div className="relative flex flex-col items-center">
          <h1 className="text-xl sm:text-2xl font-bold text-[#F5F5FA]">Auto Trade</h1>
          <p className="text-sm text-[#A1A1B5] mt-1 max-w-2xl">
            Varre o order book em tempo real, valida liquidez e slippage, e executa operações automaticamente reposicionando seu capital entre as corretoras de ataque.
          </p>
          <div className="text-xs text-[#6E6E85] mt-2">
            {lastBotStatus}
          </div>
        </div>

        <div className="relative flex items-center justify-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => onChangeConfig({ enabled: !config.enabled })}
            className={`inline-flex items-center gap-2 px-5 py-3 rounded-xl text-sm font-bold transition-all cursor-pointer whitespace-nowrap shrink-0 ${
              config.enabled
                ? 'bg-[#FF4D6A] hover:bg-[#FF3657] text-[#08080C] shadow-[0_0_20px_-2px_rgba(255,77,106,0.65)]'
                : 'cyber-btn-neon'
            }`}
          >
            {config.enabled ? (
              <>
                <Square className="w-4 h-4 fill-current" />
                <span>Pausar robô</span>
              </>
            ) : (
              <>
                <Play className="w-4 h-4 fill-current" />
                <span>Ativar Auto Trade</span>
              </>
            )}
          </button>
        </div>
      </section>

      {/* Centered Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="cyber-panel cyber-panel-hover rounded-2xl p-4 flex flex-col items-center justify-center text-center">
          <div className="text-xs text-[#A1A1B5]">Estado do robô</div>
          <div className={`text-lg font-bold mt-1 ${config.enabled ? 'neon-text-green' : 'text-[#F5F5FA]'}`}>
            {config.enabled ? 'Ativo' : 'Pausado'}
          </div>
        </div>
        <div className="cyber-panel cyber-panel-hover rounded-2xl p-4 flex flex-col items-center justify-center text-center">
          <div className="text-xs text-[#A1A1B5]">Saldo de ataque</div>
          <div className="tabular-nums text-lg font-bold text-[#F5F5FA] mt-1">
            {formatMoney(totalAttackBalance, currency, usdToBrl)}
          </div>
        </div>
        <div className="cyber-panel cyber-panel-hover rounded-2xl p-4 flex flex-col items-center justify-center text-center">
          <div className="text-xs text-[#A1A1B5]">Execuções automáticas</div>
          <div className="tabular-nums text-lg font-bold text-[#F5F5FA] mt-1">
            {autoTrades.length}
          </div>
        </div>
        <div className="cyber-panel cyber-panel-hover rounded-2xl p-4 flex flex-col items-center justify-center text-center">
          <div className="text-xs text-[#A1A1B5]">Lucro do robô</div>
          <div
            className={`tabular-nums text-lg font-bold mt-1 ${
              autoProfit >= 0 ? 'neon-text-green' : 'neon-text-red'
            }`}
          >
            {formatMoney(autoProfit, currency, usdToBrl, { signed: true })}
          </div>
        </div>
      </div>

      {/* Main Split: Parameters + Attack Exchange Pool */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Parameters */}
        <section className="lg:col-span-5 cyber-panel rounded-2xl p-5 flex flex-col gap-5">
          <h2 className="text-base font-bold text-[#F5F5FA] text-center">Regras de execução</h2>

          <div className="flex flex-col gap-4">
            <label className="flex flex-col gap-1.5 text-xs text-[#A1A1B5]">
              <span>Capital por operação ({currency})</span>
              <input
                type="number"
                min={10}
                max={25000}
                step={25}
                value={capitalDisplay}
                onChange={(e) => {
                  const v = Number(e.target.value);
                  if (Number.isFinite(v) && v >= 10) {
                    onChangeConfig({
                      capitalPerTradeUsdt: currency === 'BRL' ? Math.round(v / usdToBrl) : Math.round(v),
                    });
                  }
                }}
                className="cyber-input rounded-xl px-3 py-2.5 text-sm font-semibold tabular-nums"
              />
            </label>

            <div className="grid grid-cols-2 gap-3">
              <label className="flex flex-col gap-1.5 text-xs text-[#A1A1B5]">
                <span>Spread líq. mín. (%)</span>
                <input
                  type="number"
                  min={0.1}
                  max={20}
                  step={0.1}
                  value={config.minNetSpreadPct}
                  onChange={(e) => {
                    const v = Number(e.target.value);
                    if (Number.isFinite(v) && v >= 0) onChangeConfig({ minNetSpreadPct: v });
                  }}
                  className="cyber-input rounded-xl px-3 py-2.5 text-sm font-semibold tabular-nums"
                />
              </label>

              <label className="flex flex-col gap-1.5 text-xs text-[#A1A1B5]">
                <span>Lucro mínimo (USDT)</span>
                <input
                  type="number"
                  min={0.5}
                  max={500}
                  step={0.5}
                  value={config.minNetProfitUsdt}
                  onChange={(e) => {
                    const v = Number(e.target.value);
                    if (Number.isFinite(v) && v >= 0) onChangeConfig({ minNetProfitUsdt: v });
                  }}
                  className="cyber-input rounded-xl px-3 py-2.5 text-sm font-semibold tabular-nums"
                />
              </label>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <label className="flex flex-col gap-1.5 text-xs text-[#A1A1B5]">
                <span>Slippage máximo (%)</span>
                <input
                  type="number"
                  min={0.1}
                  max={10}
                  step={0.1}
                  value={config.maxSlippagePct}
                  onChange={(e) => {
                    const v = Number(e.target.value);
                    if (Number.isFinite(v) && v > 0) onChangeConfig({ maxSlippagePct: v });
                  }}
                  className="cyber-input rounded-xl px-3 py-2.5 text-sm font-semibold tabular-nums"
                />
              </label>

              <label className="flex flex-col gap-1.5 text-xs text-[#A1A1B5]">
                <span>Intervalo (segundos)</span>
                <input
                  type="number"
                  min={2}
                  max={60}
                  step={1}
                  value={config.intervalSeconds}
                  onChange={(e) => {
                    const v = Number(e.target.value);
                    if (Number.isFinite(v) && v >= 2) onChangeConfig({ intervalSeconds: Math.round(v) });
                  }}
                  className="cyber-input rounded-xl px-3 py-2.5 text-sm font-semibold tabular-nums"
                />
              </label>
            </div>

            <div className="border-t border-[#1E1E2E] pt-4 flex flex-col gap-3">
              <label className="flex items-center justify-between gap-3 cursor-pointer">
                <span className="text-xs text-[#D8D8E6]">Apenas redes rápidas (até 5 min)</span>
                <input
                  type="checkbox"
                  checked={config.fastNetworkOnly}
                  onChange={(e) => onChangeConfig({ fastNetworkOnly: e.target.checked })}
                  className="accent-[#FF6B00] w-4 h-4 cursor-pointer"
                />
              </label>

              <label className="flex items-center justify-between gap-3 cursor-pointer">
                <span className="text-xs text-[#D8D8E6]">Reposicionar saldo automaticamente</span>
                <input
                  type="checkbox"
                  checked={config.repositionCapital}
                  onChange={(e) => onChangeConfig({ repositionCapital: e.target.checked })}
                  className="accent-[#FF6B00] w-4 h-4 cursor-pointer"
                />
              </label>

              <label className="flex items-center justify-between gap-3 cursor-pointer">
                <span className="text-xs text-[#D8D8E6]">Comprar apenas onde tenho saldo (ataque)</span>
                <input
                  type="checkbox"
                  checked={config.restrictBuyToAttackPool}
                  onChange={(e) => onChangeConfig({ restrictBuyToAttackPool: e.target.checked })}
                  className="accent-[#FF6B00] w-4 h-4 cursor-pointer"
                />
              </label>

              <div className="flex items-center justify-between gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => onChangeConfig({ soundAlertEnabled: !config.soundAlertEnabled })}
                  className="inline-flex items-center gap-2 text-xs text-[#D8D8E6] hover:text-[#F5F5FA] cursor-pointer"
                >
                  {config.soundAlertEnabled ? (
                    <Volume2 className="w-4 h-4 text-[#FF7E1D]" />
                  ) : (
                    <VolumeX className="w-4 h-4 text-[#6E6E85]" />
                  )}
                  <span>Alerta sonoro no painel (&gt;= {formatPercent(config.soundAlertMinSpreadPct, { decimals: 1 })})</span>
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* Attack Exchanges Pool */}
        <section className="lg:col-span-7 cyber-panel rounded-2xl p-5 flex flex-col gap-4">
          <div className="flex flex-col items-center text-center gap-1">
            <h2 className="text-base font-bold text-[#F5F5FA]">Corretoras de ataque</h2>
            <p className="text-xs text-[#A1A1B5] max-w-lg">
              Selecione onde seu capital está disponível. Ao concluir uma venda, o saldo acompanha o destino automaticamente.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {exchanges.slice(0, 10).map((ex) => (
              <button
                key={ex.id}
                type="button"
                onClick={() => onToggleAttackPool(ex.id)}
                className={`text-left p-3.5 rounded-xl border transition-all cursor-pointer flex items-center justify-between gap-3 ${
                  ex.isAttackPool
                    ? 'bg-[#19110A] neon-ring-orange'
                    : 'bg-[#08080E] border-[#202030] hover:border-[#34344C]'
                }`}
              >
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-[#F5F5FA] truncate">{ex.name}</div>
                  <div className="text-[11px] text-[#7D7D96] mt-0.5 tabular-nums">
                    {ex.isAttackPool ? 'Ativa no ataque' : 'Inativa'}
                    <span aria-hidden="true"> · </span>
                    Taxa {formatPercent(ex.takerFeePct, { decimals: 2 })}
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <div className="tabular-nums text-xs font-bold text-[#F5F5FA]">
                    {formatMoney(ex.balanceUsdt, currency, usdToBrl, { decimals: 0 })}
                  </div>
                  <div className="text-[11px] text-[#6E6E85] tabular-nums">
                    {ex.latencyMs}ms
                  </div>
                </div>
              </button>
            ))}
          </div>

          {/* Latest Auto Executions */}
          <div className="border-t border-[#1E1E2E] pt-4 mt-auto">
            <div className="text-xs font-medium text-[#A1A1B5] mb-2 text-center">Últimas execuções automáticas</div>
            {autoTrades.length === 0 ? (
              <div className="text-xs text-[#6E6E85] text-center">
                Ative o Auto Trade para iniciar a varredura e execução automática com book auditado.
              </div>
            ) : (
              <div className="divide-y divide-[#171724]">
                {autoTrades.slice(0, 4).map((t) => (
                  <div key={t.id} className="py-2 flex items-center justify-between gap-3 text-xs">
                    <div className="flex items-center gap-2 min-w-0">
                      <AssetLogo symbol={t.symbol} size="xs" />
                      <span className="font-semibold text-[#F5F5FA]">{t.symbol}</span>
                      <span className="text-[#6E6E85] truncate inline-flex items-center gap-1">
                        {t.buyExchange.toUpperCase()}
                        <ArrowRight className="w-3 h-3" />
                        {t.sellExchange.toUpperCase()}
                      </span>
                    </div>
                    <span
                      className={`tabular-nums font-bold shrink-0 ${
                        t.netProfitUsdt >= 0 ? 'neon-text-green' : 'neon-text-red'
                      }`}
                    >
                      {formatMoney(t.netProfitUsdt, currency, usdToBrl, { signed: true })}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
