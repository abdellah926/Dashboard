import React, { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import { Download, RotateCcw, Save, Trash2, Upload, Wifi, WifiOff } from 'lucide-react';
import { Trade, TraderProfile } from '../types/trade';
import { formatCurrency } from '../utils/tradeAnalytics';
import {
  AnimatedNumber,
  InteractiveGlassCard,
  ProgressRing,
  TypewriterText,
} from './MotionPrimitives';

interface LocalVaultSettingsProps {
  profile: TraderProfile;
  trades: Trade[];
  isOnline: boolean;
  onUpdateProfile: (next: TraderProfile) => void;
  onImportJSON: (trades: Trade[]) => void;
  onResetDemo: () => void;
  onClearAll: () => void;
}

export const LocalVaultSettings: React.FC<LocalVaultSettingsProps> = ({
  profile,
  trades,
  isOnline,
  onUpdateProfile,
  onImportJSON,
  onResetDemo,
  onClearAll,
}) => {
  const [name, setName] = useState(profile.name);
  const [startingBalance, setStartingBalance] = useState(
    String(profile.startingBalance)
  );
  const [targetBalance, setTargetBalance] = useState(
    String(profile.targetBalance)
  );
  const [feedback, setFeedback] = useState<string | null>(null);

  const storageBytes = new Blob([JSON.stringify({ profile, trades })]).size;
  const storageKb = Number((storageBytes / 1024).toFixed(1));

  const currentEquity = useMemo(() => {
    const netPnl = trades.reduce((acc, t) => acc + t.pnl, 0);
    return profile.startingBalance + netPnl;
  }, [trades, profile.startingBalance]);

  const goalProgressPct = useMemo(() => {
    const span = Math.max(1, profile.targetBalance - profile.startingBalance);
    return Math.max(
      0,
      Math.min(100, ((currentEquity - profile.startingBalance) / span) * 100)
    );
  }, [currentEquity, profile.startingBalance, profile.targetBalance]);

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdateProfile({
      ...profile,
      name: name.trim() || 'Trader',
      startingBalance: Math.max(100, Number(startingBalance) || 25000),
      targetBalance: Math.max(1000, Number(targetBalance) || 50000),
    });
    setFeedback('Trader profile saved locally.');
    setTimeout(() => setFeedback(null), 2200);
  };

  const handleExportBackup = () => {
    const payload = JSON.stringify(
      {
        exportedAt: new Date().toISOString(),
        profile,
        trades,
      },
      null,
      2
    );
    const blob = new Blob([payload], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `tradevault-local-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportFile = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        const list = Array.isArray(parsed)
          ? parsed
          : Array.isArray(parsed.trades)
          ? parsed.trades
          : [];
        if (list.length > 0) {
          onImportJSON(list as Trade[]);
          setFeedback(`Imported ${list.length} trade(s) from backup.`);
        } else {
          setFeedback('No valid trades found in JSON file.');
        }
      } catch {
        setFeedback('Invalid JSON backup file.');
      }
      setTimeout(() => setFeedback(null), 2500);
    };
    reader.readAsText(file);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
      <InteractiveGlassCard order={0} className="lg:col-span-6 rounded-2xl p-6">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="text-base font-display font-semibold text-white">
              <TypewriterText
                text="Local Client Profile & Capital Targets"
                speedMs={22}
                delayMs={60}
              />
            </h2>
            <p className="mt-0.5 text-xs text-zinc-400">
              Stored privately inside this browser&apos;s local storage
            </p>
          </div>
          <ProgressRing
            percentage={goalProgressPct}
            size={48}
            strokeWidth={4}
            color="#34D399"
            delay={0.2}
            label={
              <span className="text-[10px] font-mono font-semibold text-emerald-300">
                <AnimatedNumber
                  value={goalProgressPct}
                  durationMs={1000}
                  formatter={(v) => `${Math.round(v)}%`}
                />
              </span>
            }
          />
        </div>

        <form onSubmit={handleSaveProfile} className="mt-5 space-y-4">
          <div>
            <label className="block text-xs font-medium text-zinc-400 mb-1">
              Trader Display Name
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-3 py-2 text-xs rounded-lg bg-white/[0.04] border border-white/10 text-white"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-zinc-400 mb-1">
                Starting Capital ($)
              </label>
              <input
                type="number"
                value={startingBalance}
                onChange={(e) => setStartingBalance(e.target.value)}
                className="w-full px-3 py-2 text-xs font-mono rounded-lg bg-white/[0.04] border border-white/10 text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-zinc-400 mb-1">
                Target Goal ($)
              </label>
              <input
                type="number"
                value={targetBalance}
                onChange={(e) => setTargetBalance(e.target.value)}
                className="w-full px-3 py-2 text-xs font-mono rounded-lg bg-white/[0.04] border border-white/10 text-white"
              />
            </div>
          </div>

          <div className="p-3 rounded-xl glass-tile flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-xs font-mono">
            <span className="text-zinc-400">Current Progress to Goal</span>
            <span className="text-emerald-400 font-semibold">
              <AnimatedNumber
                value={currentEquity}
                durationMs={1000}
                formatter={(v) => formatCurrency(v)}
              />{' '}
              / {formatCurrency(profile.targetBalance)}
            </span>
          </div>

          <div className="flex items-center justify-between pt-2">
            <span className="text-xs text-emerald-400 font-medium">
              {feedback || ''}
            </span>
            <motion.button
              type="submit"
              whileHover={{ y: -1, scale: 1.03 }}
              whileTap={{ scale: 0.94 }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-white hover:bg-zinc-200 text-zinc-950 text-xs font-semibold cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" />
              Save Settings
            </motion.button>
          </div>
        </form>
      </InteractiveGlassCard>

      <InteractiveGlassCard order={1.2} className="lg:col-span-6 rounded-2xl p-5 sm:p-6 space-y-5">
        <div>
          <h2 className="text-base font-display font-semibold text-white">
            <TypewriterText
              text="Offline Storage & Data Portability"
              speedMs={22}
              delayMs={120}
            />
          </h2>
          <p className="mt-0.5 text-xs text-zinc-400">
            Zero cloud dependency — back up or restore your local trade history anytime
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          <div className="p-3.5 rounded-xl glass-tile">
            <span className="text-zinc-400">Client Mode</span>
            <div className="mt-1 flex items-center gap-1.5 font-mono font-semibold text-white">
              {isOnline ? (
                <>
                  <Wifi className="w-3.5 h-3.5 text-emerald-400" />
                  Offline Cache Ready
                </>
              ) : (
                <>
                  <WifiOff className="w-3.5 h-3.5 text-amber-400" />
                  Offline Local Active
                </>
              )}
            </div>
          </div>

          <div className="p-3.5 rounded-xl glass-tile">
            <span className="text-zinc-400">Local Footprint</span>
            <div className="mt-1 font-mono font-semibold text-white">
              <AnimatedNumber
                value={trades.length}
                durationMs={850}
                formatter={(v) => `${Math.round(v)}`}
              />{' '}
              trades ·{' '}
              <AnimatedNumber
                value={storageKb}
                durationMs={850}
                formatter={(v) => `${v.toFixed(1)} KB`}
              />
            </div>
          </div>
        </div>

        <div className="flex flex-wrap gap-2.5">
          <motion.button
            type="button"
            whileHover={{ y: -1, scale: 1.02 }}
            whileTap={{ scale: 0.94 }}
            onClick={handleExportBackup}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white hover:bg-zinc-200 text-zinc-950 text-xs font-semibold cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Export JSON Backup
          </motion.button>

          <motion.label
            whileHover={{ y: -1, scale: 1.02 }}
            whileTap={{ scale: 0.95 }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-white/10 bg-white/[0.04] hover:bg-white/[0.08] text-zinc-200 text-xs font-medium cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5" />
            Restore JSON
            <input
              type="file"
              accept="application/json"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) handleImportFile(f);
                e.target.value = '';
              }}
            />
          </motion.label>
        </div>

        <div className="pt-4 border-t border-white/[0.07] flex flex-wrap items-center justify-between gap-3">
          <motion.button
            type="button"
            whileTap={{ scale: 0.95 }}
            onClick={onResetDemo}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-300 hover:underline cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Restore Sample History
          </motion.button>

          <motion.button
            type="button"
            whileTap={{ scale: 0.95 }}
            onClick={onClearAll}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-rose-400 hover:underline cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Clear All Local Trades
          </motion.button>
        </div>
      </InteractiveGlassCard>
    </div>
  );
};
