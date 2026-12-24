import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Circle,
  History,
  Loader2,
  X,
} from 'lucide-react';
import type {
  ArbitrageOpportunity,
  BookAuditResult,
  ExchangeId,
  ExchangeInfo,
  QuoteCurrency,
} from '../types/arbitrage';
import {
  formatCryptoPrice,
  formatMoney,
  formatPercent,
  sweepOrderBook,
} from '../utils/arbitrageEngine';
import { AssetLogo } from './AssetLogo';

interface TradeExecutionModalProps {
  opportunity: ArbitrageOpportunity;
  capitalUsdt: number;
  exchangesMap: Map<ExchangeId, ExchangeInfo>;
  currency: QuoteCurrency;
  usdToBrl: number;
  onCommit: (opp: ArbitrageOpportunity, capitalUsdt: number) => void;
  onClose: () => void;
  onGoToHistory: () => void;
}

interface ExecutionSnapshot {
  opp: ArbitrageOpportunity;
  capitalUsdt: number;
  buyName: string;
  sellName: string;
  audit: BookAuditResult;
}

const STEP_DURATIONS_MS = [550, 700, 750, 700, 500];

export function TradeExecutionModal({
  opportunity,
  capitalUsdt,
  exchangesMap,
  currency,
  usdToBrl,
  onCommit,
  onClose,
  onGoToHistory,
}: TradeExecutionModalProps) {
  // Freeze order book audit snapshot on mount so 1s SSE ticks don't alter numbers mid-execution
  const snapshotRef = useRef<ExecutionSnapshot | null>(null);
  if (!snapshotRef.current) {
    const buyEx = exchangesMap.get(opportunity.buyExchange);
    const sellEx = exchangesMap.get(opportunity.sellExchange);
    const audit = sweepOrderBook({
      capitalUsdt,
      buyAsks: opportunity.buyBook,
      sellBids: opportunity.sellBook,
      buyFeePct: buyEx?.takerFeePct ?? 0.1,
      sellFeePct: sellEx?.takerFeePct ?? 0.1,
      networkFeeUsdt: opportunity.network.feeUsdt,
    });
    snapshotRef.current = {
      opp: opportunity,
      capitalUsdt,
      buyName: buyEx?.name ?? opportunity.buyExchange.toUpperCase(),
      sellName: sellEx?.name ?? opportunity.sellExchange.toUpperCase(),
      audit,
    };
  }

  const snap = snapshotRef.current;
  const { opp, buyName, sellName, audit } = snap;
  const isProfitable = audit.netProfitUsdt > 0;

  // activeStep: 0..4 while running, 5 when all checks are completed
  const [activeStep, setActiveStep] = useState<number>(0);
  const committedRef = useRef<boolean>(false);
  const onCommitRef = useRef(onCommit);
  onCommitRef.current = onCommit;

  const isDone = activeStep >= STEP_DURATIONS_MS.length;

  useEffect(() => {
    let step = 0;
    let timer: ReturnType<typeof setTimeout> | null = null;

    const advance = () => {
      step += 1;
      setActiveStep(step);
      if (step >= STEP_DURATIONS_MS.length) {
        if (!committedRef.current) {
          committedRef.current = true;
          onCommitRef.current(snap.opp, snap.capitalUsdt);
        }
        return;
      }
      timer = setTimeout(advance, STEP_DURATIONS_MS[step]);
    };

    timer = setTimeout(advance, STEP_DURATIONS_MS[0]);
    return () => {
      if (timer) clearTimeout(timer);
    };
  }, [snap]);

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [onClose]);

  const qtyFormatted = audit.filledBaseQty.toLocaleString('pt-BR', {
    maximumFractionDigits: audit.filledBaseQty < 1 ? 6 : audit.filledBaseQty < 100 ? 4 : 2,
  });

  const steps = [
    {
      title: 'Liquidez e slippage verificados',
      runningDetail: `Varrendo order book em ${buyName} e ${sellName}...`,
      doneDetail: `Spread real ${formatPercent(audit.effectiveSpreadPct)} · Slippage ${formatPercent(audit.totalSlippagePct)}`,
      warn: !audit.valid,
    },
    {
      title: `Compra executada na ${buyName}`,
      runningDetail: `Enviando ordem de compra de ${qtyFormatted} ${opp.baseAsset}...`,
      doneDetail: `${qtyFormatted} ${opp.baseAsset} a ${formatCryptoPrice(audit.vwapBuyPrice, currency, usdToBrl)} · Taxa ${formatMoney(audit.buyFeeUsdt, currency, usdToBrl)}`,
      warn: false,
    },
    {
      title: `Transferência pela rede ${opp.network.network}`,
      runningDetail: `Confirmando rota ${opp.network.network} (~${opp.network.estimatedMinutes} min)...`,
      doneDetail: `Rota confirmada · Taxa de rede ${formatMoney(audit.networkFeeUsdt, currency, usdToBrl)}`,
      warn: opp.network.status !== 'open',
    },
    {
      title: `Venda executada na ${sellName}`,
      runningDetail: `Liquidando ${qtyFormatted} ${opp.baseAsset} em ${sellName}...`,
      doneDetail: `${qtyFormatted} ${opp.baseAsset} a ${formatCryptoPrice(audit.vwapSellPrice, currency, usdToBrl)} · Taxa ${formatMoney(audit.sellFeeUsdt, currency, usdToBrl)}`,
      warn: false,
    },
    {
      title: 'Saldo atualizado e registrado',
      runningDetail: `Reposicionando caixa ${buyName} → ${sellName}...`,
      doneDetail: `Operação salva no histórico · Lucro ${formatMoney(audit.netProfitUsdt, currency, usdToBrl, { signed: true })}`,
      warn: false,
    },
  ];

  const progressPct = Math.min(100, Math.round((activeStep / steps.length) * 100));

  return (
    <div
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="trade-exec-title"
      onClick={() => {
        if (isDone) onClose();
      }}
    >
      <div
        className="cyber-panel w-full max-w-md rounded-2xl overflow-hidden flex flex-col border border-[#FF6B00]/35 shadow-[0_0_48px_-12px_rgba(255,107,0,0.28)]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-[#1E1E2E] flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <AssetLogo symbol={opp.baseAsset} size="md" />
            <div className="min-w-0">
              <h2 id="trade-exec-title" className="text-base font-bold text-[#F5F5FA] truncate">
                {isDone ? `Operação concluída · ${opp.symbol}` : `Executando ${opp.symbol}`}
              </h2>
              <div className="flex items-center gap-1.5 text-xs text-[#A1A1B5] mt-0.5 truncate">
                <span className="truncate">{buyName}</span>
                <ArrowRight className="w-3 h-3 text-[#FF7E1D] shrink-0" />
                <span className="truncate">{sellName}</span>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums shrink-0">
                  {formatMoney(snap.capitalUsdt, currency, usdToBrl, { decimals: 0 })}
                </span>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar execução"
            className="p-2 rounded-lg text-[#A1A1B5] hover:text-[#F5F5FA] hover:bg-[#1A1A28] transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Progress Bar */}
        <div className="h-1 w-full bg-[#151520] overflow-hidden">
          <div
            className={`h-full transition-all duration-500 ease-out ${
              isDone
                ? isProfitable
                  ? 'bg-[#10F598] shadow-[0_0_12px_rgba(16,245,152,0.8)]'
                  : 'bg-[#FF4D6A] shadow-[0_0_12px_rgba(255,77,106,0.8)]'
                : 'bg-gradient-to-r from-[#FF6B00] to-[#FF943D] shadow-[0_0_10px_rgba(255,107,0,0.8)]'
            }`}
            style={{ width: `${progressPct}%` }}
          />
        </div>

        {/* Checklist */}
        <div className="p-5 flex flex-col gap-3">
          <ul className="flex flex-col gap-2.5">
            {steps.map((step, idx) => {
              const status: 'done' | 'active' | 'pending' =
                activeStep > idx ? 'done' : activeStep === idx ? 'active' : 'pending';

              return (
                <li
                  key={step.title}
                  className={`rounded-xl px-3.5 py-2.5 border transition-all duration-300 flex items-start gap-3 ${
                    status === 'done'
                      ? step.warn
                        ? 'bg-[#1E150B] border-[#F59E0B]/35'
                        : 'bg-[#081912] border-[#10F598]/30'
                      : status === 'active'
                        ? 'bg-[#18100A] border-[#FF7300]/50 shadow-[0_0_18px_-8px_rgba(255,107,0,0.65)]'
                        : 'bg-[#08080E] border-[#1A1A28] opacity-55'
                  }`}
                >
                  <div className="mt-0.5 shrink-0">
                    {status === 'done' ? (
                      step.warn ? (
                        <AlertTriangle className="w-4 h-4 text-[#F59E0B]" />
                      ) : (
                        <CheckCircle2 className="w-4 h-4 text-[#10F598]" />
                      )
                    ) : status === 'active' ? (
                      <Loader2 className="w-4 h-4 text-[#FF8A2B] animate-spin" />
                    ) : (
                      <Circle className="w-4 h-4 text-[#3A3A52]" />
                    )}
                  </div>

                  <div className="min-w-0 flex-1">
                    <div
                      className={`text-xs font-semibold leading-snug ${
                        status === 'done'
                          ? 'text-[#F5F5FA]'
                          : status === 'active'
                            ? 'text-[#FF9E52]'
                            : 'text-[#8C8CA3]'
                      }`}
                    >
                      {step.title}
                    </div>
                    <div className="text-[11px] text-[#A1A1B5] mt-0.5 tabular-nums leading-snug">
                      {status === 'done'
                        ? step.doneDetail
                        : status === 'active'
                          ? step.runningDetail
                          : 'Aguardando etapa anterior...'}
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>

          {/* Final Result Banner */}
          {isDone && (
            <div
              className={`mt-1 rounded-2xl p-4 border text-center flex flex-col items-center gap-1 ${
                isProfitable
                  ? 'bg-[#081912] neon-border-green'
                  : 'bg-[#1D0D13] neon-border-red'
              }`}
            >
              <div className="text-[11px] text-[#A1A1B5]">
                {isProfitable ? 'Lucro líquido realizado' : 'Prejuízo líquido realizado'}
              </div>
              <div
                className={`tabular-nums text-2xl font-bold tracking-tight ${
                  isProfitable ? 'neon-text-green' : 'neon-text-red'
                }`}
              >
                {formatMoney(audit.netProfitUsdt, currency, usdToBrl, { signed: true })}
              </div>
              <div className="text-[11px] text-[#A1A1B5] tabular-nums">
                ROI {formatPercent(audit.roiPct, { signed: true })}
                <span aria-hidden="true"> · </span>
                Taxas totais {formatMoney(audit.totalFeesUsdt, currency, usdToBrl)}
              </div>
            </div>
          )}

          {/* Actions */}
          <div className="flex items-center gap-2 pt-1">
            {isDone ? (
              <>
                <button
                  type="button"
                  onClick={onGoToHistory}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl bg-[#161622] border border-[#2C2C42] hover:border-[#FF6B00]/55 text-xs font-semibold text-[#F5F5FA] transition-colors cursor-pointer"
                >
                  <History className="w-3.5 h-3.5 text-[#FF8A2B]" />
                  <span>Ver histórico</span>
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="flex-1 cyber-btn-neon px-3 py-2.5 rounded-xl text-xs font-bold cursor-pointer"
                >
                  Concluir
                </button>
              </>
            ) : (
              <div className="w-full text-center text-[11px] text-[#6E6E85] tabular-nums py-1">
                Processando etapa {Math.min(activeStep + 1, steps.length)} de {steps.length} ({progressPct}%) · Execução simulada
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
