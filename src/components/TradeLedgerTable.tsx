import React, { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import { ArrowDownRight, ArrowUpRight, QrCode, Search } from 'lucide-react';
import { MarketType, Trade } from '../types/trade';
import {
  formatCurrency,
  formatDateTime,
  formatDuration,
  formatPrice,
  getDurationMinutes,
} from '../utils/tradeAnalytics';
import {
  AnimatedNumber,
  InteractiveGlassCard,
  TypewriterText,
} from './MotionPrimitives';

interface TradeLedgerTableProps {
  trades: Trade[];
  selectedDate: string | null;
  onSelectTrade: (trade: Trade) => void;
  onOpenNewTrade: () => void;
}

type OutcomeFilter = 'ALL' | 'WIN' | 'LOSS';

export const TradeLedgerTable: React.FC<TradeLedgerTableProps> = ({
  trades,
  selectedDate,
  onSelectTrade,
  onOpenNewTrade,
}) => {
  const [search, setSearch] = useState('');
  const [outcome, setOutcome] = useState<OutcomeFilter>('ALL');
  const [marketFilter, setMarketFilter] = useState<'ALL' | MarketType>('ALL');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...trades]
      .sort(
        (a, b) =>
          new Date(b.exitTime).getTime() - new Date(a.exitTime).getTime()
      )
      .filter((t) => {
        if (selectedDate && !t.exitTime.startsWith(selectedDate)) return false;
        if (outcome === 'WIN' && t.pnl <= 0) return false;
        if (outcome === 'LOSS' && t.pnl >= 0) return false;
        if (marketFilter !== 'ALL' && t.market !== marketFilter) return false;
        if (q) {
          const hay = `${t.symbol} ${t.setup} ${t.notes} ${t.id}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      });
  }, [trades, selectedDate, outcome, marketFilter, search]);

  return (
    <InteractiveGlassCard order={1.5} className="rounded-2xl overflow-hidden">
      <div className="p-5 sm:p-6 border-b border-white/[0.07] flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h3 className="text-base font-display font-semibold text-white">
            <TypewriterText text="Local Trade History Ledger" speedMs={22} delayMs={100} />
          </h3>
          <p className="text-xs text-zinc-400">
            <AnimatedNumber
              value={filtered.length}
              durationMs={700}
              formatter={(v) => `${Math.round(v)}`}
            />{' '}
            execution{filtered.length === 1 ? '' : 's'} stored locally
            {selectedDate ? ` · Filtered on ${selectedDate}` : ''}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 sm:flex-initial min-w-[160px]">
            <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search symbol or setup..."
              className="w-full pl-8 pr-3 py-1.5 text-xs rounded-lg bg-white/[0.04] border border-white/[0.08] text-white placeholder:text-zinc-500 focus:outline-none focus:ring-1 focus:ring-white/25 sm:w-52 transition-all"
            />
          </div>

          <div className="inline-flex items-center p-1 rounded-lg bg-white/[0.04] border border-white/[0.07]">
            {(['ALL', 'WIN', 'LOSS'] as const).map((f) => (
              <motion.button
                key={f}
                type="button"
                onClick={() => setOutcome(f)}
                whileTap={{ scale: 0.93 }}
                className={`relative px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  outcome === f ? 'text-white' : 'text-zinc-400 hover:text-white'
                }`}
              >
                {outcome === f && (
                  <motion.span
                    layoutId="ledgerOutcomePill"
                    transition={{ type: 'spring', stiffness: 460, damping: 32 }}
                    className="absolute inset-0 rounded-md bg-white/[0.12]"
                  />
                )}
                <span className="relative z-10">
                  {f === 'ALL' ? 'All' : f === 'WIN' ? 'Wins' : 'Losses'}
                </span>
              </motion.button>
            ))}
          </div>

          <select
            value={marketFilter}
            onChange={(e) =>
              setMarketFilter(e.target.value as 'ALL' | MarketType)
            }
            aria-label="Filter by market"
            className="px-3 py-1.5 text-xs rounded-lg bg-[#141417] border border-white/10 text-zinc-200 focus:outline-none cursor-pointer"
          >
            <option value="ALL">All Markets</option>
            <option value="Crypto">Crypto</option>
            <option value="Forex">Forex</option>
            <option value="Futures">Futures</option>
            <option value="Stocks">Stocks</option>
          </select>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="p-10 text-center">
          <p className="text-sm font-medium text-zinc-300">
            No matching trades found
          </p>
          <p className="text-xs text-zinc-500 mt-1 mb-4">
            Adjust your filters, scan a QR trade payload, or log a new execution.
          </p>
          <motion.button
            type="button"
            whileHover={{ scale: 1.03 }}
            whileTap={{ scale: 0.95 }}
            onClick={onOpenNewTrade}
            className="px-4 py-2 text-xs font-semibold rounded-lg bg-white text-zinc-950 hover:bg-zinc-200 transition-colors cursor-pointer"
          >
            Log First Trade
          </motion.button>
        </div>
      ) : (
        <>
          {/* Mobile Stacked Trade Cards (< md) */}
          <div className="md:hidden p-3.5 space-y-2.5">
            {filtered.map((trade, idx) => {
              const isWin = trade.pnl >= 0;
              const duration = formatDuration(
                getDurationMinutes(trade.entryTime, trade.exitTime)
              );
              return (
                <motion.button
                  key={`mob-${trade.id}`}
                  type="button"
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.25, delay: Math.min(0.3, idx * 0.025) }}
                  whileTap={{ scale: 0.98 }}
                  onClick={() => onSelectTrade(trade)}
                  className="w-full text-left glass-tile rounded-xl p-3.5 space-y-2 hover:border-white/20 transition-colors cursor-pointer"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="font-display font-semibold text-sm text-white truncate">
                        {trade.symbol}
                      </span>
                      <span
                        className={`text-[10px] font-mono font-semibold ${
                          trade.side === 'LONG' ? 'text-emerald-400' : 'text-amber-400'
                        }`}
                      >
                        {trade.side}
                      </span>
                      {trade.source === 'qr-scan' && (
                        <QrCode className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                      )}
                    </div>
                    <span
                      className={`inline-flex items-center gap-0.5 text-sm font-mono font-semibold shrink-0 ${
                        isWin ? 'text-emerald-400' : 'text-rose-400'
                      }`}
                    >
                      {isWin ? (
                        <ArrowUpRight className="w-3.5 h-3.5" />
                      ) : (
                        <ArrowDownRight className="w-3.5 h-3.5" />
                      )}
                      {formatCurrency(trade.pnl, true)}
                    </span>
                  </div>

                  <div className="text-[11px] font-mono text-zinc-400 space-y-0.5">
                    <div className="flex items-center justify-between gap-2">
                      <span>In {formatDateTime(trade.entryTime)}</span>
                      <span className="text-zinc-200">${formatPrice(trade.entryPrice)}</span>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span>Out {formatDateTime(trade.exitTime)}</span>
                      <span className="text-zinc-200">${formatPrice(trade.exitPrice)}</span>
                    </div>
                  </div>

                  <div className="pt-1.5 border-t border-white/[0.06] flex items-center justify-between text-[11px] font-mono text-zinc-500">
                    <span>
                      {trade.setup} · {duration}
                    </span>
                    <span
                      className={
                        trade.rMultiple >= 0 ? 'text-emerald-400' : 'text-rose-400'
                      }
                    >
                      {trade.rMultiple >= 0 ? '+' : ''}
                      {trade.rMultiple.toFixed(2)}R
                    </span>
                  </div>
                </motion.button>
              );
            })}
          </div>

          {/* Desktop Table (>= md) */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-white/[0.07] text-[11px] font-medium text-zinc-400 bg-white/[0.02]">
                  <th className="py-3 px-5 whitespace-nowrap">Symbol</th>
                  <th className="py-3 px-3 whitespace-nowrap">Side</th>
                  <th className="py-3 px-3 whitespace-nowrap">Entry Time &amp; Price</th>
                  <th className="py-3 px-3 whitespace-nowrap">Exit Time &amp; Price</th>
                  <th className="py-3 px-3 whitespace-nowrap">Duration</th>
                  <th className="py-3 px-3 whitespace-nowrap">Setup</th>
                  <th className="py-3 px-3 whitespace-nowrap text-right">R-Mult</th>
                  <th className="py-3 px-5 whitespace-nowrap text-right">Net P&amp;L</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.05] text-xs">
                {filtered.map((trade, idx) => {
                  const isWin = trade.pnl >= 0;
                  const duration = formatDuration(
                    getDurationMinutes(trade.entryTime, trade.exitTime)
                  );
                  return (
                    <motion.tr
                      key={trade.id}
                      initial={{ opacity: 0, x: -10 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{
                        duration: 0.28,
                        delay: Math.min(0.45, idx * 0.03),
                        ease: [0.22, 1, 0.36, 1],
                      }}
                      whileHover={{ backgroundColor: 'rgba(255,255,255,0.045)' }}
                      whileTap={{ scale: 0.995 }}
                      onClick={() => onSelectTrade(trade)}
                      className="transition-colors cursor-pointer group"
                    >
                      <td className="py-3.5 px-5 whitespace-nowrap">
                        <div className="flex items-center gap-2">
                          <span className="font-display font-semibold text-white group-hover:translate-x-0.5 transition-transform">
                            {trade.symbol}
                          </span>
                          <span className="text-[11px] text-zinc-500">
                            {trade.market}
                          </span>
                          {trade.source === 'qr-scan' && (
                            <QrCode
                              className="w-3.5 h-3.5 text-emerald-400 shrink-0"
                              aria-label="Imported via QR"
                            />
                          )}
                        </div>
                      </td>
                      <td className="py-3.5 px-3 whitespace-nowrap font-mono font-semibold">
                        <span
                          className={
                            trade.side === 'LONG' ? 'text-emerald-400' : 'text-amber-400'
                          }
                        >
                          {trade.side}
                        </span>
                      </td>
                      <td className="py-3.5 px-3 whitespace-nowrap font-mono text-zinc-300">
                        <span>{formatDateTime(trade.entryTime)}</span>
                        <span className="text-zinc-600 mx-1.5">@</span>
                        <span>${formatPrice(trade.entryPrice)}</span>
                      </td>
                      <td className="py-3.5 px-3 whitespace-nowrap font-mono text-zinc-300">
                        <span>{formatDateTime(trade.exitTime)}</span>
                        <span className="text-zinc-600 mx-1.5">@</span>
                        <span>${formatPrice(trade.exitPrice)}</span>
                      </td>
                      <td className="py-3.5 px-3 whitespace-nowrap font-mono text-zinc-400">
                        {duration}
                      </td>
                      <td className="py-3.5 px-3 whitespace-nowrap text-zinc-300">
                        {trade.setup}
                      </td>
                      <td className="py-3.5 px-3 whitespace-nowrap text-right font-mono">
                        <span
                          className={
                            trade.rMultiple >= 0 ? 'text-emerald-400' : 'text-rose-400'
                          }
                        >
                          {trade.rMultiple >= 0 ? '+' : ''}
                          {trade.rMultiple.toFixed(2)}R
                        </span>
                      </td>
                      <td className="py-3.5 px-5 whitespace-nowrap text-right font-mono font-semibold">
                        <span
                          className={`inline-flex items-center justify-end gap-0.5 ${
                            isWin ? 'text-emerald-400' : 'text-rose-400'
                          }`}
                        >
                          {isWin ? (
                            <ArrowUpRight className="w-3.5 h-3.5" />
                          ) : (
                            <ArrowDownRight className="w-3.5 h-3.5" />
                          )}
                          {formatCurrency(trade.pnl, true)}
                        </span>
                      </td>
                    </motion.tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}
    </InteractiveGlassCard>
  );
};
