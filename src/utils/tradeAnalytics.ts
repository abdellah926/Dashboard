import {
  DailyCalendarStat,
  DashboardMetrics,
  EquityPoint,
  MarketType,
  TimeframeFilter,
  Trade,
  TradeSide,
  TradingSession,
} from '../types/trade';

export function sortTradesChronologically(trades: Trade[]): Trade[] {
  return [...trades].sort(
    (a, b) => new Date(a.exitTime).getTime() - new Date(b.exitTime).getTime()
  );
}

export function filterTradesByTimeframe(
  trades: Trade[],
  timeframe: TimeframeFilter
): Trade[] {
  const sorted = sortTradesChronologically(trades);
  if (timeframe === 'ALL' || sorted.length === 0) return sorted;

  const latestTs = new Date(sorted[sorted.length - 1].exitTime).getTime();
  const daysMap: Record<Exclude<TimeframeFilter, 'ALL'>, number> = {
    '7D': 7,
    '30D': 30,
    '90D': 90,
    '1Y': 365,
  };
  const cutoff = latestTs - daysMap[timeframe] * 24 * 60 * 60 * 1000;
  return sorted.filter((t) => new Date(t.exitTime).getTime() >= cutoff);
}

export function getDurationMinutes(entryIso: string, exitIso: string): number {
  const diff = new Date(exitIso).getTime() - new Date(entryIso).getTime();
  return Math.max(1, Math.round(diff / 60000));
}

export function formatDuration(minutes: number): string {
  if (minutes < 60) return `${minutes}m`;
  const hrs = Math.floor(minutes / 60);
  const mins = minutes % 60;
  if (hrs >= 24) {
    const days = Math.floor(hrs / 24);
    const remHrs = hrs % 24;
    return remHrs > 0 ? `${days}d ${remHrs}h` : `${days}d`;
  }
  return mins > 0 ? `${hrs}h ${mins}m` : `${hrs}h`;
}

export function formatCurrency(value: number, signed = false): string {
  const abs = Math.abs(value);
  const formatted = new Intl.NumberFormat('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(abs);

  if (value < 0) return `-$${formatted}`;
  if (signed && value > 0) return `+$${formatted}`;
  return `$${formatted}`;
}

export function formatPrice(price: number): string {
  if (price >= 1000) {
    return new Intl.NumberFormat('en-US', {
      minimumFractionDigits: 0,
      maximumFractionDigits: 2,
    }).format(price);
  }
  if (price >= 10) {
    return price.toFixed(2);
  }
  return price.toFixed(4);
}

export function formatDateTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(d);
}

export function formatShortDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
  }).format(d);
}

