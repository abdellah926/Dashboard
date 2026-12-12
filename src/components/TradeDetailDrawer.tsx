import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import QRCode from 'qrcode';
import {
  ArrowDownRight,
  ArrowUpRight,
  Clock,
  LogIn,
  LogOut,
  Save,
  Trash2,
  X,
} from 'lucide-react';
import { Trade } from '../types/trade';
import {
  encodeTradeToQRPayload,
  formatCurrency,
  formatDateTime,
  formatDuration,
  formatPrice,
  getDurationMinutes,
} from '../utils/tradeAnalytics';
import { AnimatedNumber, TypewriterText } from './MotionPrimitives';

interface TradeDetailDrawerProps {
  trade: Trade | null;
  onClose: () => void;
  onUpdateTrade: (updated: Trade) => void;
  onDeleteTrade: (id: string) => void;
}

export const TradeDetailDrawer: React.FC<TradeDetailDrawerProps> = ({
  trade,
  onClose,
  onUpdateTrade,
  onDeleteTrade,
}) => {
  const [notes, setNotes] = useState('');
  const [discipline, setDiscipline] = useState(5);
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    if (!trade) return;
    setNotes(trade.notes);
    setDiscipline(trade.disciplineScore);
    setSavedNotice(false);

    const payload = encodeTradeToQRPayload(trade);
    QRCode.toDataURL(payload, {
      width: 220,
      margin: 2,
      color: { dark: '#09090B', light: '#FFFFFF' },
    })
      .then(setQrDataUrl)
      .catch(() => setQrDataUrl(''));
  }, [trade]);

  const handleSave = () => {
    if (!trade) return;
    onUpdateTrade({
      ...trade,
      notes,
      disciplineScore: discipline,
    });
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 1800);
  };

  return (
    <AnimatePresence>
      {trade && (
        <motion.div
          key="drawer-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.22 }}
          onClick={(e) => {
            if (e.target === e.currentTarget) onClose();
          }}
          className="fixed inset-0 z-50 flex justify-end bg-black/70 backdrop-blur-xs"
        >
          <motion.div
            key={`drawer-panel-${trade.id}`}
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', stiffness: 360, damping: 34 }}
            className="w-full max-w-md h-full bg-[#0E0E11]/95 backdrop-blur-2xl border-l border-white/[0.09] shadow-2xl flex flex-col overflow-hidden"
          >
            <div className="px-6 py-4 border-b border-white/[0.08] flex items-center justify-between">
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-lg font-display font-semibold text-white">
                    <TypewriterText text={trade.symbol} speedMs={28} delayMs={60} />
                  </h3>
                  <span
                    className={`text-xs font-mono font-semibold ${
                      trade.side === 'LONG' ? 'text-emerald-400' : 'text-amber-400'
                    }`}
                  >
                    {trade.side}
                  </span>
                </div>
                <p className="text-xs font-mono text-zinc-500">
                  {trade.id} · {trade.market} · {trade.session}
                </p>
              </div>
              <motion.button
                type="button"
                whileHover={{ rotate: 90 }}
                whileTap={{ scale: 0.88 }}
                onClick={onClose}
                aria-label="Close trade detail"
                className="p-2 rounded-lg text-zinc-400 hover:bg-white/10 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </motion.button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-6">
              <motion.div
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.32, delay: 0.08 }}
                className="flex items-center justify-between p-4 rounded-xl glass-tile"
              >
                <div>
                  <span className="text-xs text-zinc-400">Net Execution P&amp;L</span>
                  <div
                    className={`mt-1 text-2xl font-display font-semibold font-mono flex items-center gap-1 ${
                      trade.pnl >= 0 ? 'text-emerald-400' : 'text-rose-400'
                    }`}
                  >
                    {trade.pnl >= 0 ? (
                      <ArrowUpRight className="w-5 h-5" />
                    ) : (
                      <ArrowDownRight className="w-5 h-5" />
                    )}
                    <AnimatedNumber
                      value={trade.pnl}
                      durationMs={900}
                      delayMs={80}
                      formatter={(v) => formatCurrency(v, true)}
                    />
                  </div>
                </div>
                <div className="text-right font-mono">
                  <AnimatedNumber
                    value={trade.rMultiple}
                    durationMs={850}
                    delayMs={120}
                    formatter={(v) => `${v >= 0 ? '+' : ''}${v.toFixed(2)}R`}
                    className={`text-base font-semibold block ${
                      trade.rMultiple >= 0 ? 'text-emerald-400' : 'text-rose-400'
                    }`}
                  />
                  <div className="text-xs text-zinc-500">
                    Risk {formatCurrency(trade.riskAmount)}
                  </div>
                </div>
              </motion.div>

              <motion.div
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.32, delay: 0.14 }}
                className="space-y-2.5"
              >
                <h4 className="text-xs font-medium text-zinc-400">
                  Execution Timestamps &amp; Levels
                </h4>
                <div className="grid grid-cols-1 gap-2 text-xs font-mono">
                  <div className="flex items-center justify-between p-3 rounded-lg glass-tile">
                    <span className="inline-flex items-center gap-2 text-zinc-400">
                      <LogIn className="w-4 h-4 text-emerald-400" />
                      Entry
                    </span>
                    <span className="text-zinc-100">
                      {formatDateTime(trade.entryTime)} · ${formatPrice(trade.entryPrice)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between p-3 rounded-lg glass-tile">
                    <span className="inline-flex items-center gap-2 text-zinc-400">
                      <LogOut className="w-4 h-4 text-rose-400" />
                      Exit
                    </span>
                    <span className="text-zinc-100">
                      {formatDateTime(trade.exitTime)} · ${formatPrice(trade.exitPrice)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between p-3 rounded-lg glass-tile">
                    <span className="inline-flex items-center gap-2 text-zinc-400">
                      <Clock className="w-4 h-4 text-zinc-500" />
                      Hold · Qty · Fees
                    </span>
                    <span className="text-zinc-100">
                      {formatDuration(getDurationMinutes(trade.entryTime, trade.exitTime))}{' '}
                      · {trade.quantity} · ${trade.fees.toFixed(2)}
                    </span>
                  </div>
                </div>
              </motion.div>

              <motion.div
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.32, delay: 0.2 }}
                className="space-y-3"
              >
                <div className="flex items-center justify-between">
                  <label className="text-xs font-medium text-zinc-400">
                    Execution Discipline
                  </label>
                  <div className="flex items-center gap-1">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <motion.button
                        key={star}
                        type="button"
                        whileHover={{ scale: 1.12 }}
                        whileTap={{ scale: 0.88 }}
                        onClick={() => setDiscipline(star)}
                        className={`w-6 h-6 rounded text-xs font-mono font-semibold cursor-pointer transition-colors ${
                          star <= discipline
                            ? 'bg-white text-zinc-950'
                            : 'bg-white/[0.06] text-zinc-500'
                        }`}
                      >
                        {star}
                      </motion.button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-zinc-400 mb-1.5">
                    Trader Journal Notes ({trade.setup})
                  </label>
                  <textarea
                    rows={3}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    className="w-full rounded-lg bg-white/[0.04] border border-white/10 p-3 text-xs text-white focus:outline-none focus:ring-1 focus:ring-white/25"
                    placeholder="Write post-trade review..."
                  />
                </div>

                <motion.button
                  type="button"
                  whileHover={{ y: -1 }}
                  whileTap={{ scale: 0.96 }}
                  onClick={handleSave}
                  className="w-full py-2.5 px-4 rounded-lg bg-white hover:bg-zinc-200 text-zinc-950 text-xs font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <Save className="w-4 h-4" />
                  {savedNotice ? 'Saved Locally' : 'Save Journal Update'}
                </motion.button>
              </motion.div>

              {qrDataUrl && (
                <motion.div
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.32, delay: 0.26 }}
                  className="p-4 rounded-xl glass-tile flex items-center gap-4"
                >
                  <img
                    src={qrDataUrl}
                    alt={`QR code for ${trade.symbol}`}
                    className="w-24 h-24 rounded-lg bg-white p-1 shrink-0"
                  />
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-white">
                      Offline Trade QR Sync
                    </p>
                    <p className="mt-1 text-[11px] text-zinc-400 leading-relaxed">
                      Scan this QR code with another device running TradeVault to clone this trade locally without internet.
                    </p>
                  </div>
                </motion.div>
              )}
            </div>

            <div className="px-6 py-3.5 border-t border-white/[0.08] flex items-center justify-between">
              <motion.button
                type="button"
                whileTap={{ scale: 0.94 }}
                onClick={() => {
                  onDeleteTrade(trade.id);
                  onClose();
                }}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-rose-400 hover:underline cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Delete Trade
              </motion.button>
              <motion.button
                type="button"
                whileTap={{ scale: 0.94 }}
                onClick={onClose}
                className="px-4 py-1.5 text-xs font-medium rounded-lg border border-white/10 text-zinc-200 hover:bg-white/5 cursor-pointer"
              >
                Done
              </motion.button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
