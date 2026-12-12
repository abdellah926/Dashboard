import React from 'react';
import { ArrowDownRight, ArrowUpRight } from 'lucide-react';
import { DashboardMetrics } from '../types/trade';
import { formatCurrency } from '../utils/tradeAnalytics';
import {
  AnimatedNumber,
  InteractiveGlassCard,
  ProgressRing,
  TypewriterText,
  useContainerWidth,
} from './MotionPrimitives';

interface AssetPerformanceGridProps {
  metrics: DashboardMetrics;
}

export const AssetPerformanceGrid: React.FC<AssetPerformanceGridProps> = ({
  metrics,
}) => {
  const topAssets = metrics.assetStats.slice(0, 6);
  const { ref: gridRef, width: gridWidth } = useContainerWidth<HTMLDivElement>();
  const useTwoCols = gridWidth === 0 ? true : gridWidth >= 420;

  return (
    <InteractiveGlassCard order={6} className="rounded-2xl p-5 h-full flex flex-col">
      <div className="flex items-center justify-between gap-2 mb-4">
        <div className="min-w-0">
          <h3 className="text-sm font-display font-semibold text-white truncate">
            <TypewriterText text="Traded Instruments" speedMs={24} delayMs={220} />
          </h3>
          <p className="text-[11px] text-zinc-400 truncate">
            Net P&amp;L and win ratio by asset
          </p>
        </div>
        <span className="text-xs font-mono text-zinc-500 shrink-0">
          {metrics.assetStats.length} assets
        </span>
      </div>

      {topAssets.length === 0 ? (
        <p className="text-xs text-zinc-500 py-6 text-center my-auto">
          No instruments traded yet.
        </p>
      ) : (
        <div
          ref={gridRef}
          className={`grid gap-3 ${useTwoCols ? 'grid-cols-2' : 'grid-cols-1'}`}
        >
          {topAssets.map((asset, idx) => {
            const isWin = asset.netPnl >= 0;
            const wr =
              asset.trades > 0 ? Math.round((asset.wins / asset.trades) * 100) : 0;
            return (
              <InteractiveGlassCard
                key={asset.symbol}
                variant="tile"
                order={6.5 + idx * 0.5}
                clipContent
                className="p-3.5 rounded-xl flex flex-col justify-between gap-2.5 min-w-0"
              >
                {/* Row 1: Symbol & Market + Win Rate Ring (Never Collides With P&L) */}
                <div className="flex items-start justify-between gap-2 min-w-0">
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-display font-semibold text-white truncate">
                      {asset.symbol}
                    </div>
                    <div className="text-[10px] font-mono text-zinc-500 truncate">
                      {asset.market} · {asset.trades}t
                    </div>
                  </div>

                  <ProgressRing
                    percentage={wr}
                    size={34}
                    strokeWidth={3}
                    color={isWin ? '#34D399' : '#FB7185'}
                    delay={0.25 + idx * 0.07}
                    label={
                      <span className="text-[9px] font-mono font-semibold text-zinc-200">
                        {wr}%
                      </span>
                    }
                  />
                </div>

                {/* Row 2: Dedicated Full-Width P&L Readout */}
                <div
                  className={`text-sm font-mono font-semibold flex items-center gap-1 min-w-0 ${
                    isWin ? 'text-emerald-400' : 'text-rose-400'
                  }`}
                >
                  {isWin ? (
                    <ArrowUpRight className="w-3.5 h-3.5 shrink-0" />
                  ) : (
                    <ArrowDownRight className="w-3.5 h-3.5 shrink-0" />
                  )}
                  <AnimatedNumber
                    value={asset.netPnl}
                    durationMs={900}
                    delayMs={180 + idx * 60}
                    formatter={(v) => formatCurrency(v, true)}
                    className="truncate"
                  />
                </div>
              </InteractiveGlassCard>
            );
          })}
        </div>
      )}
    </InteractiveGlassCard>
  );
};