export function computeDashboardMetrics(
  trades: Trade[],
  startingBalance: number
): DashboardMetrics {
  const sorted = sortTradesChronologically(trades);

  let cumulativePnl = 0;
  let peakEquity = startingBalance;
  let maxDrawdownPct = 0;

  const equityCurve: EquityPoint[] = sorted.map((trade, index) => {
    cumulativePnl += trade.pnl;
    const equity = startingBalance + cumulativePnl;
    if (equity > peakEquity) peakEquity = equity;
    const drawdownPct =
      peakEquity > 0 ? ((peakEquity - equity) / peakEquity) * 100 : 0;
    if (drawdownPct > maxDrawdownPct) maxDrawdownPct = drawdownPct;

    return {
      index,
      trade,
      cumulativePnl,
      equity,
      drawdownPct,
      durationMinutes: getDurationMinutes(trade.entryTime, trade.exitTime),
    };
  });

  const totalTrades = sorted.length;
  const wins = sorted.filter((t) => t.pnl > 0);
  const losses = sorted.filter((t) => t.pnl < 0);
  const breakeven = sorted.filter((t) => t.pnl === 0);

  const grossProfit = wins.reduce((sum, t) => sum + t.pnl, 0);
  const grossLossAbs = Math.abs(losses.reduce((sum, t) => sum + t.pnl, 0));

  const winRate = totalTrades > 0 ? (wins.length / totalTrades) * 100 : 0;
  const profitFactor =
    grossLossAbs > 0 ? grossProfit / grossLossAbs : grossProfit > 0 ? 9.99 : 0;
  const expectancy = totalTrades > 0 ? cumulativePnl / totalTrades : 0;
  const avgWin = wins.length > 0 ? grossProfit / wins.length : 0;
  const avgLoss = losses.length > 0 ? -(grossLossAbs / losses.length) : 0;
  const largestWin =
    wins.length > 0 ? Math.max(...wins.map((t) => t.pnl)) : 0;
  const largestLoss =
    losses.length > 0 ? Math.min(...losses.map((t) => t.pnl)) : 0;
  const avgRMultiple =
    totalTrades > 0
      ? sorted.reduce((sum, t) => sum + t.rMultiple, 0) / totalTrades
      : 0;

  let currentStreak: { type: 'WIN' | 'LOSS' | 'NONE'; count: number } = {
    type: 'NONE',
    count: 0,
  };
  if (sorted.length > 0) {
    const last = sorted[sorted.length - 1];
    const targetType = last.pnl >= 0 ? 'WIN' : 'LOSS';
    let count = 0;
    for (let i = sorted.length - 1; i >= 0; i--) {
      const isWin = sorted[i].pnl >= 0;
      if (
        (targetType === 'WIN' && isWin) ||
        (targetType === 'LOSS' && !isWin)
      ) {
        count++;
      } else {
        break;
      }
    }
    currentStreak = { type: targetType, count };
  }

  const avgDiscipline =
    totalTrades > 0
      ? sorted.reduce((sum, t) => sum + t.disciplineScore, 0) / totalTrades
      : 0;

  // Trader Progression Score (0 - 100) derived from real portfolio KPIs
  const winScore = Math.min(30, (winRate / 65) * 30);
  const pfScore = Math.min(30, (Math.min(profitFactor, 3.0) / 3.0) * 30);
  const rScore = Math.min(20, (Math.max(0, Math.min(avgRMultiple, 2.0)) / 2.0) * 20);
  const discScore = Math.min(20, (avgDiscipline / 5) * 20);
  const progressionScore =
    totalTrades === 0 ? 0 : Math.round(winScore + pfScore + rScore + discScore);

  // Setup breakdown
  const setupMap = new Map<
    string,
    { trades: number; wins: number; netPnl: number; rSum: number }
  >();
  for (const t of sorted) {
    const prev = setupMap.get(t.setup) || {
      trades: 0,
      wins: 0,
      netPnl: 0,
      rSum: 0,
    };
    prev.trades += 1;
    if (t.pnl > 0) prev.wins += 1;
    prev.netPnl += t.pnl;
    prev.rSum += t.rMultiple;
    setupMap.set(t.setup, prev);
  }
  const setupStats = Array.from(setupMap.entries())
    .map(([setup, data]) => ({
      setup,
      trades: data.trades,
      wins: data.wins,
      winRate: (data.wins / data.trades) * 100,
      netPnl: data.netPnl,
      avgR: data.rSum / data.trades,
    }))
    .sort((a, b) => b.netPnl - a.netPnl);

  // Asset breakdown
  const assetMap = new Map<
    string,
    { market: MarketType; trades: number; wins: number; netPnl: number; volumeUsd: number }
  >();
  for (const t of sorted) {
    const prev = assetMap.get(t.symbol) || {
      market: t.market,
      trades: 0,
      wins: 0,
      netPnl: 0,
      volumeUsd: 0,
    };
    prev.trades += 1;
    if (t.pnl > 0) prev.wins += 1;
    prev.netPnl += t.pnl;
    prev.volumeUsd += Math.abs(t.entryPrice * t.quantity);
    assetMap.set(t.symbol, prev);
  }
  const assetStats = Array.from(assetMap.entries())
    .map(([symbol, data]) => ({
      symbol,
      market: data.market,
      trades: data.trades,
      wins: data.wins,
      netPnl: data.netPnl,
      volumeUsd: data.volumeUsd,
    }))
    .sort((a, b) => b.netPnl - a.netPnl);

  const currentBalance = startingBalance + cumulativePnl;
  const returnPct =
    startingBalance > 0 ? (cumulativePnl / startingBalance) * 100 : 0;

  return {
    netPnl: cumulativePnl,
    currentBalance,
    returnPct,
    totalTrades,
    winningTrades: wins.length,
    losingTrades: losses.length,
    breakevenTrades: breakeven.length,
    winRate,
    profitFactor,
    expectancy,
    avgWin,
    avgLoss,
    largestWin,
    largestLoss,
    avgRMultiple,
    maxDrawdownPct,
    currentStreak,
    progressionScore,
    equityCurve,
    setupStats,
    assetStats,
  };
}

export function buildCalendarStats(
  trades: Trade[]
): Map<string, DailyCalendarStat> {
  const map = new Map<string, DailyCalendarStat>();
  for (const t of trades) {
    const dateKey = t.exitTime.slice(0, 10);
    const existing = map.get(dateKey) || {
      dateKey,
      pnl: 0,
      tradeCount: 0,
      wins: 0,
      losses: 0,
      trades: [],
    };
    existing.pnl += t.pnl;
    existing.tradeCount += 1;
    if (t.pnl > 0) existing.wins += 1;
    else if (t.pnl < 0) existing.losses += 1;
    existing.trades.push(t);
    map.set(dateKey, existing);
  }
  return map;
}

/**
 * Compact QR Payload format:
 * TV1|<id>|<symbol>|<market>|<side>|<entryIso>|<exitIso>|<entryPrice>|<exitPrice>|<qty>|<fees>|<pnl>|<risk>|<setup>|<session>|<notes>
 * Also supports full JSON Trade or Trade[] payloads.
 */
