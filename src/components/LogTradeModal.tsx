import React, { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { X } from 'lucide-react';
import { MarketType, Trade, TradeSide, TradingSession } from '../types/trade';
import { TypewriterText } from './MotionPrimitives';

interface LogTradeModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAddTrade: (trade: Trade) => void;
}

export const LogTradeModal: React.FC<LogTradeModalProps> = ({
  isOpen,
  onClose,
  onAddTrade,
}) => {
  const nowLocal = new Date().toISOString().slice(0, 16);
  const twoHoursAgo = new Date(Date.now() - 2 * 3600 * 1000).toISOString().slice(0, 16);

  const [symbol, setSymbol] = useState('BTC/USDT');
  const [market, setMarket] = useState<MarketType>('Crypto');
  const [side, setSide] = useState<TradeSide>('LONG');
  const [entryTime, setEntryTime] = useState(twoHoursAgo);
  const [exitTime, setExitTime] = useState(nowLocal);
  const [entryPrice, setEntryPrice] = useState('98500');
  const [exitPrice, setExitPrice] = useState('100250');
  const [quantity, setQuantity] = useState('0.5');
  const [fees, setFees] = useState('18');
  const [riskAmount, setRiskAmount] = useState('350');
  const [setup, setSetup] = useState('Liquidity Sweep');
  const [session, setSession] = useState<TradingSession>('NY AM');
  const [notes, setNotes] = useState('');

  const ep = Number(entryPrice) || 0;
  const xp = Number(exitPrice) || 0;
  const qty = Number(quantity) || 0;
  const feeVal = Number(fees) || 0;
  const riskVal = Math.max(1, Number(riskAmount) || 250);

  const rawDiff = side === 'LONG' ? xp - ep : ep - xp;
  const computedPnl = Number((rawDiff * qty - feeVal).toFixed(2));
  const computedR = Number((computedPnl / riskVal).toFixed(2));

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const newTrade: Trade = {
      id: `TRD-${Date.now().toString(36).toUpperCase()}`,
      symbol: symbol.trim().toUpperCase() || 'BTC/USDT',
      market,
      side,
      entryTime: new Date(entryTime).toISOString(),
      exitTime: new Date(exitTime).toISOString(),
      entryPrice: ep,
      exitPrice: xp,
      quantity: qty,
      fees: feeVal,
      pnl: computedPnl,
      riskAmount: riskVal,
      rMultiple: computedR,
      setup,
      session,
      disciplineScore: computedPnl >= 0 ? 5 : 4,
      notes: notes.trim() || 'Logged manually in local TradeVault.',
      source: 'manual',
    };
    onAddTrade(newTrade);
    onClose();
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          key="log-modal-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          onClick={(e) => {
            if (e.target === e.currentTarget) onClose();
          }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-xs p-4"
        >
          <motion.div
            key="log-modal-card"
            initial={{ opacity: 0, scale: 0.94, y: 16 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.94, y: 12 }}
            transition={{ type: 'spring', stiffness: 400, damping: 30 }}
            className="w-full max-w-lg rounded-2xl glass-popover overflow-hidden"
          >
            <div className="px-6 py-4 border-b border-white/[0.08] flex items-center justify-between">
              <div>
                <h3 className="text-base font-display font-semibold text-white">
                  <TypewriterText
                    text="Log New Trade Execution"
                    speedMs={24}
                    delayMs={40}
                  />
                </h3>
                <p className="text-xs text-zinc-400">
                  Saved directly to your browser&apos;s local offline vault
                </p>
              </div>
              <motion.button
                type="button"
                whileHover={{ rotate: 90 }}
                whileTap={{ scale: 0.88 }}
                onClick={onClose}
                aria-label="Close modal"
                className="p-1.5 rounded-lg text-zinc-400 hover:bg-white/10 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </motion.button>
            </div>

            <form
              onSubmit={handleSubmit}
              className="p-6 space-y-4 max-h-[80vh] overflow-y-auto"
            >
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-zinc-400 mb-1">
                    Symbol
                  </label>
                  <input
                    type="text"
                    required
                    value={symbol}
                    onChange={(e) => setSymbol(e.target.value)}
                    className="w-full px-3 py-2 text-xs font-mono rounded-lg bg-white/[0.04] border border-white/10 text-white"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-zinc-400 mb-1">
                    Market
                  </label>
                  <select
                    value={market}
                    onChange={(e) => setMarket(e.target.value as MarketType)}
                    className="w-full px-3 py-2 text-xs rounded-lg bg-[#141417] border border-white/10 text-white"
                  >
                    <option value="Crypto">Crypto</option>
                    <option value="Forex">Forex</option>
                    <option value="Futures">Futures</option>
                    <option value="Stocks">Stocks</option>
                  </select>
                </div>

                <div className="col-span-2 sm:col-span-1">
                  <label className="block text-xs font-medium text-zinc-400 mb-1">
                    Direction
                  </label>
                  <div className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-white/[0.04] border border-white/10">
                    {(['LONG', 'SHORT'] as const).map((s) => (
                      <motion.button
                        key={s}
                        type="button"
                        whileTap={{ scale: 0.92 }}
                        onClick={() => setSide(s)}
                        className={`py-1 text-xs font-mono font-semibold rounded cursor-pointer transition-colors ${
                          side === s
                            ? s === 'LONG'
                              ? 'bg-emerald-500 text-zinc-950'
                              : 'bg-amber-400 text-zinc-950'
                            : 'text-zinc-400'
                        }`}
                      >
                        {s}
                      </motion.button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-zinc-400 mb-1">
                    Entry Time
                  </label>
                  <input
                    type="datetime-local"
                    required
                    value={entryTime}
                    onChange={(e) => setEntryTime(e.target.value)}
                    className="w-full px-3 py-2 text-xs font-mono rounded-lg bg-white/[0.04] border border-white/10 text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-zinc-400 mb-1">
                    Exit Time
                  </label>
                  <input
                    type="datetime-local"
                    required
                    value={exitTime}
                    onChange={(e) => setExitTime(e.target.value)}
                    className="w-full px-3 py-2 text-xs font-mono rounded-lg bg-white/[0.04] border border-white/10 text-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block text-xs font-medium text-zinc-400 mb-1">
                    Entry Price
                  </label>
                  <input
                    type="number"
                    step="any"
                    required
                    value={entryPrice}
                    onChange={(e) => setEntryPrice(e.target.value)}
                    className="w-full px-3 py-2 text-xs font-mono rounded-lg bg-white/[0.04] border border-white/10 text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-zinc-400 mb-1">
                    Exit Price
                  </label>
                  <input
                    type="number"
                    step="any"
                    required
                    value={exitPrice}
                    onChange={(e) => setExitPrice(e.target.value)}
                    className="w-full px-3 py-2 text-xs font-mono rounded-lg bg-white/[0.04] border border-white/10 text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-zinc-400 mb-1">
                    Quantity
                  </label>
                  <input
                    type="number"
                    step="any"
                    required
                    value={quantity}
                    onChange={(e) => setQuantity(e.target.value)}
                    className="w-full px-3 py-2 text-xs font-mono rounded-lg bg-white/[0.04] border border-white/10 text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-zinc-400 mb-1">
                    Fees ($)
                  </label>
                  <input
                    type="number"
                    step="any"
                    value={fees}
                    onChange={(e) => setFees(e.target.value)}
                    className="w-full px-3 py-2 text-xs font-mono rounded-lg bg-white/[0.04] border border-white/10 text-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-zinc-400 mb-1">
                    Risk ($)
                  </label>
                  <input
                    type="number"
                    step="any"
                    value={riskAmount}
                    onChange={(e) => setRiskAmount(e.target.value)}
                    className="w-full px-3 py-2 text-xs font-mono rounded-lg bg-white/[0.04] border border-white/10 text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-zinc-400 mb-1">
                    Setup
                  </label>
                  <select
                    value={setup}
                    onChange={(e) => setSetup(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-lg bg-[#141417] border border-white/10 text-white"
                  >
                    <option value="Liquidity Sweep">Liquidity Sweep</option>
                    <option value="Break & Retest">Break &amp; Retest</option>
                    <option value="ORB 15m">ORB 15m</option>
                    <option value="FVG Continuation">FVG Continuation</option>
                    <option value="VWAP Pullback">VWAP Pullback</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-zinc-400 mb-1">
                    Session
                  </label>
                  <select
                    value={session}
                    onChange={(e) => setSession(e.target.value as TradingSession)}
                    className="w-full px-3 py-2 text-xs rounded-lg bg-[#141417] border border-white/10 text-white"
                  >
                    <option value="Asia">Asia</option>
                    <option value="London">London</option>
                    <option value="NY AM">NY AM</option>
                    <option value="NY PM">NY PM</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-400 mb-1">
                  Execution Notes
                </label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Confluence, market structure, or emotional notes..."
                  className="w-full px-3 py-2 text-xs rounded-lg bg-white/[0.04] border border-white/10 text-white"
                />
              </div>

              <div className="flex items-center justify-between p-3 rounded-lg glass-tile text-xs font-mono">
                <span className="text-zinc-400">Calculated Net P&amp;L</span>
                <span
                  className={`font-semibold ${
                    computedPnl >= 0 ? 'text-emerald-400' : 'text-rose-400'
                  }`}
                >
                  {computedPnl >= 0 ? '+' : '-'}${Math.abs(computedPnl).toFixed(2)} (
                  {computedR >= 0 ? '+' : ''}
                  {computedR.toFixed(2)}R)
                </span>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.94 }}
                  onClick={onClose}
                  className="px-4 py-2 text-xs font-medium rounded-lg border border-white/10 text-zinc-300 cursor-pointer"
                >
                  Cancel
                </motion.button>
                <motion.button
                  type="submit"
                  whileHover={{ y: -1, scale: 1.02 }}
                  whileTap={{ scale: 0.95 }}
                  className="px-4 py-2 text-xs font-semibold rounded-lg bg-white hover:bg-zinc-200 text-zinc-950 cursor-pointer"
                >
                  Save Trade Locally
                </motion.button>
              </div>
            </form>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
