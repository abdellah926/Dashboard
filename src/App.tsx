import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Activity,
  BarChart3,
  BookOpen,
  Database,
  LayoutDashboard,
  Menu,
  Plus,
  QrCode,
  Search,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import { AssetPerformanceGrid } from './components/AssetPerformanceGrid';
import { DarkGlassOverview } from './components/DarkGlassOverview';
import { InteractiveEquityChart } from './components/InteractiveEquityChart';
import { KPIRibbon } from './components/KPIRibbon';
import { LocalVaultSettings } from './components/LocalVaultSettings';
import { LogTradeModal } from './components/LogTradeModal';
import { AnimatedNumber, TypewriterText } from './components/MotionPrimitives';
import { QRAutoScanner } from './components/QRAutoScanner';
import { SessionAndSetupAnalytics } from './components/SessionAndSetupAnalytics';
import { TradeDetailDrawer } from './components/TradeDetailDrawer';
import { TradeLedgerTable } from './components/TradeLedgerTable';
import { TradingCalendar } from './components/TradingCalendar';
import { WinLossDonutCard } from './components/WinLossDonutCard';
import { useLocalTrades } from './hooks/useLocalTrades';
import { NavTab, TimeframeFilter, Trade } from './types/trade';
import {
  computeDashboardMetrics,
  filterTradesByTimeframe,
} from './utils/tradeAnalytics';

const PLATFORM_NAV: Array<{
  id: NavTab;
  label: string;
  shortLabel: string;
  icon: typeof LayoutDashboard;
}> = [
  { id: 'overview', label: 'Dashboard', shortLabel: 'Home', icon: LayoutDashboard },
  { id: 'analytics', label: 'Analytics & Equity', shortLabel: 'Analytics', icon: BarChart3 },
  { id: 'journal', label: 'Calendar & Journal', shortLabel: 'Journal', icon: BookOpen },
  { id: 'scanner', label: 'QR Auto-Scan', shortLabel: 'QR Scan', icon: QrCode },
];

const MOBILE_NAV: Array<{
  id: NavTab;
  shortLabel: string;
  icon: typeof LayoutDashboard;
}> = [
  { id: 'overview', shortLabel: 'Home', icon: LayoutDashboard },
  { id: 'analytics', shortLabel: 'Analytics', icon: BarChart3 },
  { id: 'journal', shortLabel: 'Journal', icon: BookOpen },
  { id: 'scanner', shortLabel: 'QR Scan', icon: QrCode },
  { id: 'vault', shortLabel: 'Vault', icon: Database },
];

const SECTION_VARIANTS: Record<
  NavTab,
  {
    initial: Record<string, number | string>;
    animate: Record<string, number | string>;
    exit: Record<string, number | string>;
  }
> = {
  overview: {
    initial: { opacity: 0, y: 18, scale: 0.985, filter: 'blur(4px)' },
    animate: { opacity: 1, y: 0, scale: 1, filter: 'blur(0px)' },
    exit: { opacity: 0, y: -12, scale: 0.99, filter: 'blur(3px)' },
  },
  analytics: {
    initial: { opacity: 0, x: 24, filter: 'blur(4px)' },
    animate: { opacity: 1, x: 0, filter: 'blur(0px)' },
    exit: { opacity: 0, x: -20, filter: 'blur(3px)' },
  },
  journal: {
    initial: { opacity: 0, y: 22, scale: 0.985, filter: 'blur(4px)' },
    animate: { opacity: 1, y: 0, scale: 1, filter: 'blur(0px)' },
    exit: { opacity: 0, y: -14, scale: 0.99, filter: 'blur(3px)' },
  },
  scanner: {
    initial: { opacity: 0, scale: 0.95, filter: 'blur(6px)' },
    animate: { opacity: 1, scale: 1, filter: 'blur(0px)' },
    exit: { opacity: 0, scale: 1.02, filter: 'blur(4px)' },
  },
  vault: {
    initial: { opacity: 0, y: -14, scale: 0.98, filter: 'blur(4px)' },
    animate: { opacity: 1, y: 0, scale: 1, filter: 'blur(0px)' },
    exit: { opacity: 0, y: 12, scale: 0.985, filter: 'blur(3px)' },
  },
};

