import { useCallback, useEffect, useState } from 'react';
import { DEFAULT_PROFILE, SEED_TRADES } from '../data/seedTrades';
import { QRScanRecord, Trade, TraderProfile } from '../types/trade';

const STORAGE_KEYS = {
  TRADES: 'tradevault_trades_v1',
  PROFILE: 'tradevault_profile_v1',
  SCANS: 'tradevault_scans_v1',
} as const;

function readJsonFromStorage<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function useLocalTrades() {
  const [trades, setTrades] = useState<Trade[]>(() =>
    readJsonFromStorage<Trade[]>(STORAGE_KEYS.TRADES, SEED_TRADES)
  );
  const [profile, setProfile] = useState<TraderProfile>(() =>
    readJsonFromStorage<TraderProfile>(STORAGE_KEYS.PROFILE, DEFAULT_PROFILE)
  );
  const [scanHistory, setScanHistory] = useState<QRScanRecord[]>(() =>
    readJsonFromStorage<QRScanRecord[]>(STORAGE_KEYS.SCANS, [])
  );
  const [isOnline, setIsOnline] = useState<boolean>(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  // Enforce Dark Mode permanently
  useEffect(() => {
    document.documentElement.classList.add('dark');
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.TRADES, JSON.stringify(trades));
    } catch {
      // Ignore quota errors
    }
  }, [trades]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.PROFILE, JSON.stringify(profile));
    } catch {
      // Ignore quota errors
    }
  }, [profile]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.SCANS, JSON.stringify(scanHistory));
    } catch {
      // Ignore quota errors
    }
  }, [scanHistory]);

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  const addTrade = useCallback((trade: Trade) => {
    setTrades((prev) => [trade, ...prev]);
  }, []);

  const updateTrade = useCallback((updated: Trade) => {
    setTrades((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
  }, []);

  const deleteTrade = useCallback((id: string) => {
    setTrades((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const importTradesFromQR = useCallback(
    (
      incoming: Trade[],
      rawPayload: string,
      method: QRScanRecord['method']
    ): { added: number; duplicates: number } => {
      let added = 0;
      let duplicates = 0;

      setTrades((prev) => {
        const existingIds = new Set(prev.map((t) => t.id));
        const uniqueNew: Trade[] = [];
        for (const t of incoming) {
          if (existingIds.has(t.id)) {
            duplicates++;
          } else {
            existingIds.add(t.id);
            uniqueNew.push(t);
            added++;
          }
        }
        return uniqueNew.length > 0 ? [...uniqueNew, ...prev] : prev;
      });

      if (incoming.length > 0) {
        const record: QRScanRecord = {
          id: `SCN-${Date.now().toString(36).toUpperCase()}`,
          scannedAt: new Date().toISOString(),
          rawPayload,
          importedCount: incoming.length,
          symbols: Array.from(new Set(incoming.map((t) => t.symbol))),
          totalPnl: incoming.reduce((s, t) => s + t.pnl, 0),
          method,
        };
        setScanHistory((prev) => [record, ...prev].slice(0, 40));
      }

      return { added, duplicates };
    },
    []
  );

  const importTradesFromJSON = useCallback((incoming: Trade[]) => {
    setTrades((prev) => {
      const existingIds = new Set(prev.map((t) => t.id));
      const fresh = incoming.filter((t) => !existingIds.has(t.id));
      return [...fresh, ...prev];
    });
  }, []);

  const resetToDemoData = useCallback(() => {
    setTrades(SEED_TRADES);
    setProfile(DEFAULT_PROFILE);
    setScanHistory([]);
  }, []);

  const clearAllTrades = useCallback(() => {
    setTrades([]);
  }, []);

  return {
    trades,
    profile,
    setProfile,
    scanHistory,
    isOnline,
    addTrade,
    updateTrade,
    deleteTrade,
    importTradesFromQR,
    importTradesFromJSON,
    resetToDemoData,
    clearAllTrades,
  };
}
