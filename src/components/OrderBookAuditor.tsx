import { useEffect, useMemo } from 'react';
import { ArrowRight, CheckCircle2, AlertTriangle, X, Play } from 'lucide-react';
import type {
  ArbitrageOpportunity,
  ExchangeId,
  ExchangeInfo,
  QuoteCurrency,
} from '../types/arbitrage';
import {
  buildProfitCurve,
  findOptimalCapital,
  formatCryptoPrice,
  formatMoney,
  formatPercent,
  sweepOrderBook,
} from '../utils/arbitrageEngine';
import { AssetLogo } from './AssetLogo';

interface OrderBookAuditorProps {
  opportunity: ArbitrageOpportunity;
  exchangesMap: Map<ExchangeId, ExchangeInfo>;
  capitalUsdt: number;
  onChangeCapital: (capital: number) => void;
  currency: QuoteCurrency;
  usdToBrl: number;
  onClose: () => void;
  onExecute: (opp: ArbitrageOpportunity, capitalUsdt: number) => void;
}

const PRESET_AMOUNTS = [50, 80, 100, 250, 500, 650, 1000];

export function OrderBookAuditor({
  opportunity,
  exchangesMap,
  capitalUsdt,
  onChangeCapital,
  currency,
  usdToBrl,
  onClose,
  onExecute,
}: OrderBookAuditorProps) {
  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [onClose]);

  const buyEx = exchangesMap.get(opportunity.buyExchange);
  const sellEx = exchangesMap.get(opportunity.sellExchange);
  const buyFeePct = buyEx?.takerFeePct ?? 0.1;
  const sellFeePct = sellEx?.takerFeePct ?? 0.1;

  const audit = useMemo(
    () =>
      sweepOrderBook({
        capitalUsdt,
        buyAsks: opportunity.buyBook,
        sellBids: opportunity.sellBook,
        buyFeePct,
        sellFeePct,
        networkFeeUsdt: opportunity.network.feeUsdt,
      }),
    [capitalUsdt, opportunity.buyBook, opportunity.sellBook, buyFeePct, sellFeePct, opportunity.network.feeUsdt]
  );

  const profitCurve = useMemo(
    () =>
      buildProfitCurve({
        buyAsks: opportunity.buyBook,
        sellBids: opportunity.sellBook,
        buyFeePct,
        sellFeePct,
        networkFeeUsdt: opportunity.network.feeUsdt,
      }),
    [opportunity.buyBook, opportunity.sellBook, buyFeePct, sellFeePct, opportunity.network.feeUsdt]
  );

  const optimal = useMemo(() => findOptimalCapital(profitCurve), [profitCurve]);

  const curveSvg = useMemo(() => {
    const W = 400;
    const H = 96;
    const padX = 10;
    const padY = 12;
    const profits = profitCurve.map((p) => p.netProfitUsdt);
    const minP = Math.min(0, ...profits);
    const maxP = Math.max(10, ...profits);
    const range = Math.max(1, maxP - minP);

    const pts = profitCurve.map((p, i) => {
      const x = padX + (i / Math.max(1, profitCurve.length - 1)) * (W - padX * 2);
      const y = padY + ((maxP - p.netProfitUsdt) / range) * (H - padY * 2);
      return { x, y, p };
    });

    const zeroY = padY + ((maxP - 0) / range) * (H - padY * 2);
    const lineD = pts.map((pt, i) => `${i === 0 ? 'M' : 'L'} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`).join(' ');

    return { pts, zeroY, lineD, W, H };
  }, [profitCurve]);

  const isProfitable = audit.netProfitUsdt > 0;
  const maxBookAskQuote = Math.max(...opportunity.buyBook.map((l) => l.totalQuote), 1);
  const maxBookBidQuote = Math.max(...opportunity.sellBook.map((l) => l.totalQuote), 1);
  const networkOpen = opportunity.network.status === 'open';

  const buyConsumedMap = useMemo(() => {
    const map = new Map<number, number>();
    audit.buyLevelsConsumed.forEach((c) => map.set(c.price, c.utilizationPct));
    return map;
  }, [audit.buyLevelsConsumed]);

  const sellConsumedMap = useMemo(() => {
    const map = new Map<number, number>();
    audit.sellLevelsConsumed.forEach((c) => map.set(c.price, c.utilizationPct));
    return map;
  }, [audit.sellLevelsConsumed]);

  const displayCapital = currency === 'BRL' ? Math.round(capitalUsdt * usdToBrl) : capitalUsdt;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/75"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={`Auditor de order book para ${opportunity.symbol}`}
    >
      <aside
        className="w-full max-w-[540px] h-full bg-[#0C0C12] border-l border-[#FF6B00]/30 shadow-[-16px_0_48px_-12px_rgba(255,107,0,0.18)] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Drawer Header */}
        <div className="flex items-center justify-between gap-4 px-5 py-4 border-b border-[#1E1E2E] shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <AssetLogo symbol={opportunity.baseAsset} size="lg" />
            <div className="min-w-0">
              <h2 className="text-lg font-bold text-[#F5F5FA] truncate">
                Auditoria {opportunity.symbol}
              </h2>
              <div className="flex items-center gap-2 text-xs text-[#A1A1B5] mt-0.5">
                <span>{buyEx?.name ?? opportunity.buyExchange}</span>
                <ArrowRight className="w-3 h-3 text-[#FF7E1D]" />
                <span>{sellEx?.name ?? opportunity.sellExchange}</span>
                <span aria-hidden="true">·</span>
                <span>Rede {opportunity.network.network}</span>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar auditor"
            className="p-2 rounded-lg text-[#A1A1B5] hover:text-[#F5F5FA] hover:bg-[#1B1B29] transition-colors cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-5 flex flex-col gap-5">
          {/* Centered Primary Result Banner */}
          <div
            className={`rounded-2xl p-4 border text-center flex flex-col items-center gap-2 ${
              isProfitable
                ? 'bg-[#081912] neon-border-green'
                : 'bg-[#1D0D13] neon-border-red'
            }`}
          >
            <div className="text-xs text-[#A1A1B5]">
              {isProfitable ? 'Lucro líquido estimado após varredura' : 'Prejuízo líquido estimado após slippage'}
            </div>
            <div
              className={`tabular-nums text-3xl font-bold tracking-tight ${
                isProfitable ? 'neon-text-green' : 'neon-text-red'
              }`}
            >
              {formatMoney(audit.netProfitUsdt, currency, usdToBrl, { signed: true })}
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2 text-xs text-[#A1A1B5] tabular-nums font-medium">
              <span>ROI {formatPercent(audit.roiPct, { signed: true })}</span>
              <span aria-hidden="true">·</span>
              <span>Spread real {formatPercent(audit.effectiveSpreadPct)}</span>
              <span aria-hidden="true">·</span>
              <span>
                Bruto <strong className="neon-text-orange">{formatPercent(audit.grossSpreadPct)}</strong>
              </span>
            </div>
            <div
              className={`inline-flex items-center justify-center gap-1 text-xs font-semibold ${
                networkOpen ? 'text-[#10F598]' : 'text-[#F59E0B]'
              }`}
            >
              {networkOpen ? (
                <CheckCircle2 className="w-3.5 h-3.5" />
              ) : (
                <AlertTriangle className="w-3.5 h-3.5" />
              )}
              <span>
                {networkOpen ? `Rede ok (~${opportunity.network.estimatedMinutes} min)` : 'Rede congestionada'}
              </span>
            </div>
          </div>

          {/* Capital Entry Simulator */}
          <div className="flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-center">
              <label htmlFor="audit-capital-input" className="text-xs font-medium text-[#A1A1B5]">
                Capital de entrada ({currency})
              </label>
              {optimal && optimal.netProfitUsdt > 0 && (
                <button
                  type="button"
                  onClick={() => onChangeCapital(optimal.capitalUsdt)}
                  className="text-xs font-semibold neon-text-orange hover:brightness-125 transition-all cursor-pointer"
                >
                  Usar ótimo: {formatMoney(optimal.capitalUsdt, currency, usdToBrl)} (
                  {formatMoney(optimal.netProfitUsdt, currency, usdToBrl, { signed: true })})
                </button>
              )}
            </div>

            <div className="flex items-center justify-center gap-3">
              <div className="relative flex-1">
                <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-sm text-[#6E6E85] font-medium">
                  {currency === 'BRL' ? 'R$' : '$'}
                </span>
                <input
                  id="audit-capital-input"
                  type="number"
                  min={10}
                  max={50000}
                  step={10}
                  value={displayCapital}
                  onChange={(e) => {
                    const parsed = Number(e.target.value);
                    if (Number.isFinite(parsed) && parsed >= 0) {
                      const inUsdt = currency === 'BRL' ? parsed / usdToBrl : parsed;
                      onChangeCapital(Math.min(50000, Math.round(inUsdt)));
                    }
                  }}
                  className="cyber-input w-full rounded-xl py-2.5 px-9 text-base font-semibold tabular-nums text-center"
                />
              </div>
            </div>

            <input
              type="range"
              aria-label="Ajustar capital de entrada"
              min={50}
              max={2500}
              step={10}
              value={Math.min(2500, Math.max(50, capitalUsdt))}
              onChange={(e) => onChangeCapital(Number(e.target.value))}
              className="arbpulse-range w-full"
            />

            <div className="flex flex-wrap justify-center gap-1.5">
              {PRESET_AMOUNTS.map((amt) => {
                const active = Math.abs(capitalUsdt - amt) < 5;
                return (
                  <button
                    key={amt}
                    type="button"
                    onClick={() => onChangeCapital(amt)}
                    className={`px-2.5 py-1.5 text-xs tabular-nums rounded-lg border transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                      active
                        ? 'cyber-btn-neon border-[#FF7A18] font-bold'
                        : 'bg-[#08080E] border-[#222233] text-[#A1A1B5] hover:text-[#F5F5FA] hover:border-[#FF6B00]/45 font-medium'
                    }`}
                  >
                    {currency === 'BRL'
                      ? `R$ ${Math.round(amt * usdToBrl).toLocaleString('pt-BR')}`
                      : `$${amt.toLocaleString('pt-BR')}`}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Profit vs Capital Curve */}
          <div className="border-t border-[#1E1E2E] pt-4">
            <div className="flex items-center justify-between text-xs text-[#A1A1B5] mb-2">
              <span>Curva de lucro por capital (efeito liquidez)</span>
              <span className="tabular-nums font-medium text-[#F5F5FA]">
                Pico em {optimal ? formatMoney(optimal.capitalUsdt, currency, usdToBrl) : '-'}
              </span>
            </div>
            <svg viewBox={`0 0 ${curveSvg.W} ${curveSvg.H}`} className="w-full h-[96px] overflow-visible">
              <line
                x1="10"
                x2={curveSvg.W - 10}
                y1={curveSvg.zeroY}
                y2={curveSvg.zeroY}
                stroke="#303046"
                strokeDasharray="3 4"
                strokeWidth="1"
              />
              <path
                d={curveSvg.lineD}
                fill="none"
                stroke="rgba(255, 115, 0, 0.28)"
                strokeWidth="6.5"
                strokeLinejoin="round"
                strokeLinecap="round"
              />
              <path
                d={curveSvg.lineD}
                fill="none"
                stroke="#FF8A2B"
                strokeWidth="2.2"
                strokeLinejoin="round"
                strokeLinecap="round"
              />
              {curveSvg.pts.map((pt) => {
                const isBest = optimal && pt.p.capitalUsdt === optimal.capitalUsdt;
                return (
                  <g key={pt.p.capitalUsdt}>
                    {isBest && (
                      <circle cx={pt.x} cy={pt.y} r={8.5} fill="rgba(16, 245, 152, 0.22)" />
                    )}
                    <circle
                      cx={pt.x}
                      cy={pt.y}
                      r={isBest ? 4.5 : 2.5}
                      fill={pt.p.netProfitUsdt >= 0 ? (isBest ? '#10F598' : '#FF7E1D') : '#FF4D6A'}
                      stroke="#0C0C12"
                      strokeWidth="1.5"
                    />
                  </g>
                );
              })}
            </svg>
            <div className="relative h-4 mt-1 text-[11px] font-medium tabular-nums text-[#6E6E85]">
              {[50, 500, 1000, 2500].map((targetCap, idx) => {
                const match = curveSvg.pts.find((item) => item.p.capitalUsdt === targetCap);
                if (!match) return null;
                const leftPct = (match.x / curveSvg.W) * 100;
                const translate =
                  idx === 0 ? 'translate-x-0' : idx === 3 ? '-translate-x-full' : '-translate-x-1/2';
                return (
                  <span
                    key={targetCap}
                    style={{ left: `${leftPct.toFixed(1)}%` }}
                    className={`absolute top-0 whitespace-nowrap ${translate}`}
                  >
                    {formatMoney(targetCap, currency, usdToBrl, { decimals: 0 })}
                  </span>
                );
              })}
            </div>
          </div>

          {/* Detailed Cost Breakdown */}
          <div className="border-t border-[#1E1E2E] pt-4 grid grid-cols-2 gap-x-6 gap-y-2.5 text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[#A1A1B5]">Slippage compra</span>
              <span className={`tabular-nums font-semibold ${audit.buySlippagePct > 1 ? 'neon-text-red' : 'text-[#F5F5FA]'}`}>
                {formatPercent(audit.buySlippagePct)}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-[#A1A1B5]">Slippage venda</span>
              <span className={`tabular-nums font-semibold ${audit.sellSlippagePct > 1 ? 'neon-text-red' : 'text-[#F5F5FA]'}`}>
                {formatPercent(audit.sellSlippagePct)}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-[#A1A1B5]">Preço médio compra</span>
              <span className="tabular-nums font-medium text-[#F5F5FA]">
                {formatCryptoPrice(audit.vwapBuyPrice, currency, usdToBrl)}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-[#A1A1B5]">Preço médio venda</span>
              <span className="tabular-nums font-medium text-[#F5F5FA]">
                {formatCryptoPrice(audit.vwapSellPrice, currency, usdToBrl)}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-[#A1A1B5]">Taxas corretoras</span>
              <span className="tabular-nums font-medium text-[#F5F5FA]">
                {formatMoney(audit.buyFeeUsdt + audit.sellFeeUsdt, currency, usdToBrl)}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-[#A1A1B5]">Taxa rede ({opportunity.network.network})</span>
              <span className="tabular-nums font-medium text-[#F5F5FA]">
                {formatMoney(audit.networkFeeUsdt, currency, usdToBrl)}
              </span>
            </div>
          </div>

          {!audit.valid && audit.reason && (
            <div className="rounded-xl bg-[#1D0D13] border border-[#FF4D6A]/40 px-3 py-2.5 text-xs text-[#FF9BAE]">
              {audit.reason}
            </div>
          )}

          {/* Side-by-Side Order Book Depth */}
          <div className="border-t border-[#1E1E2E] pt-4">
            <div className="text-xs font-semibold text-[#F5F5FA] mb-3">
              Profundidade varrida do order book
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* Buy Book (Asks) */}
              <div>
                <div className="flex items-center justify-between text-[11px] text-[#A1A1B5] mb-1.5 pb-1 border-b border-[#1E1E2E]">
                  <span>Compra · {buyEx?.shortName}</span>
                  <span>Volume</span>
                </div>
                <div className="flex flex-col gap-1">
                  {opportunity.buyBook.slice(0, 6).map((lvl, idx) => {
                    const pctWidth = Math.min(100, (lvl.totalQuote / maxBookAskQuote) * 100);
                    const consumedPct = buyConsumedMap.get(lvl.price) ?? 0;
                    return (
                      <div
                        key={`ask-${idx}`}
                        className={`relative overflow-hidden rounded-lg px-2 py-1 flex items-center justify-between text-[11px] font-medium tabular-nums border ${
                          consumedPct > 0 ? 'neon-ring-orange' : 'border-transparent'
                        }`}
                      >
                        <div
                          className="absolute inset-y-0 right-0 bg-[#FF4D6A]/18 pointer-events-none"
                          style={{ width: `${pctWidth}%` }}
                        />
                        <span className="relative text-[#FF9BAE]">
                          {formatCryptoPrice(lvl.price, currency, usdToBrl)}
                        </span>
                        <span className="relative text-[#E4E4EE]">
                          {formatMoney(lvl.totalQuote, currency, usdToBrl, { decimals: 0 })}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Sell Book (Bids) */}
              <div>
                <div className="flex items-center justify-between text-[11px] text-[#A1A1B5] mb-1.5 pb-1 border-b border-[#1E1E2E]">
                  <span>Venda · {sellEx?.shortName}</span>
                  <span>Volume</span>
                </div>
                <div className="flex flex-col gap-1">
                  {opportunity.sellBook.slice(0, 6).map((lvl, idx) => {
                    const pctWidth = Math.min(100, (lvl.totalQuote / maxBookBidQuote) * 100);
                    const consumedPct = sellConsumedMap.get(lvl.price) ?? 0;
                    return (
                      <div
                        key={`bid-${idx}`}
                        className={`relative overflow-hidden rounded-lg px-2 py-1 flex items-center justify-between text-[11px] font-medium tabular-nums border ${
                          consumedPct > 0 ? 'neon-ring-orange' : 'border-transparent'
                        }`}
                      >
                        <div
                          className="absolute inset-y-0 right-0 bg-[#10F598]/16 pointer-events-none"
                          style={{ width: `${pctWidth}%` }}
                        />
                        <span className="relative text-[#6CFAC0]">
                          {formatCryptoPrice(lvl.price, currency, usdToBrl)}
                        </span>
                        <span className="relative text-[#E4E4EE]">
                          {formatMoney(lvl.totalQuote, currency, usdToBrl, { decimals: 0 })}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
            <div className="text-[11px] text-[#6E6E85] mt-2">
              Níveis destacados em laranja neon são consumidos automaticamente pelo capital informado.
            </div>
          </div>
        </div>

        {/* Sticky Drawer Footer Action */}
        <div className="p-4 border-t border-[#1E1E2E] bg-[#08080E] shrink-0 flex flex-col gap-2">
          <button
            type="button"
            onClick={() => onExecute(opportunity, capitalUsdt)}
            className={`w-full py-3 px-4 rounded-xl text-sm font-bold inline-flex items-center justify-center gap-2 transition-all cursor-pointer whitespace-nowrap ${
              isProfitable
                ? 'cyber-btn-neon'
                : 'bg-[#222232] hover:bg-[#2C2C40] text-[#F5F5FA]'
            }`}
          >
            <Play className="w-4 h-4 fill-current" />
            <span>
              {isProfitable
                ? `Executar com Book Auditado (${formatMoney(audit.netProfitUsdt, currency, usdToBrl, { signed: true })})`
                : 'Executar mesmo com prejuízo estimado'}
            </span>
          </button>
          <div className="text-[11px] text-center text-[#6E6E85]">
            Execução simulada em tempo real usando profundidade do book. Chaves privadas ficam apenas no .env do servidor.
          </div>
        </div>
      </aside>
    </div>
  );
}
