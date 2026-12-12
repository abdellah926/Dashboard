import React, { useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowDownRight,
  ArrowUpRight,
  Clock,
  Info,
  LogIn,
  LogOut,
} from 'lucide-react';
import { DashboardMetrics, TimeframeFilter, Trade } from '../types/trade';
import {
  formatCurrency,
  formatDateTime,
  formatDuration,
  formatPrice,
  formatShortDate,
} from '../utils/tradeAnalytics';
import {
  AnimatedNumber,
  InteractiveGlassCard,
  ProgressRing,
  TypewriterText,
  useContainerWidth,
} from './MotionPrimitives';

interface DarkGlassOverviewProps {
  metrics: DashboardMetrics;
  startingBalance: number;
  trades: Trade[];
  timeframe: TimeframeFilter;
  onTimeframeChange: (tf: TimeframeFilter) => void;
  onSelectTrade: (trade: Trade) => void;
  onOpenJournal: () => void;
}

const TIMEFRAMES: TimeframeFilter[] = ['7D', '30D', '90D', '1Y', 'ALL'];

export const DarkGlassOverview: React.FC<DarkGlassOverviewProps> = ({
  metrics,
  startingBalance,
  trades,
  timeframe,
  onTimeframeChange,
  onSelectTrade,
  onOpenJournal,
}) => {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const [mgmtTab, setMgmtTab] = useState<'status' | 'setups' | 'assets'>('status');
  const [hoveredBarIdx, setHoveredBarIdx] = useState<number | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);
  const { ref: chartBoxRef, width: chartBoxWidth } = useContainerWidth<HTMLDivElement>();

  const width = 940;
  const height = 270;
  const padLeft = 48;
  const padRight = 18;
  const padTop = 22;
  const padBottom = 42;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const points = metrics.equityCurve;

  const { coords, minVal, maxVal, yTicks, linePath, areaPath } = useMemo(() => {
    if (points.length === 0) {
      return {
        coords: [] as Array<{ x: number; y: number; point: (typeof points)[0] }>,
        minVal: 0,
        maxVal: 100,
        yTicks: [0, 50, 100],
        linePath: '',
        areaPath: '',
      };
    }

    const values = points.map((p) => p.equity);
    const rawMin = Math.min(...values, startingBalance);
    const rawMax = Math.max(...values, startingBalance);
    const span = Math.max(1, rawMax - rawMin);
    const minV = Math.max(0, rawMin - span * 0.16);
    const maxV = rawMax + span * 0.14;

    const getY = (val: number) =>
      padTop + plotH - ((val - minV) / Math.max(1, maxV - minV)) * plotH;

    const mapped = points.map((point, idx) => {
      const x =
        points.length === 1
          ? padLeft + plotW / 2
          : padLeft + (idx / (points.length - 1)) * plotW;
      const y = getY(point.equity);
      return { x, y, point };
    });

    let pathD = '';
    if (mapped.length === 1) {
      pathD = `M ${mapped[0].x} ${mapped[0].y}`;
    } else {
      pathD = `M ${mapped[0].x.toFixed(1)} ${mapped[0].y.toFixed(1)}`;
      for (let i = 0; i < mapped.length - 1; i++) {
        const p0 = mapped[i];
        const p1 = mapped[i + 1];
        const cx = (p0.x + p1.x) / 2;
        pathD += ` C ${cx.toFixed(1)} ${p0.y.toFixed(1)}, ${cx.toFixed(1)} ${p1.y.toFixed(1)}, ${p1.x.toFixed(1)} ${p1.y.toFixed(1)}`;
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

    return {
      coords: mapped,
      minVal: minV,
      maxVal: maxV,
      yTicks: ticks,
      linePath: pathD,
      areaPath: areaD,
    };
  }, [points, startingBalance, plotW, plotH]);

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

  const recentSorted = useMemo(
    () =>
      [...trades].sort(
        (a, b) => new Date(b.exitTime).getTime() - new Date(a.exitTime).getTime()
      ),
    [trades]
  );

  const barSeries = useMemo(() => {
    const slice = [...points].slice(-12);
    const maxAbs = Math.max(1, ...slice.map((p) => Math.abs(p.trade.pnl)));
    return slice.map((p) => ({
      point: p,
      heightPct: Math.max(18, Math.round((Math.abs(p.trade.pnl) / maxAbs) * 100)),
    }));
  }, [points]);

  const isPositiveNet = metrics.netPnl >= 0;
  const returnGaugePct = Math.min(100, Math.max(12, Math.abs(metrics.returnPct) * 2.2));

  // Clamp white X-axis pill strictly inside SVG plot bounds
  const pillCenterX = hoveredNode
    ? Math.max(padLeft + 28, Math.min(width - padRight - 28, hoveredNode.x))
    : 0;

  // Dynamic pixel-based tooltip positioning so card flips cleanly left/right near edges & never clips
  const effectiveChartW = chartBoxWidth || 640;
  const popoverW = Math.min(260, Math.max(200, effectiveChartW - 16));
  const hoveredDotPx = hoveredNode ? (hoveredNode.x / width) * effectiveChartW : 0;
  let tooltipLeft = hoveredDotPx + 14;
  if (hoveredDotPx + 14 + popoverW > effectiveChartW - 8) {
    tooltipLeft = hoveredDotPx - 14 - popoverW;
  }
  tooltipLeft = Math.max(8, Math.min(effectiveChartW - popoverW - 8, tooltipLeft));

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* Row 1: 3 Sleek Dark-Glass KPI Cards (Zero Cramping Across Phone, Tablet & Desktop) */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5 sm:gap-4 items-stretch">
        {/* Card 1: Net P&L */}
        <InteractiveGlassCard
          order={0}
          className="rounded-2xl p-4 sm:p-5 flex flex-col justify-between h-full"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <TypewriterText
                text="Net P&L"
                speedMs={26}
                delayMs={40}
                className="text-xs font-medium text-zinc-400 block"
              />
              <span
                className={`mt-1 inline-flex items-center gap-1 text-xs font-mono font-medium ${
                  isPositiveNet ? 'text-emerald-400' : 'text-rose-400'
                }`}
              >
                {isPositiveNet ? (
                  <ArrowUpRight className="w-3.5 h-3.5" />
                ) : (
                  <ArrowDownRight className="w-3.5 h-3.5" />
                )}
                <AnimatedNumber
                  value={metrics.returnPct}
                  durationMs={1000}
                  delayMs={80}
                  formatter={(v) => `${v >= 0 ? '+' : ''}${v.toFixed(1)}%`}
                />
              </span>
            </div>

            <ProgressRing
              percentage={returnGaugePct}
              size={44}
              strokeWidth={3.5}
              color={isPositiveNet ? '#34D399' : '#FB7185'}
              delay={0.14}
              label={
                <span className="text-[10px] font-mono font-semibold text-zinc-200">
                  {metrics.totalTrades}t
                </span>
              }
            />
          </div>

          <div className="mt-4 pt-1">
            <AnimatedNumber
              value={metrics.netPnl}
              durationMs={1150}
              delayMs={60}
              formatter={(v) => formatCurrency(v, true)}
              className="text-xl sm:text-2xl font-display font-semibold font-mono text-white tracking-tight block truncate"
            />
            <div className="mt-1 text-[11px] font-mono text-emerald-400 truncate">
              +
              <AnimatedNumber
                value={metrics.winningTrades}
                durationMs={800}
                delayMs={120}
                formatter={(v) => `${Math.round(v)}`}
              />{' '}
              wins
              <span className="text-zinc-500 ml-1">
                vs{' '}
                <AnimatedNumber
                  value={metrics.losingTrades}
                  durationMs={800}
                  delayMs={140}
                  formatter={(v) => `${Math.round(v)}`}
                />{' '}
                losses
              </span>
            </div>
          </div>
        </InteractiveGlassCard>

        {/* Card 2: Win Rate */}
        <InteractiveGlassCard
          order={1}
          className="rounded-2xl p-4 sm:p-5 flex flex-col justify-between h-full"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <TypewriterText
                text="Win Rate"
                speedMs={26}
                delayMs={100}
                className="text-xs font-medium text-zinc-400 block"
              />
              <span className="mt-1 inline-flex items-center gap-1 text-xs font-mono font-medium text-emerald-400">
                <ArrowUpRight className="w-3.5 h-3.5" />
                <AnimatedNumber
                  value={metrics.avgRMultiple}
                  durationMs={950}
                  delayMs={140}
                  formatter={(v) => `${v >= 0 ? '+' : ''}${v.toFixed(2)}R avg`}
                />
              </span>
            </div>

            <ProgressRing
              percentage={metrics.winRate}
              size={44}
              strokeWidth={3.5}
              color="#34D399"
              delay={0.22}
              label={
                <span className="text-[10px] font-mono font-semibold text-emerald-300">
                  <AnimatedNumber
                    value={metrics.winRate}
                    durationMs={1050}
                    delayMs={140}
                    formatter={(v) => `${Math.round(v)}%`}
                  />
                </span>
              }
            />
          </div>

          <div className="mt-4 pt-1">
            <AnimatedNumber
              value={metrics.winRate}
              durationMs={1100}
              delayMs={120}
              formatter={(v) => `${v.toFixed(1)}%`}
              className="text-xl sm:text-2xl font-display font-semibold font-mono text-white tracking-tight block truncate"
            />
            <div className="mt-1 text-[11px] font-mono text-emerald-400 truncate">
              PF{' '}
              <AnimatedNumber
                value={metrics.profitFactor}
                durationMs={950}
                delayMs={180}
                formatter={(v) => v.toFixed(2)}
              />
              <span className="text-zinc-500 ml-1">profit factor</span>
            </div>
          </div>
        </InteractiveGlassCard>

        {/* Card 3: Trader Progress */}
        <InteractiveGlassCard
          order={2}
          className="rounded-2xl p-4 sm:p-5 flex flex-col justify-between h-full"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-400">
                <TypewriterText
                  text="Trader Progress"
                  speedMs={24}
                  delayMs={160}
                />
                <Info className="w-3.5 h-3.5 text-zinc-500 shrink-0" />
              </span>
              <span className="mt-1 inline-flex items-center gap-1 text-xs font-mono font-medium text-rose-400 block">
                <ArrowDownRight className="w-3.5 h-3.5" />
                <AnimatedNumber
                  value={metrics.maxDrawdownPct}
                  durationMs={950}
                  delayMs={200}
                  formatter={(v) => `-${v.toFixed(1)}% DD`}
                />
              </span>
            </div>

            <ProgressRing
              percentage={metrics.progressionScore}
              size={44}
              strokeWidth={3.5}
              color="#F4F4F5"
              delay={0.3}
              label={
                <span className="text-[10px] font-mono font-semibold text-white">
                  <AnimatedNumber
                    value={metrics.progressionScore}
                    durationMs={1100}
                    delayMs={200}
                    formatter={(v) => `${Math.round(v)}`}
                  />
                </span>
              }
            />
          </div>

          <div className="mt-4 pt-1">
            <div className="text-xl sm:text-2xl font-display font-semibold font-mono text-white tracking-tight truncate">
              <AnimatedNumber
                value={metrics.progressionScore}
                durationMs={1150}
                delayMs={160}
                formatter={(v) => `${Math.round(v)}`}
              />
              /100
            </div>
            <div className="mt-1 text-[11px] font-mono text-emerald-400 truncate">
              <AnimatedNumber
                value={metrics.expectancy}
                durationMs={1050}
                delayMs={200}
                formatter={(v) => formatCurrency(v, true)}
              />
              <span className="text-zinc-500 ml-1">expectancy / trade</span>
            </div>
          </div>
        </InteractiveGlassCard>
      </div>

      {/* Row 2: Main Focal Chart — Equity over Time (Unobstructed Curve + Non-Overlapping Hover Tooltip) */}
      <InteractiveGlassCard order={3} className="rounded-2xl p-4 sm:p-6">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 sm:gap-4 mb-4">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-xs text-zinc-400">
              <TypewriterText text="Equity over Time" speedMs={24} delayMs={180} />
              <Info className="w-3.5 h-3.5 text-zinc-500 shrink-0" />
            </div>
            <div className="mt-1 text-2xl sm:text-[32px] font-display font-semibold font-mono text-white tracking-tight truncate">
              <AnimatedNumber
                value={metrics.currentBalance}
                durationMs={1250}
                delayMs={140}
                formatter={(v) => formatCurrency(v)}
              />
            </div>
          </div>

          <div className="flex flex-col sm:items-end gap-2">
            <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-white/[0.04] border border-white/[0.07] self-start sm:self-end">
              {TIMEFRAMES.map((tf) => {
                const isSelected = timeframe === tf;
                return (
                  <motion.button
                    key={tf}
                    type="button"
                    onClick={() => onTimeframeChange(tf)}
                    whileTap={{ scale: 0.92 }}
                    className={`relative px-2.5 py-1 text-[11px] font-mono rounded-md transition-colors cursor-pointer ${
                      isSelected
                        ? 'text-zinc-950 font-semibold'
                        : 'text-zinc-400 hover:text-white'
                    }`}
                  >
                    {isSelected && (
                      <motion.span
                        layoutId="overviewTimeframePill"
                        transition={{ type: 'spring', stiffness: 460, damping: 32 }}
                        className="absolute inset-0 rounded-md bg-white"
                      />
                    )}
                    <span className="relative z-10">{tf}</span>
                  </motion.button>
                );
              })}
            </div>
            <span
              className={`inline-flex items-center gap-1 text-xs font-mono ${
                isPositiveNet ? 'text-emerald-400' : 'text-rose-400'
              }`}
            >
              {isPositiveNet ? '▲' : '▼'}{' '}
              <AnimatedNumber
                value={Math.abs(metrics.returnPct)}
                durationMs={1000}
                delayMs={200}
                formatter={(v) => `${v.toFixed(1)}%`}
              />
              <span className="text-zinc-500 ml-0.5">vs starting balance</span>
            </span>
          </div>
        </div>

        {/* SVG Monochrome-Glass Curve — Crosshair & Details Card Show Cleanly Only on Hover */}
        {coords.length === 0 ? (
          <div className="h-[220px] flex items-center justify-center text-xs text-zinc-500 border border-dashed border-white/10 rounded-xl">
            No executions in this timeframe. Scan a QR code or log a trade.
          </div>
        ) : (
          <div ref={chartBoxRef} className="relative w-full select-none">
            <svg
              ref={svgRef}
              viewBox={`0 0 ${width} ${height}`}
              className="w-full h-[210px] sm:h-[260px] overflow-visible cursor-crosshair touch-pan-y"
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
                <linearGradient id="glassAreaGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.16" />
                  <stop offset="65%" stopColor="#A1A1AA" stopOpacity="0.04" />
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
                      x={padLeft - 8}
                      y={y + 4}
                      textAnchor="end"
                      className="fill-zinc-500 text-[10px] sm:text-[11px] font-mono"
                    >
                      ${(tick / 1000).toFixed(0)}k
                    </text>
                  </g>
                );
              })}

              {areaPath && (
                <motion.path
                  key={`area-${timeframe}-${coords.length}`}
                  d={areaPath}
                  fill="url(#glassAreaGrad)"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ duration: 0.9, delay: 0.3 }}
                />
              )}

              <motion.path
                key={`line-${timeframe}-${coords.length}`}
                d={linePath}
                fill="none"
                stroke="#D4D4D8"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                initial={{ pathLength: 0, opacity: 0.35 }}
                animate={{ pathLength: 1, opacity: 1 }}
                transition={{ duration: 1.15, ease: [0.22, 1, 0.36, 1] }}
              />

              {coords.map((c, idx) => {
                const step = Math.max(1, Math.floor(coords.length / 6));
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
                    key="hover-crosshair"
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
                      stroke="rgba(255,255,255,0.65)"
                      strokeWidth="1.2"
                    />
                    <motion.circle
                      cx={hoveredNode.x}
                      cy={hoveredNode.y}
                      r={10}
                      animate={{ r: [8, 13, 8], opacity: [0.35, 0.15, 0.35] }}
                      transition={{ repeat: Infinity, duration: 2, ease: 'easeInOut' }}
                      fill={
                        hoveredNode.point.trade.pnl >= 0
                          ? 'rgba(52, 211, 153, 0.35)'
                          : 'rgba(251, 113, 133, 0.35)'
                      }
                    />
                    <circle
                      cx={hoveredNode.x}
                      cy={hoveredNode.y}
                      r={4.2}
                      fill="#FFFFFF"
                      stroke="#09090B"
                      strokeWidth="1.5"
                    />

                    {/* Highlighted White Date Pill Clamped Inside Plot Area */}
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
            </svg>

            {/* Hover-Only Glass Popover (Dynamically Clamped & Edge-Flipped Left/Right Without Transform Collision) */}
            <AnimatePresence>
              {hoveredNode && (
                <div
                  className="pointer-events-none absolute top-3 z-30 transition-[left] duration-100 ease-out"
                  style={{
                    left: `${tooltipLeft}px`,
                    width: `${popoverW}px`,
                  }}
                >
                  <motion.div
                    initial={{ opacity: 0, y: 6, scale: 0.96 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 4, scale: 0.96 }}
                    transition={{ duration: 0.15, ease: 'easeOut' }}
                    className="glass-popover rounded-xl p-3.5"
                  >
                    <div className="flex items-center justify-between gap-2 pb-2 border-b border-white/10">
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className={`w-2 h-2 rounded-full shrink-0 ${
                            hoveredNode.point.trade.pnl >= 0
                              ? 'bg-emerald-400'
                              : 'bg-rose-400'
                          }`}
                        />
                        <span className="text-xs font-display font-semibold text-white truncate">
                          {hoveredNode.point.trade.symbol} · {hoveredNode.point.trade.side}
                        </span>
                      </div>
                      <span
                        className={`text-xs font-mono font-semibold shrink-0 ${
                          hoveredNode.point.trade.pnl >= 0
                            ? 'text-emerald-400'
                            : 'text-rose-400'
                        }`}
                      >
                        {formatCurrency(hoveredNode.point.trade.pnl, true)}
                      </span>
                    </div>

                    <div className="mt-2 space-y-1 text-[11px] font-mono text-zinc-300">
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
                      <div className="flex items-center justify-between pt-1 border-t border-white/[0.07] text-zinc-400">
                        <span className="inline-flex items-center gap-1">
                          <Clock className="w-3 h-3" />
                          {formatDuration(hoveredNode.point.durationMinutes)}
                        </span>
                        <span>
                          {hoveredNode.point.trade.rMultiple >= 0 ? '+' : ''}
                          {hoveredNode.point.trade.rMultiple.toFixed(2)}R ·{' '}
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

      {/* Row 3: Bottom 2-Column Split with Equal Heights & Harmonized Spacing */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5 items-stretch">
        {/* Bottom Left: Executions & Setups Management */}
        <InteractiveGlassCard
          order={4}
          className="lg:col-span-6 rounded-2xl p-4 sm:p-6 flex flex-col justify-between h-full"
        >
          <div>
            <div className="flex items-center justify-between gap-2 mb-4">
              <TypewriterText
                text="Trade Execution Management"
                speedMs={22}
                delayMs={240}
                className="text-sm font-display font-semibold text-white"
              />
              <motion.button
                type="button"
                onClick={onOpenJournal}
                whileHover={{ x: 2 }}
                whileTap={{ scale: 0.94 }}
                className="text-xs text-zinc-400 hover:text-white transition-colors cursor-pointer shrink-0"
              >
                Full Ledger →
              </motion.button>
            </div>

            <div className="grid grid-cols-3 border-b border-white/[0.08] text-xs font-medium">
              {(
                [
                  { id: 'status', label: 'Recent' },
                  { id: 'setups', label: 'Setups' },
                  { id: 'assets', label: 'Assets' },
                ] as const
              ).map((tab) => (
                <motion.button
                  key={tab.id}
                  type="button"
                  onClick={() => setMgmtTab(tab.id)}
                  whileTap={{ scale: 0.96 }}
                  className={`pb-2.5 text-center transition-colors relative cursor-pointer ${
                    mgmtTab === tab.id ? 'text-white' : 'text-zinc-500 hover:text-zinc-300'
                  }`}
                >
                  {tab.label}
                  {mgmtTab === tab.id && (
                    <motion.span
                      layoutId="mgmtTabUnderline"
                      transition={{ type: 'spring', stiffness: 450, damping: 34 }}
                      className="absolute bottom-0 left-3 right-3 h-[2px] bg-white rounded-full"
                    />
                  )}
                </motion.button>
              ))}
            </div>

            <div className="grid grid-cols-4 gap-1.5 mt-3 mb-4">
              {[
                'bg-emerald-400/80',
                'bg-zinc-500/50',
                'bg-zinc-700/50',
                'bg-rose-400/60',
              ].map((cls, i) => (
                <div key={i} className="h-1 rounded-full bg-white/[0.04] overflow-hidden">
                  <motion.div
                    initial={{ width: '0%' }}
                    animate={{ width: '100%' }}
                    transition={{
                      duration: 0.65,
                      delay: 0.28 + i * 0.09,
                      ease: [0.22, 1, 0.36, 1],
                    }}
                    className={`h-full rounded-full ${cls}`}
                  />
                </div>
              ))}
            </div>

            <AnimatePresence mode="wait">
              {mgmtTab === 'status' && (
                <motion.div
                  key="mgmt-status"
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.22 }}
                  className="grid grid-cols-1 sm:grid-cols-2 gap-3"
                >
                  {recentSorted.slice(0, 4).map((t, idx) => {
                    const isWin = t.pnl >= 0;
                    return (
                      <InteractiveGlassCard
                        key={t.id}
                        variant="tile"
                        order={4.5 + idx * 0.5}
                        onClick={() => onSelectTrade(t)}
                        className="rounded-xl p-3.5 sm:p-4 text-left min-h-[88px] flex flex-col justify-between"
                      >
                        <div>
                          <motion.div
                            initial={{ width: 0 }}
                            animate={{ width: 24 }}
                            transition={{ duration: 0.45, delay: 0.35 + idx * 0.06 }}
                            className={`h-[2px] rounded-full mb-2.5 ${
                              isWin ? 'bg-emerald-400' : 'bg-rose-400'
                            }`}
                          />
                          <div className="text-xs text-zinc-400 truncate">
                            {t.symbol} · {t.side} · {t.setup}
                          </div>
                        </div>
                        <div className="mt-2 flex items-baseline justify-between gap-2">
                          <AnimatedNumber
                            value={t.pnl}
                            durationMs={900}
                            delayMs={180 + idx * 70}
                            formatter={(v) => formatCurrency(v, true)}
                            className={`text-base sm:text-lg font-display font-semibold font-mono ${
                              isWin ? 'text-white' : 'text-rose-400'
                            }`}
                          />
                          <span className="text-[11px] font-mono text-zinc-500 shrink-0">
                            {t.rMultiple >= 0 ? '+' : ''}
                            {t.rMultiple.toFixed(2)}R
                          </span>
                        </div>
                      </InteractiveGlassCard>
                    );
                  })}
                </motion.div>
              )}

              {mgmtTab === 'setups' && (
                <motion.div
                  key="mgmt-setups"
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.22 }}
                  className="grid grid-cols-1 sm:grid-cols-2 gap-3"
                >
                  {metrics.setupStats.slice(0, 4).map((s, idx) => (
                    <InteractiveGlassCard
                      key={s.setup}
                      variant="tile"
                      order={idx * 0.5}
                      className="rounded-xl p-3.5 sm:p-4 min-h-[88px] flex flex-col justify-between"
                    >
                      <div>
                        <motion.div
                          initial={{ width: 0 }}
                          animate={{ width: 24 }}
                          transition={{ duration: 0.45, delay: 0.1 + idx * 0.06 }}
                          className={`h-[2px] rounded-full mb-2.5 ${
                            s.netPnl >= 0 ? 'bg-emerald-400' : 'bg-rose-400'
                          }`}
                        />
                        <div className="text-xs text-zinc-400 truncate">
                          {s.setup} ({s.trades} trades)
                        </div>
                      </div>
                      <div className="mt-2 flex items-baseline justify-between gap-2">
                        <AnimatedNumber
                          value={s.netPnl}
                          durationMs={850}
                          delayMs={idx * 60}
                          formatter={(v) => formatCurrency(v, true)}
                          className="text-base sm:text-lg font-display font-semibold font-mono text-white"
                        />
                        <span className="text-[11px] font-mono text-emerald-400 shrink-0">
                          {s.winRate.toFixed(0)}% win
                        </span>
                      </div>
                    </InteractiveGlassCard>
                  ))}
                </motion.div>
              )}

              {mgmtTab === 'assets' && (
                <motion.div
                  key="mgmt-assets"
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.22 }}
                  className="grid grid-cols-1 sm:grid-cols-2 gap-3"
                >
                  {metrics.assetStats.slice(0, 4).map((a, idx) => (
                    <InteractiveGlassCard
                      key={a.symbol}
                      variant="tile"
                      order={idx * 0.5}
                      className="rounded-xl p-3.5 sm:p-4 min-h-[88px] flex flex-col justify-between"
                    >
                      <div>
                        <motion.div
                          initial={{ width: 0 }}
                          animate={{ width: 24 }}
                          transition={{ duration: 0.45, delay: 0.1 + idx * 0.06 }}
                          className={`h-[2px] rounded-full mb-2.5 ${
                            a.netPnl >= 0 ? 'bg-emerald-400' : 'bg-rose-400'
                          }`}
                        />
                        <div className="text-xs text-zinc-400 truncate">
                          {a.symbol} · {a.market}
                        </div>
                      </div>
                      <div className="mt-2 flex items-baseline justify-between gap-2">
                        <AnimatedNumber
                          value={a.netPnl}
                          durationMs={850}
                          delayMs={idx * 60}
                          formatter={(v) => formatCurrency(v, true)}
                          className="text-base sm:text-lg font-display font-semibold font-mono text-white"
                        />
                        <span className="text-[11px] font-mono text-zinc-500 shrink-0">
                          {a.trades}t
                        </span>
                      </div>
                    </InteractiveGlassCard>
                  ))}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </InteractiveGlassCard>

        {/* Bottom Right: Vertical Bar Progression */}
        <InteractiveGlassCard
          order={5}
          className="lg:col-span-6 rounded-2xl p-4 sm:p-6 flex flex-col justify-between h-full"
        >
          <div>
            <div className="flex items-center justify-between gap-2 min-h-[20px]">
              <TypewriterText
                text="Trade Outcome Cadence"
                speedMs={22}
                delayMs={280}
                className="text-sm font-display font-semibold text-white"
              />
              <AnimatePresence mode="wait">
                {hoveredBarIdx !== null && barSeries[hoveredBarIdx] && (
                  <motion.span
                    key={barSeries[hoveredBarIdx].point.trade.id}
                    initial={{ opacity: 0, y: -4 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: 4 }}
                    transition={{ duration: 0.15 }}
                    className="text-xs font-mono text-zinc-300 shrink-0"
                  >
                    {barSeries[hoveredBarIdx].point.trade.symbol}:{' '}
                    <span
                      className={
                        barSeries[hoveredBarIdx].point.trade.pnl >= 0
                          ? 'text-emerald-400'
                          : 'text-rose-400'
                      }
                    >
                      {formatCurrency(barSeries[hoveredBarIdx].point.trade.pnl, true)}
                    </span>
                  </motion.span>
                )}
              </AnimatePresence>
            </div>

            <div className="mt-3 flex items-baseline gap-2.5 flex-wrap">
              <AnimatedNumber
                value={metrics.winRate}
                durationMs={1100}
                delayMs={220}
                formatter={(v) => `${Math.round(v)}%`}
                className="text-2xl sm:text-[28px] font-display font-semibold font-mono text-white"
              />
              <span className="text-xs font-mono text-emerald-400">
                <AnimatedNumber
                  value={metrics.avgRMultiple}
                  durationMs={1000}
                  delayMs={260}
                  formatter={(v) => `${v >= 0 ? '+' : ''}${v.toFixed(2)}R`}
                />
                <span className="text-zinc-500 ml-1">expectancy</span>
              </span>
            </div>

            <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] font-mono text-zinc-400">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-xs bg-white" />
                Winning Trades ({metrics.winningTrades})
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-xs bg-zinc-600" />
                Losses ({metrics.losingTrades})
              </span>
            </div>
          </div>

          <div className="mt-5 h-36 sm:h-40 flex items-end justify-between gap-1 sm:gap-2 pt-4 border-t border-white/[0.06]">
            {barSeries.length === 0 ? (
              <div className="w-full text-center text-xs text-zinc-500 self-center">
                No bar telemetry yet
              </div>
            ) : (
              barSeries.map((item, idx) => {
                const isWin = item.point.trade.pnl >= 0;
                const isHov = hoveredBarIdx === idx;
                return (
                  <motion.button
                    key={item.point.trade.id}
                    type="button"
                    onMouseEnter={() => setHoveredBarIdx(idx)}
                    onMouseLeave={() => setHoveredBarIdx(null)}
                    onClick={() => onSelectTrade(item.point.trade)}
                    whileTap={{ scale: 0.9 }}
                    className="flex-1 min-w-0 h-full flex flex-col justify-end items-center gap-1.5 group cursor-pointer"
                  >
                    <div className="w-full flex items-end justify-center h-full">
                      <motion.div
                        initial={{ height: '0%', opacity: 0.4 }}
                        animate={{ height: `${item.heightPct}%`, opacity: 1 }}
                        transition={{
                          duration: 0.65,
                          delay: 0.28 + idx * 0.042,
                          ease: [0.22, 1, 0.36, 1],
                        }}
                        whileHover={{ scaleX: 1.18, scaleY: 1.04 }}
                        className={`w-full max-w-[14px] rounded-t-sm transition-colors duration-150 origin-bottom ${
                          isWin
                            ? isHov
                              ? 'bg-emerald-400 shadow-[0_0_14px_rgba(52,211,153,0.45)]'
                              : 'bg-zinc-200 group-hover:bg-white'
                            : isHov
                            ? 'bg-rose-400 shadow-[0_0_14px_rgba(251,113,133,0.45)]'
                            : 'bg-zinc-700 group-hover:bg-rose-400/80'
                        }`}
                      />
                    </div>
                    <span
                      className={`text-[9px] font-mono text-zinc-500 group-hover:text-zinc-200 transition-colors truncate max-w-full ${
                        idx % 2 !== 0 ? 'hidden sm:inline' : ''
                      }`}
                    >
                      {formatShortDate(item.point.trade.exitTime).split(' ')[1]}
                    </span>
                  </motion.button>
                );
              })
            )}
          </div>
        </InteractiveGlassCard>
      </div>
    </div>
  );
};
