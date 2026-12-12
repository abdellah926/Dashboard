import React from 'react';
import { motion } from 'motion/react';
import { DashboardMetrics } from '../types/trade';
import { formatCurrency } from '../utils/tradeAnalytics';
import {
  AnimatedNumber,
  InteractiveGlassCard,
  TypewriterText,
  useContainerWidth,
} from './MotionPrimitives';

interface WinLossDonutCardProps {
  metrics: DashboardMetrics;
}

export const WinLossDonutCard: React.FC<WinLossDonutCardProps> = ({ metrics }) => {
  const { ref: bodyRef, width: bodyWidth } = useContainerWidth<HTMLDivElement>();
  const isRow = bodyWidth === 0 ? true : bodyWidth >= 275;

  const total = Math.max(1, metrics.totalTrades);
  const winPct = (metrics.winningTrades / total) * 100;
  const lossPct = (metrics.losingTrades / total) * 100;

  const r = 42;
  const circ = 2 * Math.PI * r;
  const winLen = Math.max(0, (winPct / 100) * circ - 4);
  const lossLen = Math.max(0, (lossPct / 100) * circ - 4);

  return (
    <InteractiveGlassCard
      order={5}
      className="rounded-2xl p-5 flex flex-col justify-between h-full"
    >
      <div className="flex items-center justify-between gap-2 mb-3">
        <div className="min-w-0">
          <h3 className="text-sm font-display font-semibold text-white truncate">
            <TypewriterText text="Win / Loss Split" speedMs={24} delayMs={180} />
          </h3>
          <p className="text-[11px] text-zinc-400 truncate">
            PF {metrics.profitFactor.toFixed(2)} · {metrics.avgRMultiple >= 0 ? '+' : ''}
            {metrics.avgRMultiple.toFixed(2)}R
          </p>
        </div>
        <AnimatedNumber
          value={metrics.winRate}
          durationMs={1050}
          delayMs={200}
          formatter={(v) => `${Math.round(v)}% WR`}
          className="text-xs font-mono font-semibold text-emerald-400 shrink-0"
        />
      </div>

      <div
        ref={bodyRef}
        className={`flex items-center justify-between gap-4 my-auto py-2 ${
          isRow ? 'flex-row' : 'flex-col'
        }`}
      >
        <div className="relative w-24 h-24 sm:w-28 sm:h-28 shrink-0 flex items-center justify-center group">
          <svg className="w-full h-full -rotate-90 overflow-visible" viewBox="0 0 110 110">
            <circle
              cx="55"
              cy="55"
              r={r}
              fill="none"
              strokeWidth="10"
              stroke="rgba(255,255,255,0.06)"
            />
            {metrics.winningTrades > 0 && (
              <motion.circle
                cx="55"
                cy="55"
                r={r}
                fill="none"
                strokeWidth="10"
                strokeLinecap="round"
                stroke="#34D399"
                initial={{ strokeDasharray: `0 ${circ}`, opacity: 0.4 }}
                animate={{ strokeDasharray: `${winLen} ${circ}`, opacity: 1 }}
                transition={{ duration: 1.15, delay: 0.2, ease: [0.22, 1, 0.36, 1] }}
                style={{ filter: 'drop-shadow(0 0 6px rgba(52, 211, 153, 0.35))' }}
              />
            )}
            {metrics.losingTrades > 0 && (
              <motion.circle
                cx="55"
                cy="55"
                r={r}
                fill="none"
                strokeWidth="10"
                strokeLinecap="round"
                stroke="#FB7185"
                strokeDashoffset={-((winPct / 100) * circ)}
                initial={{ strokeDasharray: `0 ${circ}`, opacity: 0.4 }}
                animate={{ strokeDasharray: `${lossLen} ${circ}`, opacity: 1 }}
                transition={{ duration: 1.0, delay: 0.45, ease: [0.22, 1, 0.36, 1] }}
              />
            )}
          </svg>
          <div className="absolute text-center">
            <AnimatedNumber
              value={metrics.totalTrades}
              durationMs={950}
              delayMs={220}
              formatter={(v) => `${Math.round(v)}`}
              className="text-sm font-display font-semibold font-mono text-white block"
            />
            <div className="text-[10px] text-zinc-500">Trades</div>
          </div>
        </div>

        <div className="w-full flex-1 space-y-2.5 text-xs font-mono">
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-2 text-zinc-400">
              <span className="w-2 h-2 rounded-xs bg-emerald-400" />
              Avg Win
            </span>
            <AnimatedNumber
              value={metrics.avgWin}
              durationMs={1000}
              delayMs={240}
              formatter={(v) => formatCurrency(v, true)}
              className="font-semibold text-emerald-400"
            />
          </div>
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-2 text-zinc-400">
              <span className="w-2 h-2 rounded-xs bg-rose-400" />
              Avg Loss
            </span>
            <AnimatedNumber
              value={metrics.avgLoss}
              durationMs={1000}
              delayMs={280}
              formatter={(v) => formatCurrency(v)}
              className="font-semibold text-rose-400"
            />
          </div>
          <div className="flex items-center justify-between pt-2 border-t border-white/[0.07]">
            <span className="text-zinc-500">Expectancy</span>
            <AnimatedNumber
              value={metrics.expectancy}
              durationMs={1000}
              delayMs={320}
              formatter={(v) => formatCurrency(v, true)}
              className="font-semibold text-white"
            />
          </div>
        </div>
      </div>

      <div className="mt-2 pt-2.5 border-t border-white/[0.07] flex items-center justify-between text-[11px] font-mono text-zinc-500">
        <span>Best: {formatCurrency(metrics.largestWin, true)}</span>
        <span>Max DD: -{metrics.maxDrawdownPct.toFixed(1)}%</span>
      </div>
    </InteractiveGlassCard>
  );
};
