import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Trade } from '../types/trade';
import { buildCalendarStats, formatCurrency } from '../utils/tradeAnalytics';
import {
  AnimatedNumber,
  InteractiveGlassCard,
  ProgressRing,
  TypewriterText,
} from './MotionPrimitives';

interface TradingCalendarProps {
  trades: Trade[];
  selectedDate: string | null;
  onSelectDate: (dateKey: string | null) => void;
}

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export const TradingCalendar: React.FC<TradingCalendarProps> = ({
  trades,
  selectedDate,
  onSelectDate,
}) => {
  const initialDate = useMemo(() => {
    if (trades.length === 0) return new Date(2026, 11, 1);
    const latest = [...trades].sort(
      (a, b) => new Date(b.exitTime).getTime() - new Date(a.exitTime).getTime()
    )[0];
    const d = new Date(latest.exitTime);
    return new Date(d.getFullYear(), d.getMonth(), 1);
  }, [trades]);

  const [cursorMonth, setCursorMonth] = useState<Date>(initialDate);
  const dailyMap = useMemo(() => buildCalendarStats(trades), [trades]);

  const year = cursorMonth.getFullYear();
  const month = cursorMonth.getMonth();

  const monthLabel = new Intl.DateTimeFormat('en-US', {
    month: 'long',
    year: 'numeric',
  }).format(cursorMonth);

  const { weeks, monthlyPnl, monthlyTrades, greenDays, redDays } = useMemo(() => {
    const firstDay = new Date(year, month, 1);
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const startOffset = (firstDay.getDay() + 6) % 7;

    const cells: Array<{ day: number | null; dateKey: string | null }> = [];
    for (let i = 0; i < startOffset; i++) {
      cells.push({ day: null, dateKey: null });
    }
    for (let d = 1; d <= daysInMonth; d++) {
      const mm = String(month + 1).padStart(2, '0');
      const dd = String(d).padStart(2, '0');
      cells.push({ day: d, dateKey: `${year}-${mm}-${dd}` });
    }
    while (cells.length % 7 !== 0) {
      cells.push({ day: null, dateKey: null });
    }

    const weekRows: Array<{
      days: typeof cells;
      weekPnl: number;
      weekTrades: number;
    }> = [];

    let mPnl = 0;
    let mTrades = 0;
    let gDays = 0;
    let rDays = 0;

    for (let i = 0; i < cells.length; i += 7) {
      const slice = cells.slice(i, i + 7);
      let wPnl = 0;
      let wTrades = 0;
      for (const cell of slice) {
        if (!cell.dateKey) continue;
        const stat = dailyMap.get(cell.dateKey);
        if (stat) {
          wPnl += stat.pnl;
          wTrades += stat.tradeCount;
          mPnl += stat.pnl;
          mTrades += stat.tradeCount;
          if (stat.pnl > 0) gDays++;
          else if (stat.pnl < 0) rDays++;
        }
      }
      weekRows.push({ days: slice, weekPnl: wPnl, weekTrades: wTrades });
    }

    return {
      weeks: weekRows,
      monthlyPnl: mPnl,
      monthlyTrades: mTrades,
      greenDays: gDays,
      redDays: rDays,
    };
  }, [year, month, dailyMap]);

  const shiftMonth = (delta: number) => {
    setCursorMonth((prev) => new Date(prev.getFullYear(), prev.getMonth() + delta, 1));
  };

  const activeDayWinRatio =
    greenDays + redDays > 0 ? Math.round((greenDays / (greenDays + redDays)) * 100) : 0;

  return (
    <InteractiveGlassCard order={0} className="rounded-2xl p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
        <div className="flex items-center gap-3.5">
          <ProgressRing
            percentage={activeDayWinRatio}
            size={44}
            strokeWidth={3.5}
            color={monthlyPnl >= 0 ? '#34D399' : '#FB7185'}
            delay={0.18}
            label={
              <span className="text-[10px] font-mono font-semibold text-zinc-200">
                {activeDayWinRatio}%
              </span>
            }
          />
          <div>
            <h3 className="text-base font-display font-semibold text-white">
              <TypewriterText text="Trading P&L Calendar" speedMs={24} delayMs={60} />
            </h3>
            <div className="mt-0.5 flex items-center gap-2 text-xs text-zinc-400 font-mono">
              <AnimatedNumber
                value={monthlyPnl}
                durationMs={1050}
                delayMs={80}
                formatter={(v) => formatCurrency(v, true)}
                className={
                  monthlyPnl >= 0
                    ? 'text-emerald-400 font-semibold'
                    : 'text-rose-400 font-semibold'
                }
              />
              <span aria-hidden="true">·</span>
              <span>{monthlyTrades} trades</span>
              <span aria-hidden="true">·</span>
              <span>
                {greenDays}W / {redDays}L days
              </span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <AnimatePresence>
            {selectedDate && (
              <motion.button
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.9 }}
                whileTap={{ scale: 0.94 }}
                type="button"
                onClick={() => onSelectDate(null)}
                className="px-3 py-1.5 text-xs font-medium rounded-lg border border-white/10 text-zinc-300 hover:bg-white/[0.06] cursor-pointer whitespace-nowrap"
              >
                Clear day
              </motion.button>
            )}
          </AnimatePresence>
          <div className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-white/[0.04] p-1">
            <motion.button
              type="button"
              onClick={() => shiftMonth(-1)}
              whileTap={{ scale: 0.88 }}
              aria-label="Previous month"
              className="p-1.5 rounded-md text-zinc-300 hover:bg-white/10 cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </motion.button>
            <span className="px-2.5 text-xs font-medium text-white whitespace-nowrap min-w-[110px] text-center">
              {monthLabel}
            </span>
            <motion.button
              type="button"
              onClick={() => shiftMonth(1)}
              whileTap={{ scale: 0.88 }}
              aria-label="Next month"
              className="p-1.5 rounded-md text-zinc-300 hover:bg-white/10 cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </motion.button>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-7 lg:grid-cols-8 gap-1.5 mb-2">
        {WEEKDAYS.map((day) => (
          <div
            key={day}
            className="text-center text-[11px] font-medium text-zinc-500 py-1"
          >
            {day}
          </div>
        ))}
        <div className="hidden lg:block text-center text-[11px] font-medium text-zinc-500 py-1">
          Weekly
        </div>
      </div>

      <AnimatePresence mode="wait">
        <div className="space-y-1 sm:space-y-1.5">
          {weeks.map((week, wIdx) => (
            <div key={wIdx} className="grid grid-cols-7 lg:grid-cols-8 gap-1 sm:gap-1.5">
              {week.days.map((cell, cIdx) => {
                if (!cell.day || !cell.dateKey) {
                  return (
                    <div
                      key={cIdx}
                      className="h-12 sm:h-16 rounded-lg sm:rounded-xl bg-white/[0.015] border border-transparent"
                    />
                  );
                }

                const stat = dailyMap.get(cell.dateKey);
                const isSelected = selectedDate === cell.dateKey;
                const isWin = stat && stat.pnl > 0;
                const isLoss = stat && stat.pnl < 0;
                const cellOrder = wIdx * 7 + cIdx;

                return (
                  <motion.button
                    key={cell.dateKey}
                    type="button"
                    initial={{ opacity: 0, scale: 0.92 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{
                      duration: 0.24,
                      delay: 0.04 + cellOrder * 0.011,
                      ease: [0.22, 1, 0.36, 1],
                    }}
                    whileHover={{ y: -2, scale: 1.03 }}
                    whileTap={{ scale: 0.94 }}
                    onClick={() => onSelectDate(isSelected ? null : cell.dateKey)}
                    className={`h-12 sm:h-16 rounded-lg sm:rounded-xl p-1 sm:p-2 text-left flex flex-col justify-between border transition-colors cursor-pointer min-w-0 ${
                      isSelected
                        ? 'ring-2 ring-white border-white bg-white/10'
                        : isWin
                        ? 'bg-emerald-500/[0.09] border-emerald-500/25 hover:border-emerald-400/60 hover:bg-emerald-500/[0.15]'
                        : isLoss
                        ? 'bg-rose-500/[0.09] border-rose-500/25 hover:border-rose-400/60 hover:bg-rose-500/[0.15]'
                        : 'bg-white/[0.02] border-white/[0.05] hover:border-white/20 hover:bg-white/[0.04]'
                    }`}
                  >
                    <div className="flex items-center justify-between w-full">
                      <span className="text-[10px] sm:text-[11px] font-mono text-zinc-400">
                        {cell.day}
                      </span>
                      {stat && (
                        <span className="text-[10px] font-mono text-zinc-500 hidden sm:inline">
                          {stat.tradeCount}t
                        </span>
                      )}
                    </div>
                    {stat ? (
                      <span
                        className={`text-[9px] sm:text-xs font-mono font-semibold truncate w-full ${
                          stat.pnl >= 0 ? 'text-emerald-400' : 'text-rose-400'
                        }`}
                      >
                        {stat.pnl >= 0 ? '+' : '-'}$
                        {Math.abs(stat.pnl) >= 1000
                          ? `${(Math.abs(stat.pnl) / 1000).toFixed(1)}k`
                          : Math.abs(stat.pnl).toFixed(0)}
                      </span>
                    ) : (
                      <span className="text-[10px] text-zinc-700 font-mono">—</span>
                    )}
                  </motion.button>
                );
              })}

              <motion.div
                initial={{ opacity: 0, x: 8 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.3, delay: 0.1 + wIdx * 0.05 }}
                className="hidden lg:flex h-16 rounded-xl p-2 flex-col justify-between glass-tile"
              >
                <span className="text-[10px] font-mono text-zinc-500">
                  W{wIdx + 1} · {week.weekTrades}t
                </span>
                <span
                  className={`text-xs font-mono font-semibold ${
                    week.weekTrades === 0
                      ? 'text-zinc-600'
                      : week.weekPnl >= 0
                      ? 'text-emerald-400'
                      : 'text-rose-400'
                  }`}
                >
                  {week.weekTrades === 0 ? '$0' : formatCurrency(week.weekPnl, true)}
                </span>
              </motion.div>
            </div>
          ))}

          {/* Mobile/Tablet Weekly Totals Strip */}
          <div className="lg:hidden grid grid-cols-2 sm:grid-cols-3 gap-2 pt-3 border-t border-white/[0.06]">
            {weeks.map((week, wIdx) => (
              <div
                key={`mob-w-${wIdx}`}
                className="glass-tile rounded-xl px-3 py-2 flex items-center justify-between text-[11px] font-mono"
              >
                <span className="text-zinc-500">
                  W{wIdx + 1} · {week.weekTrades}t
                </span>
                <span
                  className={
                    week.weekTrades === 0
                      ? 'text-zinc-600'
                      : week.weekPnl >= 0
                      ? 'text-emerald-400 font-semibold'
                      : 'text-rose-400 font-semibold'
                  }
                >
                  {week.weekTrades === 0 ? '$0' : formatCurrency(week.weekPnl, true)}
                </span>
              </div>
            ))}
          </div>
        </div>
      </AnimatePresence>
    </InteractiveGlassCard>
  );
};
