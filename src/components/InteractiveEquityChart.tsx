import React, { useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowDownRight, ArrowUpRight, Clock, LogIn, LogOut, Sparkles } from 'lucide-react';
import { EquityPoint, TimeframeFilter, Trade } from '../types/trade';
import {
  formatCurrency,
  formatDateTime,
  formatDuration,
  formatPrice,
  formatShortDate,
} from '../utils/tradeAnalytics';
import {
  InteractiveGlassCard,
  TypewriterText,
  useContainerWidth,
} from './MotionPrimitives';

type ChartMetricMode = 'equity' | 'pnl' | 'drawdown';

interface InteractiveEquityChartProps {
  points: EquityPoint[];
  startingBalance: number;
  timeframe: TimeframeFilter;
  onTimeframeChange: (tf: TimeframeFilter) => void;
  onSelectTrade: (trade: Trade) => void;
}

const TIMEFRAMES: TimeframeFilter[] = ['7D', '30D', '90D', '1Y', 'ALL'];

export const InteractiveEquityChart: React.FC<InteractiveEquityChartProps> = ({
  points,
  startingBalance,
  timeframe,
  onTimeframeChange,
  onSelectTrade,
}) => {
  const [metricMode, setMetricMode] = useState<ChartMetricMode>('equity');
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);
  const { ref: chartBoxRef, width: chartBoxWidth } = useContainerWidth<HTMLDivElement>();

  const width = 940;
  const height = 310;
  const padLeft = 62;
  const padRight = 22;
  const padTop = 28;
  const padBottom = 42;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const { coords, minVal, maxVal, yTicks, smoothPath, areaPath, zeroY } = useMemo(() => {
    if (points.length === 0) {
      return {
        coords: [] as Array<{ x: number; y: number; value: number; point: EquityPoint }>,
        minVal: 0,
        maxVal: 100,
        yTicks: [0, 50, 100],
        smoothPath: '',
        areaPath: '',
        zeroY: padTop + plotH,
      };
    }

    const values = points.map((p) => {
      if (metricMode === 'equity') return p.equity;
      if (metricMode === 'pnl') return p.cumulativePnl;
      return -p.drawdownPct;
    });

    const rawMin = Math.min(...values, metricMode === 'equity' ? startingBalance : 0);
    const rawMax = Math.max(...values, metricMode === 'equity' ? startingBalance : 0);
    const range = Math.max(1, rawMax - rawMin);
    const minV = rawMin - range * 0.14;
    const maxV = rawMax + range * 0.14;

    const getY = (val: number) =>
      padTop + plotH - ((val - minV) / (maxV - minV)) * plotH;

    const mapped = points.map((point, idx) => {
      const value = values[idx];
      const x =
        points.length === 1
          ? padLeft + plotW / 2
          : padLeft + (idx / (points.length - 1)) * plotW;
      const y = getY(value);
      return { x, y, value, point };
    });

    let pathD = '';
    if (mapped.length === 1) {
      pathD = `M ${mapped[0].x} ${mapped[0].y}`;
    } else {
      pathD = `M ${mapped[0].x.toFixed(1)} ${mapped[0].y.toFixed(1)}`;
      for (let i = 0; i < mapped.length - 1; i++) {
        const p0 = mapped[i];
        const p1 = mapped[i + 1];
        const cpX = (p0.x + p1.x) / 2;
        pathD += ` C ${cpX.toFixed(1)} ${p0.y.toFixed(1)}, ${cpX.toFixed(1)} ${p1.y.toFixed(1)}, ${p1.x.toFixed(1)} ${p1.y.toFixed(1)}`;
      }
    }

    const bottomY = padTop + plotH;
    const areaD =
      mapped.length > 1
        ? `${pathD} L ${mapped[mapped.length - 1].x.toFixed(1)} ${bottomY} L ${mapped[0].x.toFixed(1)} ${bottomY} Z`
        : '';

    const ticks: number[] = [];
    for (let i = 0; i <= 4; i++) {
      ticks.push(minV + ((maxV - minV) * i) / 4);
    }

    const baselineValue = metricMode === 'equity' ? startingBalance : 0;
    const baselineY = Math.max(padTop, Math.min(bottomY, getY(baselineValue)));

    return {
      coords: mapped,
      minVal: minV,
      maxVal: maxV,
      yTicks: ticks,
      smoothPath: pathD,
      areaPath: areaD,
      zeroY: baselineY,
    };
  }, [points, metricMode, startingBalance, plotW, plotH]);

  const hoveredNode = hoveredIdx !== null ? coords[hoveredIdx] : null;

  const handlePointerMove = (clientX: number) => {
    if (!svgRef.current || coords.length === 0) return;
    const rect = svgRef.current.getBoundingClientRect();
    const relX = ((clientX - rect.left) / rect.width) * width;
    let closest = 0;
    let minDist = Infinity;
    for (let i = 0; i < coords.length; i++) {
      const dist = Math.abs(coords[i].x - relX);
      if (dist < minDist) {
        minDist = dist;
        closest = i;
      }
    }
    setHoveredIdx(closest);
  };

  const formatYLabel = (v: number) => {
    if (metricMode === 'drawdown') return `${v.toFixed(1)}%`;
    if (Math.abs(v) >= 1000) return `$${(v / 1000).toFixed(1)}k`;
    return `$${v.toFixed(0)}`;
  };

  const isNegativeChart = metricMode === 'drawdown';
  const pillCenterX = hoveredNode
    ? Math.max(padLeft + 28, Math.min(width - padRight - 28, hoveredNode.x))
    : 0;

  const effectiveChartW = chartBoxWidth || 640;
  const popoverW = Math.min(264, Math.max(200, effectiveChartW - 16));
  const hoveredDotPx = hoveredNode ? (hoveredNode.x / width) * effectiveChartW : 0;
  let tooltipLeft = hoveredDotPx + 14;
  if (hoveredDotPx + 14 + popoverW > effectiveChartW - 8) {
    tooltipLeft = hoveredDotPx - 14 - popoverW;
  }
  tooltipLeft = Math.max(8, Math.min(effectiveChartW - popoverW - 8, tooltipLeft));

  return (
    <InteractiveGlassCard order={4} className="rounded-2xl p-4 sm:p-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 mb-5">
        <div>
          <h2 className="text-base sm:text-lg font-display font-semibold text-white">
            <TypewriterText
              text="Portfolio & Execution Progression"
              speedMs={20}
              delayMs={120}
            />
          </h2>
          <p className="mt-0.5 text-xs text-zinc-400">
            Hover any execution node to inspect entry/exit timestamps, prices, and trade P&amp;L
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center p-1 rounded-lg bg-white/[0.04] border border-white/[0.07]">
            {(
              [
                { id: 'equity', label: 'Equity' },
                { id: 'pnl', label: 'Cum. P&L' },
                { id: 'drawdown', label: 'Drawdown' },
              ] as const
            ).map((m) => (
              <motion.button
                key={m.id}
                type="button"
                onClick={() => setMetricMode(m.id)}
                whileTap={{ scale: 0.93 }}
                className={`relative px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  metricMode === m.id ? 'text-white' : 'text-zinc-400 hover:text-white'
                }`}
              >
                {metricMode === m.id && (
                  <motion.span
                    layoutId="analyticsModePill"
                    transition={{ type: 'spring', stiffness: 460, damping: 32 }}
                    className="absolute inset-0 rounded-md bg-white/[0.12]"
                  />
                )}
                <span className="relative z-10">{m.label}</span>
              </motion.button>
            ))}
          </div>

          <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-white/[0.04] border border-white/[0.07]">
            {TIMEFRAMES.map((tf) => (
              <motion.button
                key={tf}
                type="button"
                onClick={() => onTimeframeChange(tf)}
                whileTap={{ scale: 0.93 }}
                className={`relative px-2.5 py-1 text-xs font-mono rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  timeframe === tf
                    ? 'text-zinc-950 font-semibold'
                    : 'text-zinc-400 hover:text-white'
                }`}
              >
                {timeframe === tf && (
                  <motion.span
                    layoutId="analyticsTfPill"
                    transition={{ type: 'spring', stiffness: 460, damping: 32 }}
                    className="absolute inset-0 rounded-md bg-white"
                  />
                )}
                <span className="relative z-10">{tf}</span>
              </motion.button>
            ))}
          </div>
        </div>
      </div>

      <AnimatePresence>
        {hoveredNode && (
          <motion.div
            key={hoveredNode.point.trade.id}
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.14 }}
            className="mb-4 flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 rounded-xl glass-tile text-xs"
          >
            <div className="flex flex-wrap items-center gap-3 font-mono">
              <span className="font-display font-semibold text-white">
                {hoveredNode.point.trade.symbol}
              </span>
              <span
                className={
                  hoveredNode.point.trade.side === 'LONG'
                    ? 'text-emerald-400'
                    : 'text-amber-400'
                }
              >
                {hoveredNode.point.trade.side}
              </span>
              <span className="text-zinc-600" aria-hidden="true">·</span>
              <span className="text-zinc-300">
                In {formatDateTime(hoveredNode.point.trade.entryTime)} @ $
                {formatPrice(hoveredNode.point.trade.entryPrice)}
              </span>
              <span className="text-zinc-600" aria-hidden="true">→</span>
              <span className="text-zinc-300">
                Out {formatDateTime(hoveredNode.point.trade.exitTime)} @ $
                {formatPrice(hoveredNode.point.trade.exitPrice)}
              </span>
            </div>
            <div className="flex items-center gap-3 font-mono">
              <span className="text-zinc-400">{hoveredNode.point.trade.setup}</span>
              <span
                className={`font-semibold ${
                  hoveredNode.point.trade.pnl >= 0 ? 'text-emerald-400' : 'text-rose-400'
                }`}
              >
                {formatCurrency(hoveredNode.point.trade.pnl, true)} (
                {hoveredNode.point.trade.rMultiple >= 0 ? '+' : ''}
                {hoveredNode.point.trade.rMultiple.toFixed(2)}R)
              </span>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {coords.length === 0 ? (
        <div className="h-[260px] flex flex-col items-center justify-center text-center border border-dashed border-white/10 rounded-xl">
          <Sparkles className="w-6 h-6 text-zinc-500 mb-2" />
          <p className="text-sm font-medium text-zinc-300">
            No trades in this timeframe yet
          </p>
        </div>
      ) : (
        <div ref={chartBoxRef} className="relative w-full select-none">
          <svg
            ref={svgRef}
            viewBox={`0 0 ${width} ${height}`}
            className="w-full h-[240px] sm:h-[300px] overflow-visible cursor-crosshair touch-pan-y"
            onMouseMove={(e) => handlePointerMove(e.clientX)}
            onTouchStart={(e) => {
              if (e.touches[0]) handlePointerMove(e.touches[0].clientX);
            }}
            onTouchMove={(e) => {
              if (e.touches[0]) handlePointerMove(e.touches[0].clientX);
            }}
            onMouseLeave={() => setHoveredIdx(null)}
            onClick={() => {
              if (hoveredNode) onSelectTrade(hoveredNode.point.trade);
            }}
          >
            <defs>
              <linearGradient id="glassSilverFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.16" />
                <stop offset="70%" stopColor="#71717A" stopOpacity="0.03" />
                <stop offset="100%" stopColor="#09090B" stopOpacity="0" />
              </linearGradient>
              <linearGradient id="glassRedFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#F43F5E" stopOpacity="0.22" />
                <stop offset="100%" stopColor="#09090B" stopOpacity="0" />
              </linearGradient>
            </defs>

            {yTicks.map((tick, idx) => {
              const y =
                padTop + plotH - ((tick - minVal) / Math.max(1, maxVal - minVal)) * plotH;
              return (
                <g key={idx}>
                  <line
                    x1={padLeft}
                    y1={y}
                    x2={width - padRight}
                    y2={y}
                    stroke="rgba(255,255,255,0.05)"
                    strokeWidth="1"
                  />
                  <text
                    x={padLeft - 12}
                    y={y + 4}
                    textAnchor="end"
                    className="fill-zinc-500 text-[11px] font-mono"
                  >
                    {formatYLabel(tick)}
                  </text>
                </g>
              );
            })}

            <line
              x1={padLeft}
              y1={zeroY}
              x2={width - padRight}
              y2={zeroY}
              stroke="rgba(255,255,255,0.12)"
              strokeDasharray="4 4"
              strokeWidth="1"
            />

            {areaPath && (
              <motion.path
                key={`aarea-${metricMode}-${timeframe}-${coords.length}`}
                d={areaPath}
                fill={isNegativeChart ? 'url(#glassRedFill)' : 'url(#glassSilverFill)'}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ duration: 0.8, delay: 0.3 }}
              />
            )}

            <motion.path
              key={`aline-${metricMode}-${timeframe}-${coords.length}`}
              d={smoothPath}
              fill="none"
              stroke={isNegativeChart ? '#FB7185' : '#D4D4D8'}
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              initial={{ pathLength: 0, opacity: 0.3 }}
              animate={{ pathLength: 1, opacity: 1 }}
              transition={{ duration: 1.15, ease: [0.22, 1, 0.36, 1] }}
            />

            {coords.map((c, idx) => {
              const step = Math.max(1, Math.floor(coords.length / 8));
              if (idx % step !== 0 && idx !== coords.length - 1) return null;
              if (hoveredNode && Math.abs(c.x - pillCenterX) < 52) return null;
              return (
                <text
                  key={c.point.trade.id}
                  x={c.x}
                  y={height - 10}
                  textAnchor="middle"
                  className="fill-zinc-500 text-[10px] sm:text-[11px] font-mono"
                >
                  {formatShortDate(c.point.trade.exitTime)}
                </text>
              );
            })}

            <AnimatePresence>
              {hoveredNode && (
                <motion.g
                  key="analytics-crosshair"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.14 }}
                >
                  <line
                    x1={hoveredNode.x}
                    y1={padTop}
                    x2={hoveredNode.x}
                    y2={padTop + plotH + 4}
                    stroke="rgba(255,255,255,0.7)"
                    strokeWidth="1.2"
                  />
                  <rect
                    x={pillCenterX - 28}
                    y={height - 25}
                    width="56"
                    height="22"
                    rx="11"
                    fill="#FFFFFF"
                  />
                  <text
                    x={pillCenterX}
                    y={height - 10.5}
                    textAnchor="middle"
                    className="fill-zinc-950 text-[10px] sm:text-[11px] font-mono font-semibold"
                  >
                    {formatShortDate(hoveredNode.point.trade.exitTime)}
                  </text>
                </motion.g>
              )}
            </AnimatePresence>

            {coords.map((c, idx) => {
              const isHovered = hoveredIdx === idx;
              const isWin = c.point.trade.pnl >= 0;
              return (
                <g key={c.point.trade.id}>
                  {isHovered && (
                    <motion.circle
                      cx={c.x}
                      cy={c.y}
                      r={10}
                      initial={{ scale: 0.6, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      fill={isWin ? 'rgba(52, 211, 153, 0.25)' : 'rgba(251, 113, 133, 0.25)'}
                    />
                  )}
                  <motion.circle
                    cx={c.x}
                    cy={c.y}
                    r={isHovered ? 5 : 2.8}
                    initial={{ scale: 0, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    transition={{ delay: 0.45 + idx * 0.025, duration: 0.25 }}
                    fill={isHovered ? '#FFFFFF' : isWin ? '#34D399' : '#FB7185'}
                    stroke="#09090B"
                    strokeWidth={1.4}
                  />
                </g>
              );
            })}
          </svg>

          <AnimatePresence>
            {hoveredNode && (
              <div
                className="pointer-events-none absolute top-2 z-30 transition-[left] duration-100 ease-out"
                style={{
                  left: `${tooltipLeft}px`,
                  width: `${popoverW}px`,
                }}
              >
                <motion.div
                  initial={{ opacity: 0, y: 6, scale: 0.96 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 4, scale: 0.96 }}
                  transition={{ duration: 0.15 }}
                  className="glass-popover rounded-xl p-3.5"
                >
                  <div className="flex items-center justify-between gap-2 pb-2 border-b border-white/10">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="text-xs font-display font-semibold text-white truncate">
                        {hoveredNode.point.trade.symbol}
                      </span>
                      <span
                        className={`text-[10px] font-mono shrink-0 ${
                          hoveredNode.point.trade.side === 'LONG'
                            ? 'text-emerald-400'
                            : 'text-amber-400'
                        }`}
                      >
                        {hoveredNode.point.trade.side}
                      </span>
                    </div>
                    <span
                      className={`inline-flex items-center gap-0.5 text-xs font-mono font-semibold shrink-0 ${
                        hoveredNode.point.trade.pnl >= 0
                          ? 'text-emerald-400'
                          : 'text-rose-400'
                      }`}
                    >
                      {hoveredNode.point.trade.pnl >= 0 ? (
                        <ArrowUpRight className="w-3.5 h-3.5" />
                      ) : (
                        <ArrowDownRight className="w-3.5 h-3.5" />
                      )}
                      {formatCurrency(hoveredNode.point.trade.pnl, true)}
                    </span>
                  </div>

                  <div className="mt-2 space-y-1.5 text-[11px] font-mono text-zinc-300">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-zinc-400 shrink-0">
                        <LogIn className="w-3 h-3 text-emerald-400" />
                        Entry
                      </span>
                      <span className="truncate">
                        {formatDateTime(hoveredNode.point.trade.entryTime)} · $
                        {formatPrice(hoveredNode.point.trade.entryPrice)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-zinc-400 shrink-0">
                        <LogOut className="w-3 h-3 text-rose-400" />
                        Exit
                      </span>
                      <span className="truncate">
                        {formatDateTime(hoveredNode.point.trade.exitTime)} · $
                        {formatPrice(hoveredNode.point.trade.exitPrice)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between pt-1.5 border-t border-white/[0.08] text-zinc-400">
                      <span className="inline-flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        {formatDuration(hoveredNode.point.durationMinutes)}
                      </span>
                      <span>
                        {hoveredNode.point.trade.rMultiple >= 0 ? '+' : ''}
                        {hoveredNode.point.trade.rMultiple.toFixed(2)}R · Eq{' '}
                        {formatCurrency(hoveredNode.point.equity)}
                      </span>
                    </div>
                  </div>
                </motion.div>
              </div>
            )}
          </AnimatePresence>
        </div>
      )}
    </InteractiveGlassCard>
  );
};
