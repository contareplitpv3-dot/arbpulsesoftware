import { useMemo, useState } from 'react';
import type { QuoteCurrency, TelemetryPoint } from '../types/arbitrage';
import { formatMoney, formatPercent } from '../utils/arbitrageEngine';

type ChartMetric = 'spread' | 'profit' | 'liquidity';
type TimeWindow = 30 | 60 | 180;

interface LivePerformanceChartProps {
  points: TelemetryPoint[];
  currency: QuoteCurrency;
  usdToBrl: number;
}

export function LivePerformanceChart({ points, currency, usdToBrl }: LivePerformanceChartProps) {
  const [metric, setMetric] = useState<ChartMetric>('spread');
  const [windowSize, setWindowSize] = useState<TimeWindow>(60);
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  const sliced = useMemo(() => points.slice(-windowSize), [points, windowSize]);

  const series = useMemo(() => {
    return sliced.map((p) => {
      if (metric === 'profit') return p.cumulativeProfitUsdt;
      if (metric === 'liquidity') return p.totalLiquidityUsdt;
      return p.bestSpreadPct;
    });
  }, [sliced, metric]);

  const { minVal, maxVal, latestVal, firstVal, pathD, areaD, svgPoints } = useMemo(() => {
    const W = 720;
    const H = 200;
    const padX = 12;
    const padY = 18;

    if (series.length === 0) {
      return {
        minVal: 0,
        maxVal: 1,
        latestVal: 0,
        firstVal: 0,
        pathD: '',
        areaD: '',
        svgPoints: [] as Array<{ x: number; y: number; val: number; point: TelemetryPoint }>,
      };
    }

    let min = Math.min(...series);
    let max = Math.max(...series);
    if (Math.abs(max - min) < 0.0001) {
      min = min - (metric === 'spread' ? 0.5 : 10);
      max = max + (metric === 'spread' ? 0.5 : 10);
    } else {
      const margin = (max - min) * 0.14;
      min -= margin;
      max += margin;
    }

    const innerW = W - padX * 2;
    const innerH = H - padY * 2;
    const pts = series.map((val, i) => {
      const x = series.length === 1 ? W / 2 : padX + (i / (series.length - 1)) * innerW;
      const y = padY + ((max - val) / (max - min)) * innerH;
      return { x, y, val, point: sliced[i] };
    });

    const linePath = pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');
    const areaPath =
      pts.length > 0
        ? `${linePath} L ${pts[pts.length - 1].x.toFixed(1)} ${H - 2} L ${pts[0].x.toFixed(1)} ${H - 2} Z`
        : '';

    return {
      minVal: min,
      maxVal: max,
      latestVal: series[series.length - 1],
      firstVal: series[0],
      pathD: linePath,
      areaD: areaPath,
      svgPoints: pts,
    };
  }, [series, sliced, metric]);

  const formatValue = (v: number) => {
    if (metric === 'profit') return formatMoney(v, currency, usdToBrl, { signed: true });
    if (metric === 'liquidity') {
      const rate = currency === 'BRL' ? usdToBrl : 1;
      const conv = v * rate;
      const prefix = currency === 'BRL' ? 'R$ ' : '$';
      return conv >= 1000 ? `${prefix}${(conv / 1000).toFixed(1)}k` : `${prefix}${conv.toFixed(0)}`;
    }
    return formatPercent(v);
  };

  const activePoint = hoverIdx !== null && svgPoints[hoverIdx] ? svgPoints[hoverIdx] : null;
  const delta = latestVal - firstVal;
  const displayVal = activePoint ? activePoint.val : latestVal;

  const metricLabel =
    metric === 'spread' ? 'Maior spread ao vivo' : metric === 'profit' ? 'Lucro acumulado' : 'Liquidez imediata';

  return (
    <section
      aria-label="Gráfico de desempenho em tempo real"
      className="cyber-panel rounded-2xl p-5 flex flex-col gap-4 relative overflow-hidden"
    >
      {/* Subtle ambient neon top glow (zero blur filter cost) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-32"
        style={{
          background:
            'radial-gradient(ellipse 55% 100% at 50% 0%, rgba(255, 115, 0, 0.14), transparent 70%)',
        }}
      />

      <div className="relative flex flex-col items-center text-center gap-3.5">
        <div className="flex flex-col items-center min-w-0">
          <div className="flex items-center justify-center gap-2 text-xs text-[#A1A1B5]">
            <span>{metricLabel}</span>
            <span aria-hidden="true">·</span>
            <span>{activePoint ? activePoint.point.label : 'Atualização a cada 1s'}</span>
          </div>
          <div className="flex flex-wrap items-baseline justify-center gap-3 mt-1">
            <span className="tabular-nums text-2xl sm:text-3xl font-bold text-[#F5F5FA] tracking-tight">
              {formatValue(displayVal)}
            </span>
            <span
              className={`tabular-nums text-xs font-semibold ${
                delta >= 0 ? 'neon-text-green' : 'neon-text-red'
              }`}
            >
              {delta >= 0 ? '↑ ' : '↓ '}
              {formatValue(Math.abs(delta))} no período
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-2">
          <div role="tablist" aria-label="Métrica do gráfico" className="flex items-center bg-[#08080E] border border-[#222233] rounded-xl p-1">
            {(
              [
                { id: 'spread', label: 'Spread %' },
                { id: 'profit', label: 'Lucro' },
                { id: 'liquidity', label: 'Liquidez' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                role="tab"
                type="button"
                aria-selected={metric === tab.id}
                onClick={() => setMetric(tab.id)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                  metric === tab.id
                    ? 'cyber-btn-neon'
                    : 'text-[#A1A1B5] hover:text-[#F5F5FA]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="flex items-center bg-[#08080E] border border-[#222233] rounded-xl p-1">
            {(
              [
                { id: 30, label: '30s' },
                { id: 60, label: '1m' },
                { id: 180, label: '3m' },
              ] as const
            ).map((w) => (
              <button
                key={w.id}
                type="button"
                onClick={() => setWindowSize(w.id)}
                className={`px-2.5 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  windowSize === w.id
                    ? 'bg-[#1D1D2B] text-[#F5F5FA] border border-[#FF6B00]/35'
                    : 'text-[#6E6E85] hover:text-[#F5F5FA] border border-transparent'
                }`}
              >
                {w.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="relative w-full h-[200px] select-none">
        {svgPoints.length < 2 ? (
          <div className="h-full w-full flex items-center justify-center text-xs text-[#6E6E85]">
            Coletando ticks em tempo real das corretoras...
          </div>
        ) : (
          <svg
            viewBox="0 0 720 200"
            preserveAspectRatio="none"
            className="w-full h-full overflow-visible"
            onMouseLeave={() => setHoverIdx(null)}
            onMouseMove={(e) => {
              const rect = e.currentTarget.getBoundingClientRect();
              const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
              const idx = Math.round(ratio * (svgPoints.length - 1));
              setHoverIdx(idx);
            }}
          >
            <defs>
              <linearGradient id="arbpulseOrangeGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#FF7300" stopOpacity="0.34" />
                <stop offset="65%" stopColor="#FF6B00" stopOpacity="0.06" />
                <stop offset="100%" stopColor="#FF6B00" stopOpacity="0.0" />
              </linearGradient>
            </defs>

            {/* Subtle futuristic horizontal reference lines */}
            {[0.25, 0.5, 0.75].map((ratio) => {
              const y = 18 + ratio * (200 - 36);
              return (
                <line
                  key={ratio}
                  x1="12"
                  x2="708"
                  y1={y}
                  y2={y}
                  stroke="#1E1E2E"
                  strokeDasharray="3 6"
                  strokeWidth="1"
                />
              );
            })}

            <path d={areaD} fill="url(#arbpulseOrangeGrad)" />
            {/* Layered neon glow stroke (ultra-fast rendering) */}
            <path
              d={pathD}
              fill="none"
              stroke="rgba(255, 115, 0, 0.28)"
              strokeWidth="7"
              strokeLinejoin="round"
              strokeLinecap="round"
              vectorEffect="non-scaling-stroke"
            />
            <path
              d={pathD}
              fill="none"
              stroke="#FF8A2B"
              strokeWidth="2.3"
              strokeLinejoin="round"
              strokeLinecap="round"
              vectorEffect="non-scaling-stroke"
            />

            {/* Hover crosshair */}
            {activePoint && (
              <>
                <line
                  x1={activePoint.x}
                  x2={activePoint.x}
                  y1={10}
                  y2={198}
                  stroke="rgba(255, 115, 0, 0.45)"
                  strokeWidth="1"
                  strokeDasharray="3 3"
                  vectorEffect="non-scaling-stroke"
                />
                <circle
                  cx={activePoint.x}
                  cy={activePoint.y}
                  r="9"
                  fill="rgba(255, 115, 0, 0.28)"
                />
                <circle
                  cx={activePoint.x}
                  cy={activePoint.y}
                  r="4.5"
                  fill="#FF8A2B"
                  stroke="#06060A"
                  strokeWidth="2"
                />
              </>
            )}

            {/* Latest live point neon halo */}
            {!activePoint && svgPoints.length > 0 && (
              <>
                <circle
                  cx={svgPoints[svgPoints.length - 1].x}
                  cy={svgPoints[svgPoints.length - 1].y}
                  r="9"
                  fill="rgba(255, 115, 0, 0.3)"
                />
                <circle
                  cx={svgPoints[svgPoints.length - 1].x}
                  cy={svgPoints[svgPoints.length - 1].y}
                  r="4"
                  fill="#FF8A2B"
                  stroke="#06060A"
                  strokeWidth="1.5"
                />
              </>
            )}
          </svg>
        )}

        {svgPoints.length >= 2 && (
          <div className="pointer-events-none absolute top-0 right-2 flex flex-col justify-between h-full py-3 text-[11px] font-medium tabular-nums text-[#6E6E85] text-right">
            <span>{formatValue(maxVal)}</span>
            <span>{formatValue(minVal)}</span>
          </div>
        )}
      </div>
    </section>
  );
}