export function encodeTradeToQRPayload(trade: Trade): string {
  const safeNotes = trade.notes.replace(/\|/g, '/').slice(0, 80);
  return [
    'TV1',
    trade.id,
    trade.symbol,
    trade.market,
    trade.side,
    trade.entryTime,
    trade.exitTime,
    trade.entryPrice,
    trade.exitPrice,
    trade.quantity,
    trade.fees,
    trade.pnl,
    trade.riskAmount,
    trade.setup,
    trade.session,
    safeNotes,
  ].join('|');
}

export function parseQRPayloadToTrades(raw: string): Trade[] {
  const trimmed = raw.trim();
  if (!trimmed) return [];

  // Format 1: Compact TV1 pipe format (one or multiple lines)
  if (trimmed.startsWith('TV1|')) {
    const lines = trimmed.split('\n').filter((l) => l.startsWith('TV1|'));
    const parsed: Trade[] = [];
    for (const line of lines) {
      const parts = line.split('|');
      if (parts.length < 13) continue;
      const [
        ,
        id,
        symbol,
        market,
        side,
        entryTime,
        exitTime,
        entryPriceStr,
        exitPriceStr,
        qtyStr,
        feesStr,
        pnlStr,
        riskStr,
        setup,
        session,
        notes,
      ] = parts;

      const entryPrice = Number(entryPriceStr);
      const exitPrice = Number(exitPriceStr);
      const quantity = Number(qtyStr);
      const fees = Number(feesStr) || 0;
      const pnl = Number(pnlStr);
      const riskAmount = Math.max(1, Number(riskStr) || 250);

      if (Number.isNaN(entryPrice) || Number.isNaN(exitPrice) || Number.isNaN(pnl)) {
        continue;
      }

      parsed.push({
        id: id || `QR-${Date.now().toString(36).toUpperCase()}`,
        symbol: symbol || 'BTC/USDT',
        market: (['Crypto', 'Forex', 'Futures', 'Stocks'].includes(market)
          ? market
          : 'Crypto') as MarketType,
        side: (side === 'SHORT' ? 'SHORT' : 'LONG') as TradeSide,
        entryTime: entryTime || new Date().toISOString(),
        exitTime: exitTime || new Date().toISOString(),
        entryPrice,
        exitPrice,
        quantity: Number.isNaN(quantity) ? 1 : quantity,
        fees,
        pnl,
        riskAmount,
        rMultiple: Number((pnl / riskAmount).toFixed(2)),
        setup: setup || 'QR Sync',
        session: (['Asia', 'London', 'NY AM', 'NY PM'].includes(session)
          ? session
          : 'NY AM') as TradingSession,
        disciplineScore: pnl >= 0 ? 5 : 4,
        notes: notes || 'Imported via automatic QR code scan.',
        source: 'qr-scan',
      });
    }
    return parsed;
  }

  // Format 2: JSON single trade or array of trades
  try {
    const json = JSON.parse(trimmed);
    const items = Array.isArray(json)
      ? json
      : Array.isArray(json.trades)
      ? json.trades
      : [json];

    const valid: Trade[] = [];
    for (const item of items) {
      if (!item || typeof item !== 'object' || !item.symbol) continue;
      const pnl = Number(item.pnl ?? 0);
      const riskAmount = Math.max(1, Number(item.riskAmount ?? 300));
      valid.push({
        id:
          String(item.id || '') ||
          `QR-${Date.now().toString(36).toUpperCase()}-${Math.floor(Math.random() * 99)}`,
        symbol: String(item.symbol),
        market: (['Crypto', 'Forex', 'Futures', 'Stocks'].includes(item.market)
          ? item.market
          : 'Crypto') as MarketType,
        side: (item.side === 'SHORT' ? 'SHORT' : 'LONG') as TradeSide,
        entryTime: String(item.entryTime || new Date().toISOString()),
        exitTime: String(item.exitTime || new Date().toISOString()),
        entryPrice: Number(item.entryPrice || 0),
        exitPrice: Number(item.exitPrice || 0),
        quantity: Number(item.quantity || 1),
        fees: Number(item.fees || 0),
        pnl,
        riskAmount,
        rMultiple: Number((item.rMultiple ?? pnl / riskAmount).toFixed(2)),
        setup: String(item.setup || 'QR Import'),
        session: (['Asia', 'London', 'NY AM', 'NY PM'].includes(item.session)
          ? item.session
          : 'NY AM') as TradingSession,
        disciplineScore: Number(item.disciplineScore || 4),
        notes: String(item.notes || 'Synced locally via QR code.'),
        source: 'qr-scan',
      });
    }
    return valid;
  } catch {
    return [];
  }
}
