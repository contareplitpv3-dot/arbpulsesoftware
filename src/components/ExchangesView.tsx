import { useState } from 'react';
import { AlertTriangle, BookOpen, KeyRound, RefreshCw, ShieldCheck } from 'lucide-react';
import type {
  ExchangeCredentialMeta,
  ExchangeId,
  ExchangeInfo,
  QuoteCurrency,
  ServerInfoResponse,
} from '../types/arbitrage';
import { formatMoney, formatPercent } from '../utils/arbitrageEngine';

interface ExchangesViewProps {
  exchanges: ExchangeInfo[];
  credentialsMap: Partial<Record<ExchangeId, ExchangeCredentialMeta>>;
  serverInfo: ServerInfoResponse | null;
  currency: QuoteCurrency;
  usdToBrl: number;
  onToggleScan: (id: ExchangeId) => void;
  onToggleAttackPool: (id: ExchangeId) => void;
  onUpdateBalance: (id: ExchangeId, balanceUsdt: number) => void;
  onPingExchange: (id: ExchangeId) => Promise<void>;
  onOpenConnect: (id: ExchangeId) => void;
  onOpenManual: () => void;
}

export function ExchangesView({
  exchanges,
  credentialsMap,
  serverInfo,
  currency,
  usdToBrl,
  onToggleScan,
  onToggleAttackPool,
  onUpdateBalance,
  onPingExchange,
  onOpenConnect,
  onOpenManual,
}: ExchangesViewProps) {
  const [pingingId, setPingingId] = useState<ExchangeId | null>(null);

  const liveCount = exchanges.filter((e) => e.feedSource === 'live_api').length;
  const enabledCount = exchanges.filter((e) => e.enabledForScan).length;
  const connectedCount = Object.values(credentialsMap).filter(Boolean).length;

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
            {exchanges.length} corretoras integradas · {enabledCount} no scanner · {connectedCount} com sua API Key · {liveCount} com feed público direto
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-2.5 max-w-3xl">
          <div className="cyber-panel inline-flex items-center justify-center gap-2.5 rounded-xl px-4 py-2.5 text-xs text-[#A1A1B5] text-center">
            <ShieldCheck className="w-4 h-4 text-[#FF7E1D] shrink-0" />
            <span>
              Suas chaves API são salvas criptografadas (AES-256-GCM) no servidor — nunca expostas no navegador. Use sempre <strong>Saque desativado</strong>.
            </span>
          </div>
          <button
            type="button"
            onClick={onOpenManual}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#161622] border border-[#2C2C42] hover:border-[#FF6B00]/55 px-3.5 py-2.5 text-xs font-semibold text-[#F5F5FA] transition-colors cursor-pointer"
          >
            <BookOpen className="w-3.5 h-3.5 text-[#FF7E1D]" />
            <span>Ver tutorial passo a passo</span>
          </button>
        </div>

        {serverInfo && !serverInfo.persistentVaultConfigured && (
          <div className="rounded-xl bg-[#1C1408] border border-[#FF6B00]/35 px-4 py-2 text-[11px] text-[#FFD0A3] max-w-2xl flex items-center justify-center gap-2">
            <AlertTriangle className="w-3.5 h-3.5 text-[#FF8A2B] shrink-0" />
            <span>
              Aviso de VPS: defina <code className="font-semibold text-[#F5F5FA]">CREDENTIALS_ENCRYPTION_KEY</code> e <code className="font-semibold text-[#F5F5FA]">SESSION_SECRET</code> no arquivo <code className="font-semibold text-[#F5F5FA]">.env</code> antes de subir para produção para manter chaves após reiniciar.
            </span>
          </div>
        )}
      </div>

      <section className="cyber-panel rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-center border-collapse">
            <thead>
              <tr className="border-b border-[#1E1E2E] text-[11px] font-medium text-[#6E6E85] bg-[#08080E]/85">
                <th className="py-3 pl-4 pr-3 whitespace-nowrap text-center">Corretora</th>
                <th className="py-3 px-3 whitespace-nowrap text-center">Sua conta (API)</th>
                <th className="py-3 px-3 whitespace-nowrap text-center">Feed</th>
                <th className="py-3 px-3 whitespace-nowrap text-center">Latência</th>
                <th className="py-3 px-3 whitespace-nowrap text-center">Taxa</th>
                <th className="py-3 px-3 whitespace-nowrap text-center">Saldo ({currency})</th>
                <th className="py-3 px-3 whitespace-nowrap text-center">Scanner</th>
                <th className="py-3 px-3 whitespace-nowrap text-center">Ataque</th>
                <th className="py-3 pl-3 pr-4 whitespace-nowrap text-center">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#171724] text-sm">
              {exchanges.map((ex) => {
                const cred = credentialsMap[ex.id] ?? null;
                const displayBal =
                  currency === 'BRL' ? Math.round(ex.balanceUsdt * usdToBrl) : Math.round(ex.balanceUsdt);
                const isPinging = pingingId === ex.id;
                return (
                  <tr key={ex.id} className="hover:bg-[#FF6B00]/[0.04] transition-colors">
                    <td className="py-3 pl-4 pr-3 whitespace-nowrap">
                      <div className="font-semibold text-[#F5F5FA]">{ex.name}</div>
                      <div className="text-[11px] text-[#6E6E85]">{ex.region}</div>
                    </td>

                    <td className="py-3 px-3 whitespace-nowrap text-xs">
                      {cred ? (
                        <div className="flex flex-col items-center gap-0.5">
                          <span
                            className={`font-semibold inline-flex items-center gap-1 ${
                              cred.withdrawWarning
                                ? 'neon-text-red'
                                : cred.lastTestOk === true
                                ? 'neon-text-green'
                                : cred.lastTestOk === false
                                ? 'neon-text-red'
                                : 'text-[#FF9E52]'
                            }`}
                          >
                            {cred.withdrawWarning
                              ? 'Saque ativo!'
                              : cred.lastTestOk === true
                              ? 'Conectada'
                              : cred.lastTestOk === false
                              ? 'Falha no teste'
                              : 'Chave salva'}
                          </span>
                          <span className="text-[11px] text-[#6E6E85] tabular-nums">
                            {cred.maskedKey}
                            {cred.realBalanceUsdt !== null &&
                              ` · ${formatMoney(cred.realBalanceUsdt, currency, usdToBrl, { decimals: 0 })}`}
                          </span>
                        </div>
                      ) : (
                        <span className="text-[#6E6E85]">Não conectada</span>
                      )}
                    </td>

                    <td className="py-3 px-3 whitespace-nowrap text-xs">
                      <span
                        className={
                          ex.feedSource === 'live_api' ? 'neon-text-green font-semibold' : 'text-[#A1A1B5]'
                        }
                      >
                        {ex.feedSource === 'live_api' ? 'Ao vivo' : 'Híbrido'}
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
                        aria-label={`Saldo simulado na ${ex.name}`}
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
                      <div className="inline-flex items-center justify-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => onOpenConnect(ex.id)}
                          aria-label={`${cred ? 'Gerenciar' : 'Conectar'} API da ${ex.name}`}
                          className={`inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                            cred
                              ? 'bg-[#19140E] border border-[#FF6B00]/50 text-[#FFA05C] hover:border-[#FF8A2B]'
                              : 'cyber-btn-neon'
                          }`}
                        >
                          <KeyRound className="w-3.5 h-3.5" />
                          <span>{cred ? 'Gerenciar' : 'Conectar API'}</span>
                        </button>
                        <button
                          type="button"
                          disabled={isPinging}
                          onClick={() => void handlePing(ex.id)}
                          aria-label={`Testar latência da ${ex.name}`}
                          className="inline-flex items-center justify-center gap-1 px-2 py-1.5 text-xs font-semibold rounded-lg bg-[#1A1A28] border border-[#2C2C42] hover:border-[#FF6B00]/55 text-[#F5F5FA] transition-colors cursor-pointer disabled:opacity-50"
                        >
                          <RefreshCw className={`w-3.5 h-3.5 ${isPinging ? 'animate-spin' : ''}`} />
                          <span>Ping</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <div className="px-4 py-3 border-t border-[#1E1E2E] text-xs text-[#6E6E85] flex flex-col items-center justify-center text-center gap-1">
          <span>
            Saldo simulado total:{' '}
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