export default function App() {
  const {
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
  } = useLocalTrades();

  const [activeTab, setActiveTab] = useState<NavTab>('overview');
  const [timeframe, setTimeframe] = useState<TimeframeFilter>('ALL');
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [selectedTrade, setSelectedTrade] = useState<Trade | null>(null);
  const [isLogModalOpen, setIsLogModalOpen] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [globalQuery, setGlobalQuery] = useState('');
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const queriedTrades = useMemo(() => {
    const q = globalQuery.trim().toLowerCase();
    if (!q) return trades;
    return trades.filter((t) =>
      `${t.symbol} ${t.setup} ${t.market} ${t.notes}`.toLowerCase().includes(q)
    );
  }, [trades, globalQuery]);

  const filteredByTimeframe = useMemo(
    () => filterTradesByTimeframe(queriedTrades, timeframe),
    [queriedTrades, timeframe]
  );

  const metrics = useMemo(
    () => computeDashboardMetrics(filteredByTimeframe, profile.startingBalance),
    [filteredByTimeframe, profile.startingBalance]
  );

  const handleSelectNav = (tab: NavTab) => {
    setActiveTab(tab);
    setMobileNavOpen(false);
  };

  const activeLabel =
    activeTab === 'overview'
      ? 'Dashboard'
      : activeTab === 'analytics'
      ? 'Analytics & Equity'
      : activeTab === 'journal'
      ? 'Calendar & Journal'
      : activeTab === 'scanner'
      ? 'QR Auto-Scan'
      : 'Local Vault';

  const activeVariant = SECTION_VARIANTS[activeTab];

  return (
    <div className="min-h-screen flex bg-[#09090B] text-zinc-100 overflow-x-hidden">
      {/* Mobile Backdrop */}
      <AnimatePresence>
        {mobileNavOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="fixed inset-0 z-40 bg-black/75 backdrop-blur-xs lg:hidden"
            onClick={() => setMobileNavOpen(false)}
          />
        )}
      </AnimatePresence>

      {/* Left Sidebar (Desktop Sticky + Mobile Slide-Out Drawer) */}
      <aside
        className={`fixed lg:sticky top-0 left-0 z-50 h-screen w-[240px] shrink-0 bg-[#09090B] border-r border-white/[0.06] flex flex-col justify-between transition-transform duration-200 lg:translate-x-0 ${
          mobileNavOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="p-4 space-y-5">
          <motion.div
            initial={{ opacity: 0, x: -12 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
            className="flex items-center justify-between px-1"
          >
            <motion.button
              type="button"
              onClick={() => handleSelectNav('overview')}
              whileHover={{ x: 2 }}
              whileTap={{ scale: 0.96 }}
              className="flex items-center gap-2.5 text-left cursor-pointer group"
            >
              <motion.div
                initial={{ scale: 0.6, rotate: -15 }}
                animate={{ scale: 1, rotate: 0 }}
                transition={{ type: 'spring', stiffness: 360, damping: 20, delay: 0.08 }}
                className="w-7 h-7 rounded-lg bg-white text-zinc-950 flex items-center justify-center shrink-0 group-hover:shadow-[0_0_16px_rgba(255,255,255,0.35)] transition-shadow"
              >
                <Activity className="w-4 h-4 stroke-[2.5]" />
              </motion.div>
              <TypewriterText
                text="TradeVault"
                speedMs={35}
                delayMs={100}
                className="text-sm font-display font-semibold tracking-tight text-white"
              />
            </motion.button>

            <motion.button
              type="button"
              onClick={() => setMobileNavOpen(false)}
              whileTap={{ scale: 0.9 }}
              aria-label="Close sidebar"
              className="p-1.5 rounded-lg text-zinc-400 hover:text-white lg:hidden cursor-pointer"
            >
              <X className="w-4 h-4" />
            </motion.button>
          </motion.div>

          {/* Search Input with Cmd+K */}
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.38, delay: 0.08 }}
            className="relative group"
          >
            <Search className="w-3.5 h-3.5 text-zinc-500 group-focus-within:text-zinc-200 transition-colors absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              ref={searchInputRef}
              type="text"
              value={globalQuery}
              onChange={(e) => setGlobalQuery(e.target.value)}
              placeholder="Search..."
              className="w-full pl-8 pr-12 py-2 text-xs rounded-lg bg-white/[0.04] border border-white/[0.07] text-white placeholder:text-zinc-500 focus:outline-none focus:ring-1 focus:ring-white/25 focus:bg-white/[0.06] transition-all"
            />
            <span className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 px-1.5 py-0.5 rounded bg-white/[0.07] text-[10px] font-mono text-zinc-400">
              ⌘K
            </span>
          </motion.div>

          {/* Platform Nav Group */}
          <div>
            <div className="px-2.5 mb-2 text-[11px] font-medium text-zinc-500">
              Platform
            </div>
            <nav className="space-y-1">
              {PLATFORM_NAV.map((item, idx) => {
                const Icon = item.icon;
                const isActive = activeTab === item.id;
                return (
                  <motion.button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelectNav(item.id)}
                    initial={{ opacity: 0, x: -14 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{
                      duration: 0.35,
                      delay: 0.12 + idx * 0.05,
                      ease: [0.22, 1, 0.36, 1],
                    }}
                    whileHover={{ x: 3 }}
                    whileTap={{ scale: 0.97 }}
                    className={`relative w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap group ${
                      isActive ? 'text-white' : 'text-zinc-400 hover:text-zinc-100'
                    }`}
                  >
                    {isActive && (
                      <motion.div
                        layoutId="sidebarActivePill"
                        transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                        className="absolute inset-0 rounded-lg sidebar-active-glass"
                      />
                    )}
                    <Icon
                      className={`relative z-10 w-4 h-4 shrink-0 transition-transform duration-200 group-hover:scale-110 ${
                        isActive ? 'text-white' : 'text-zinc-400 group-hover:text-zinc-200'
                      }`}
                    />
                    <span className="relative z-10">{item.label}</span>
                  </motion.button>
                );
              })}
            </nav>
          </div>

          {/* System / Local Vault Group */}
          <div>
            <div className="px-2.5 mb-2 text-[11px] font-medium text-zinc-500">
              System
            </div>
            <motion.button
              type="button"
              onClick={() => handleSelectNav('vault')}
              initial={{ opacity: 0, x: -14 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.35, delay: 0.34, ease: [0.22, 1, 0.36, 1] }}
              whileHover={{ x: 3 }}
              whileTap={{ scale: 0.97 }}
              className={`relative w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap group ${
                activeTab === 'vault'
                  ? 'text-white'
                  : 'text-zinc-400 hover:text-zinc-100'
              }`}
            >
              {activeTab === 'vault' && (
                <motion.div
                  layoutId="sidebarActivePill"
                  transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                  className="absolute inset-0 rounded-lg sidebar-active-glass"
                />
              )}
              <Database className="relative z-10 w-4 h-4 shrink-0 transition-transform duration-200 group-hover:scale-110" />
              <span className="relative z-10">Local Vault</span>
            </motion.button>
          </div>
        </div>

        {/* Bottom Client Local Info Card */}
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, delay: 0.38, ease: [0.22, 1, 0.36, 1] }}
          className="p-4 space-y-3"
        >
          <motion.div
            whileHover={{ y: -2, borderColor: 'rgba(255,255,255,0.14)' }}
            className="glass-tile rounded-xl p-3.5 space-y-2 text-xs transition-colors"
          >
            <div className="font-medium text-zinc-200 flex items-center justify-between">
              <span>Local Client Mode</span>
              <span className="relative flex items-center justify-center">
                {isOnline ? (
                  <>
                    <span className="absolute w-3.5 h-3.5 rounded-full bg-emerald-400/25 animate-ping" />
                    <Wifi className="w-3.5 h-3.5 text-emerald-400 relative" />
                  </>
                ) : (
                  <WifiOff className="w-3.5 h-3.5 text-amber-400" />
                )}
              </span>
            </div>
            <div className="space-y-1 text-[11px] text-zinc-400 font-mono">
              <div>
                ·{' '}
                <AnimatedNumber
                  value={trades.length}
                  durationMs={850}
                  formatter={(v) => `${Math.round(v)}`}
                />{' '}
                trades saved locally
              </div>
              <div>
                ·{' '}
                <AnimatedNumber
                  value={scanHistory.length}
                  durationMs={850}
                  formatter={(v) => `${Math.round(v)}`}
                />{' '}
                QR sync scans
              </div>
              <div>· Offline cache active</div>
            </div>
          </motion.div>

          <div className="px-2 flex items-center justify-between text-[11px] text-zinc-500 font-mono">
            <span className="truncate">{profile.name}</span>
            <span>USD</span>
          </div>
        </motion.div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Clean Single-Row Workspace Top Bar */}
        <motion.header
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
          className="sticky top-0 z-30 bg-[#09090B]/90 backdrop-blur-md border-b border-white/[0.06]"
        >
          <div className="max-w-[1440px] mx-auto px-3.5 sm:px-6 lg:px-8 h-14 flex items-center justify-between gap-2 sm:gap-4">
            <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
              <motion.button
                type="button"
                onClick={() => setMobileNavOpen(true)}
                whileTap={{ scale: 0.92 }}
                aria-label="Open menu"
                className="p-2 rounded-lg border border-white/10 text-zinc-300 hover:bg-white/[0.06] lg:hidden cursor-pointer shrink-0"
              >
                <Menu className="w-4 h-4" />
              </motion.button>
              <h1 className="text-sm sm:text-base font-display font-semibold text-white truncate">
                <TypewriterText key={activeTab} text={activeLabel} speedMs={26} delayMs={30} />
              </h1>
            </div>

            <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
              <motion.button
                type="button"
                onClick={() => handleSelectNav('scanner')}
                whileHover={{ y: -1.5, scale: 1.02 }}
                whileTap={{ scale: 0.94 }}
                transition={{ type: 'spring', stiffness: 450, damping: 24 }}
                className="group inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] border border-white/10 hover:border-emerald-400/35 text-xs font-medium text-zinc-200 transition-colors cursor-pointer whitespace-nowrap"
              >
                <QrCode className="w-3.5 h-3.5 text-emerald-400 transition-transform duration-200 group-hover:scale-110 group-hover:rotate-6" />
                <span className="hidden sm:inline">Auto Scan QR</span>
                <span className="sm:hidden">QR</span>
              </motion.button>

              <motion.button
                type="button"
                onClick={() => setIsLogModalOpen(true)}
                whileHover={{ y: -1.5, scale: 1.02 }}
                whileTap={{ scale: 0.94 }}
                transition={{ type: 'spring', stiffness: 450, damping: 24 }}
                className="group inline-flex items-center gap-1.5 px-3 sm:px-3.5 py-1.5 rounded-lg bg-white hover:bg-zinc-200 text-zinc-950 text-xs font-semibold shadow-[0_0_0_rgba(255,255,255,0)] hover:shadow-[0_0_20px_rgba(255,255,255,0.2)] transition-all cursor-pointer whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5 stroke-[2.5] transition-transform duration-200 group-hover:rotate-90" />
                <span>Log Trade</span>
              </motion.button>
            </div>
          </div>
        </motion.header>

        {/* Active Section Viewport with Harmonized Responsive Spacing */}
        <main className="flex-1 max-w-[1440px] w-full mx-auto px-3.5 sm:px-6 lg:px-8 pt-4 sm:pt-6 pb-24 lg:pb-8">
          <AnimatePresence mode="wait">
            <motion.div
              key={activeTab}
              initial={activeVariant.initial}
              animate={activeVariant.animate}
              exit={activeVariant.exit}
              transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
            >
              {activeTab === 'overview' && (
                <DarkGlassOverview
                  metrics={metrics}
                  startingBalance={profile.startingBalance}
                  trades={queriedTrades}
                  timeframe={timeframe}
                  onTimeframeChange={setTimeframe}
                  onSelectTrade={setSelectedTrade}
                  onOpenJournal={() => setActiveTab('journal')}
                />
              )}

              {activeTab === 'analytics' && (
                <div className="space-y-4 sm:space-y-5">
                  <KPIRibbon metrics={metrics} profile={profile} />
                  <InteractiveEquityChart
                    points={metrics.equityCurve}
                    startingBalance={profile.startingBalance}
                    timeframe={timeframe}
                    onTimeframeChange={setTimeframe}
                    onSelectTrade={setSelectedTrade}
                  />
                  <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-12 gap-4 sm:gap-5 items-stretch">
                    <div className="xl:col-span-4">
                      <WinLossDonutCard metrics={metrics} />
                    </div>
                    <div className="xl:col-span-4">
                      <AssetPerformanceGrid metrics={metrics} />
                    </div>
                    <div className="md:col-span-2 xl:col-span-4">
                      <SessionAndSetupAnalytics
                        metrics={metrics}
                        trades={filteredByTimeframe}
                      />
                    </div>
                  </div>
                </div>
              )}

              {activeTab === 'journal' && (
                <div className="space-y-4 sm:space-y-5">
                  <TradingCalendar
                    trades={queriedTrades}
                    selectedDate={selectedDate}
                    onSelectDate={setSelectedDate}
                  />
                  <TradeLedgerTable
                    trades={queriedTrades}
                    selectedDate={selectedDate}
                    onSelectTrade={setSelectedTrade}
                    onOpenNewTrade={() => setIsLogModalOpen(true)}
                  />
                </div>
              )}

              {activeTab === 'scanner' && (
                <QRAutoScanner
                  scanHistory={scanHistory}
                  onImportTrades={importTradesFromQR}
                />
              )}

              {activeTab === 'vault' && (
                <LocalVaultSettings
                  profile={profile}
                  trades={trades}
                  isOnline={isOnline}
                  onUpdateProfile={setProfile}
                  onImportJSON={importTradesFromJSON}
                  onResetDemo={resetToDemoData}
                  onClearAll={clearAllTrades}
                />
              )}
            </motion.div>
          </AnimatePresence>
        </main>
      </div>

      {/* Sleek Mobile Bottom Quick-Navigation Bar (Phones & Small Tablets < lg) */}
      <nav
        aria-label="Mobile quick navigation"
        className="lg:hidden fixed bottom-0 inset-x-0 z-40 px-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] pt-1.5 bg-[#09090B]/92 backdrop-blur-xl border-t border-white/[0.08]"
      >
        <div className="grid grid-cols-5 gap-1 max-w-md mx-auto">
          {MOBILE_NAV.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <motion.button
                key={item.id}
                type="button"
                onClick={() => handleSelectNav(item.id)}
                whileTap={{ scale: 0.9 }}
                className={`relative flex flex-col items-center justify-center gap-0.5 py-1.5 rounded-xl text-[10px] font-medium cursor-pointer transition-colors ${
                  isActive ? 'text-white' : 'text-zinc-500 hover:text-zinc-300'
                }`}
              >
                {isActive && (
                  <motion.span
                    layoutId="mobileBottomNavPill"
                    transition={{ type: 'spring', stiffness: 440, damping: 32 }}
                    className="absolute inset-0 rounded-xl bg-white/[0.09] border border-white/[0.1]"
                  />
                )}
                <Icon className="relative z-10 w-4 h-4" />
                <span className="relative z-10 truncate max-w-full px-1">
                  {item.shortLabel}
                </span>
              </motion.button>
            );
          })}
        </div>
      </nav>

      {/* Trade Detail Drawer */}
      <TradeDetailDrawer
        trade={selectedTrade}
        onClose={() => setSelectedTrade(null)}
        onUpdateTrade={(updated) => {
          updateTrade(updated);
          setSelectedTrade(updated);
        }}
        onDeleteTrade={deleteTrade}
      />

      {/* Manual Trade Entry Modal */}
      <LogTradeModal
        isOpen={isLogModalOpen}
        onClose={() => setIsLogModalOpen(false)}
        onAddTrade={addTrade}
      />
    </div>
  );
}
