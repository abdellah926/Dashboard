import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { DashboardMetrics, Trade, TradingSession } from '../types/trade';
import { formatCurrency } from '../utils/tradeAnalytics';
import {
  AnimatedNumber,
  InteractiveGlassCard,
  TypewriterText,
} from './MotionPrimitives';

interface SessionAndSetupAnalyticsProps {
  metrics: DashboardMetrics;
  trades: Trade[];
}

const SESSIONS: TradingSession[] = ['Asia', 'London', 'NY AM', 'NY PM'];
const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export const SessionAndSetupAnalytics: React.FC<SessionAndSetupAnalyticsProps> = ({
  metrics,
  trades,
}) => {
  const [view, setView] = useState<'sessions' | 'setups'>('sessions');

  const maxAbsSetupPnl = useMemo(() => {
    return Math.max(1, ...metrics.setupStats.map((s) => Math.abs(s.netPnl)));
  }, [metrics.setupStats]);

  const matrix = useMemo(() => {
    const grid = new Map<string, { pnl: number; count: number; wins: number }>();
    for (const t of trades) {
      const d = new Date(t.entryTime);
      const dayIdx = (d.getDay() + 6) % 7;
      const key = `${dayIdx}-${t.session}`;
      const prev = grid.get(key) || { pnl: 0, count: 0, wins: 0 };
      prev.pnl += t.pnl;
      prev.count += 1;
      if (t.pnl > 0) prev.wins += 1;
      grid.set(key, prev);
    }
    return grid;
  }, [trades]);

  return (
    <InteractiveGlassCard
      order={7}
      className="rounded-2xl p-5 flex flex-col justify-between h-full"
    >
      <div className="flex items-center justify-between gap-2 mb-4">
        <div>
          <h3 className="text-sm font-display font-semibold text-white">
            <TypewriterText
              key={view}
              text={view === 'sessions' ? 'Sessions by Weekday' : 'Strategy Edge'}
              speedMs={24}
              delayMs={120}
            />
          </h3>
          <p className="text-[11px] text-zinc-400">
            {view === 'sessions'
              ? 'Entry window P&L matrix'
              : 'Net P&L across setups'}
          </p>
        </div>

        <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-white/[0.04] border border-white/[0.07]">
          {(['sessions', 'setups'] as const).map((tab) => (
            <motion.button
              key={tab}
              type="button"
              onClick={() => setView(tab)}
              whileTap={{ scale: 0.93 }}
              className={`relative px-2.5 py-1 rounded-md text-[11px] font-medium transition-colors cursor-pointer ${
                view === tab ? 'text-white' : 'text-zinc-400 hover:text-white'
              }`}
            >
              {view === tab && (
                <motion.span
                  layoutId="sessionSetupPill"
                  transition={{ type: 'spring', stiffness: 460, damping: 32 }}
                  className="absolute inset-0 rounded-md bg-white/[0.12]"
                />
              )}
              <span className="relative z-10 capitalize">{tab}</span>
            </motion.button>
          ))}
        </div>
      </div>

      <AnimatePresence mode="wait">
        {view === 'sessions' ? (
          <motion.div
            key="sessions-grid"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.22 }}
            className="overflow-x-auto my-auto"
          >
            <div className="min-w-[240px]">
              <div className="grid grid-cols-5 gap-1.5 mb-1.5 text-[10px] font-mono text-zinc-500">
                <div />
                {SESSIONS.map((s) => (
                  <div key={s} className="text-center truncate">
                    {s}
                  </div>
                ))}
              </div>

              <div className="space-y-1.5">
                {DAYS.map((day, dIdx) => (
                  <div key={day} className="grid grid-cols-5 gap-1.5 items-center">
                    <span className="text-[10px] font-mono text-zinc-500">{day}</span>
                    {SESSIONS.map((sess, sIdx) => {
                      const cell = matrix.get(`${dIdx}-${sess}`);
                      let bg = 'bg-white/[0.03] border-white/[0.05] text-zinc-600';
                      if (cell && cell.count > 0) {
                        if (cell.pnl > 800) {
                          bg =
                            'bg-emerald-500/30 border-emerald-400/40 text-emerald-300 font-semibold';
                        } else if (cell.pnl > 0) {
                          bg = 'bg-emerald-500/15 border-emerald-500/25 text-emerald-400';
                        } else {
                          bg = 'bg-rose-500/15 border-rose-500/25 text-rose-400';
                        }
                      }

                      return (
                        <motion.div
                          key={sess}
                          initial={{ opacity: 0, scale: 0.85 }}
                          animate={{ opacity: 1, scale: 1 }}
                          transition={{
                            duration: 0.28,
                            delay: 0.15 + (dIdx * 4 + sIdx) * 0.015,
                          }}
                          whileHover={{ scale: 1.08, zIndex: 10 }}
                          title={
                            cell
                              ? `${day} ${sess}: ${cell.count} trade(s), ${formatCurrency(
                                  cell.pnl,
                                  true
                                )}`
                              : `${day} ${sess}: No trades`
                          }
                          className={`h-7 rounded-md border flex items-center justify-center text-[10px] font-mono transition-colors ${bg}`}
                        >
                          {cell && cell.count > 0
                            ? cell.pnl >= 0
                              ? `+$${Math.round(cell.pnl)}`
                              : `-$${Math.abs(Math.round(cell.pnl))}`
                            : '·'}
                        </motion.div>
                      );
                    })}
                  </div>
                ))}
              </div>
            </div>
          </motion.div>
        ) : (
          <motion.div
            key="setups-bars"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.22 }}
            className="space-y-3 my-auto"
          >
            {metrics.setupStats.length === 0 ? (
              <p className="text-xs text-zinc-500 py-6 text-center">
                No strategy data available yet.
              </p>
            ) : (
              metrics.setupStats.map((item, idx) => {
                const barPct = Math.max(
                  8,
                  (Math.abs(item.netPnl) / maxAbsSetupPnl) * 100
                );
                const isWin = item.netPnl >= 0;
                return (
                  <div key={item.setup} className="group">
                    <div className="flex items-center justify-between text-xs mb-1">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="font-medium text-zinc-200 group-hover:text-white transition-colors truncate">
                          {item.setup}
                        </span>
                        <span className="text-zinc-500 font-mono text-[11px]">
                          {item.winRate.toFixed(0)}%
                        </span>
                      </div>
                      <AnimatedNumber
                        value={item.netPnl}
                        durationMs={850}
                        delayMs={idx * 65}
                        formatter={(v) => formatCurrency(v, true)}
                        className={`font-mono font-semibold shrink-0 ${
                          isWin ? 'text-emerald-400' : 'text-rose-400'
                        }`}
                      />
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-white/[0.06] overflow-hidden">
                      <motion.div
                        initial={{ width: '0%' }}
                        animate={{ width: `${barPct}%` }}
                        transition={{
                          duration: 0.75,
                          delay: 0.1 + idx * 0.08,
                          ease: [0.22, 1, 0.36, 1],
                        }}
                        className={`h-full rounded-full ${
                          isWin ? 'bg-emerald-400' : 'bg-rose-400'
                        }`}
                      />
                    </div>
                  </div>
                );
              })
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </InteractiveGlassCard>
  );
};
