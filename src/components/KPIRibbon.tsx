import React from 'react';
import { ArrowDownRight, ArrowUpRight } from 'lucide-react';
import { DashboardMetrics, TraderProfile } from '../types/trade';
import { formatCurrency } from '../utils/tradeAnalytics';
import {
  AnimatedNumber,
  InteractiveGlassCard,
  ProgressRing,
  TypewriterText,
} from './MotionPrimitives';

interface KPIRibbonProps {
  metrics: DashboardMetrics;
  profile: TraderProfile;
}

export const KPIRibbon: React.FC<KPIRibbonProps> = ({ metrics, profile }) => {
  const isPositive = metrics.netPnl >= 0;
  const pfRatioPct = Math.min(100, Math.max(10, (metrics.profitFactor / 3) * 100));

  return (
    <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
      <InteractiveGlassCard
        order={0}
        className="rounded-2xl p-5 flex items-center justify-between gap-3"
      >
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <TypewriterText
              text="Net P&L"
              speedMs={25}
              delayMs={40}
              className="text-xs font-medium text-zinc-400"
            />
            <span
              className={`inline-flex items-center gap-0.5 text-xs font-mono font-medium ${
                isPositive ? 'text-emerald-400' : 'text-rose-400'
              }`}
            >
              {isPositive ? (
                <ArrowUpRight className="w-3.5 h-3.5" />
              ) : (
                <ArrowDownRight className="w-3.5 h-3.5" />
              )}
              <AnimatedNumber
                value={metrics.returnPct}
                durationMs={950}
                delayMs={80}
                formatter={(v) => `${v >= 0 ? '+' : ''}${v.toFixed(1)}%`}
              />
            </span>
          </div>
          <div className="mt-3">
            <AnimatedNumber
              value={metrics.netPnl}
              durationMs={1100}
              delayMs={60}
              formatter={(v) => formatCurrency(v, true)}
              className="text-2xl font-display font-semibold font-mono text-white block"
            />
            <div className="mt-1 text-[11px] font-mono text-zinc-500 truncate">
              Eq{' '}
              <AnimatedNumber
                value={metrics.currentBalance}
                durationMs={1100}
                delayMs={100}
                formatter={(v) => formatCurrency(v)}
              />{' '}
              · Start {formatCurrency(profile.startingBalance)}
            </div>
          </div>
        </div>
        <ProgressRing
          percentage={Math.min(100, Math.max(12, Math.abs(metrics.returnPct) * 2))}
          size={42}
          strokeWidth={3.5}
          color={isPositive ? '#34D399' : '#FB7185'}
          delay={0.12}
          label={
            <span className="text-[9px] font-mono font-semibold text-zinc-200">
              {metrics.returnPct >= 0 ? '+' : ''}
              {Math.round(metrics.returnPct)}%
            </span>
          }
        />
      </InteractiveGlassCard>

      <InteractiveGlassCard
        order={1}
        className="rounded-2xl p-5 flex items-center justify-between gap-3"
      >
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <TypewriterText
              text="Win Rate"
              speedMs={25}
              delayMs={90}
              className="text-xs font-medium text-zinc-400"
            />
            <span className="text-xs font-mono text-emerald-400">
              {metrics.winningTrades}W / {metrics.losingTrades}L
            </span>
          </div>
          <div className="mt-3">
            <AnimatedNumber
              value={metrics.winRate}
              durationMs={1100}
              delayMs={100}
              formatter={(v) => `${v.toFixed(1)}%`}
              className="text-2xl font-display font-semibold font-mono text-white block"
            />
            <div className="mt-1 text-[11px] font-mono text-zinc-500">
              <AnimatedNumber
                value={metrics.totalTrades}
                durationMs={850}
                delayMs={120}
                formatter={(v) => `${Math.round(v)}`}
              />{' '}
              total executions
            </div>
          </div>
        </div>
        <ProgressRing
          percentage={metrics.winRate}
          size={42}
          strokeWidth={3.5}
          color="#34D399"
          delay={0.2}
          label={
            <span className="text-[10px] font-mono font-semibold text-emerald-300">
              {Math.round(metrics.winRate)}%
            </span>
          }
        />
      </InteractiveGlassCard>

      <InteractiveGlassCard
        order={2}
        className="rounded-2xl p-5 flex items-center justify-between gap-3"
      >
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <TypewriterText
              text="Profit Factor"
              speedMs={25}
              delayMs={140}
              className="text-xs font-medium text-zinc-400"
            />
            <span className="text-xs font-mono text-emerald-400">
              <AnimatedNumber
                value={metrics.avgRMultiple}
                durationMs={950}
                delayMs={160}
                formatter={(v) => `${v >= 0 ? '+' : ''}${v.toFixed(2)}R avg`}
              />
            </span>
          </div>
          <div className="mt-3">
            <AnimatedNumber
              value={metrics.profitFactor}
              durationMs={1050}
              delayMs={150}
              formatter={(v) => v.toFixed(2)}
              className="text-2xl font-display font-semibold font-mono text-white block"
            />
            <div className="mt-1 text-[11px] font-mono text-zinc-500">
              Exp{' '}
              <AnimatedNumber
                value={metrics.expectancy}
                durationMs={950}
                delayMs={180}
                formatter={(v) => formatCurrency(v, true)}
              />{' '}
              · DD -{metrics.maxDrawdownPct.toFixed(1)}%
            </div>
          </div>
        </div>
        <ProgressRing
          percentage={pfRatioPct}
          size={42}
          strokeWidth={3.5}
          color="#60A5FA"
          delay={0.28}
          label={
            <span className="text-[10px] font-mono font-semibold text-sky-300">
              {metrics.profitFactor.toFixed(1)}
            </span>
          }
        />
      </InteractiveGlassCard>

      <InteractiveGlassCard
        order={3}
        className="rounded-2xl p-5 flex items-center justify-between gap-3"
      >
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <TypewriterText
              text="Trader Progress"
              speedMs={25}
              delayMs={190}
              className="text-xs font-medium text-zinc-400"
            />
            <span className="text-xs font-mono text-zinc-300">
              {metrics.currentStreak.count > 0
                ? `${metrics.currentStreak.count}${
                    metrics.currentStreak.type === 'WIN' ? 'W' : 'L'
                  } streak`
                : 'Steady'}
            </span>
          </div>
          <div className="mt-3">
            <span className="text-2xl font-display font-semibold font-mono text-white block">
              <AnimatedNumber
                value={metrics.progressionScore}
                durationMs={1150}
                delayMs={200}
                formatter={(v) => `${Math.round(v)}`}
              />
              /100
            </span>
            <div className="mt-1 text-[11px] font-mono text-zinc-500">
              Best trade{' '}
              <AnimatedNumber
                value={metrics.largestWin}
                durationMs={1000}
                delayMs={240}
                formatter={(v) => formatCurrency(v, true)}
              />
            </div>
          </div>
        </div>
        <ProgressRing
          percentage={metrics.progressionScore}
          size={42}
          strokeWidth={3.5}
          color="#FFFFFF"
          delay={0.35}
          label={
            <span className="text-[10px] font-mono font-semibold text-white">
              {metrics.progressionScore}
            </span>
          }
        />
      </InteractiveGlassCard>
    </section>
  );
};
