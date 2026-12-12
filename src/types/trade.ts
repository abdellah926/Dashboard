export type TradeSide = 'LONG' | 'SHORT';

export type MarketType = 'Crypto' | 'Forex' | 'Futures' | 'Stocks';

export type TradingSession = 'Asia' | 'London' | 'NY AM' | 'NY PM';

export interface Trade {
  id: string;
  symbol: string;
  market: MarketType;
  side: TradeSide;
  entryTime: string; // ISO string
  exitTime: string; // ISO string
  entryPrice: number;
  exitPrice: number;
  quantity: number;
  fees: number;
  pnl: number; // Net P&L in USD
  riskAmount: number; // Initial $ risk for R-multiple
  rMultiple: number;
  setup: string;
  session: TradingSession;
  disciplineScore: number; // 1 to 5
  notes: string;
  source: 'manual' | 'qr-scan' | 'seed' | 'import';
}

export interface TraderProfile {
  name: string;
  handle: string;
  startingBalance: number;
  targetBalance: number;
  currency: 'USD';
}

export interface QRScanRecord {
  id: string;
  scannedAt: string;
  rawPayload: string;
  importedCount: number;
  symbols: string[];
  totalPnl: number;
  method: 'camera' | 'image' | 'simulator';
}

export type TimeframeFilter = '7D' | '30D' | '90D' | '1Y' | 'ALL';

export type NavTab = 'overview' | 'analytics' | 'journal' | 'scanner' | 'vault';

export interface EquityPoint {
  index: number;
  trade: Trade;
  cumulativePnl: number;
  equity: number;
  drawdownPct: number;
  durationMinutes: number;
}

export interface DailyCalendarStat {
  dateKey: string; // YYYY-MM-DD
  pnl: number;
  tradeCount: number;
  wins: number;
  losses: number;
  trades: Trade[];
}

export interface DashboardMetrics {
  netPnl: number;
  currentBalance: number;
  returnPct: number;
  totalTrades: number;
  winningTrades: number;
  losingTrades: number;
  breakevenTrades: number;
  winRate: number;
  profitFactor: number;
  expectancy: number;
  avgWin: number;
  avgLoss: number;
  largestWin: number;
  largestLoss: number;
  avgRMultiple: number;
  maxDrawdownPct: number;
  currentStreak: { type: 'WIN' | 'LOSS' | 'NONE'; count: number };
  progressionScore: number; // 0-100 calculated from win rate, PF, R, discipline
  equityCurve: EquityPoint[];
  setupStats: Array<{
    setup: string;
    trades: number;
    wins: number;
    winRate: number;
    netPnl: number;
    avgR: number;
  }>;
  assetStats: Array<{
    symbol: string;
    market: MarketType;
    trades: number;
    wins: number;
    netPnl: number;
    volumeUsd: number;
  }>;
}
