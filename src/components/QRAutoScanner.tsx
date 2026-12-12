import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import jsQR from 'jsqr';
import QRCode from 'qrcode';
import {
  Camera,
  CameraOff,
  CheckCircle2,
  FileImage,
  History,
  QrCode,
  RefreshCw,
  ScanLine,
  Upload,
  Zap,
} from 'lucide-react';
import { QRScanRecord, Trade } from '../types/trade';
import {
  encodeTradeToQRPayload,
  formatCurrency,
  formatDateTime,
  parseQRPayloadToTrades,
} from '../utils/tradeAnalytics';
import {
  AnimatedNumber,
  InteractiveGlassCard,
  TypewriterText,
  useContainerWidth,
} from './MotionPrimitives';

interface QRAutoScannerProps {
  scanHistory: QRScanRecord[];
  onImportTrades: (
    trades: Trade[],
    rawPayload: string,
    method: QRScanRecord['method']
  ) => { added: number; duplicates: number };
}

const SAMPLE_QR_TRADES: Trade[] = [
  {
    id: `QR-BTC-${Math.floor(1000 + Math.random() * 9000)}`,
    symbol: 'BTC/USDT',
    market: 'Crypto',
    side: 'LONG',
    entryTime: '2026-12-11T08:15:00Z',
    exitTime: '2026-12-11T11:40:00Z',
    entryPrice: 99120,
    exitPrice: 101450,
    quantity: 0.5,
    fees: 22,
    pnl: 1143,
    riskAmount: 380,
    rMultiple: 3.01,
    setup: 'Liquidity Sweep',
    session: 'London',
    disciplineScore: 5,
    notes: 'Synced automatically via QR code.',
    source: 'qr-scan',
  },
  {
    id: `QR-XAU-${Math.floor(1000 + Math.random() * 9000)}`,
    symbol: 'XAU/USD',
    market: 'Forex',
    side: 'SHORT',
    entryTime: '2026-12-11T13:10:00Z',
    exitTime: '2026-12-11T14:25:00Z',
    entryPrice: 2694.5,
    exitPrice: 2701.2,
    quantity: 50,
    fees: 10,
    pnl: -345,
    riskAmount: 340,
    rMultiple: -1.01,
    setup: 'ORB 15m',
    session: 'NY AM',
    disciplineScore: 4,
    notes: 'Tight invalidation hit; imported automatically via QR.',
    source: 'qr-scan',
  },
];

export const QRAutoScanner: React.FC<QRAutoScannerProps> = ({
  scanHistory,
  onImportTrades,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);
  const lastScannedRef = useRef<{ payload: string; ts: number }>({
    payload: '',
    ts: 0,
  });

  const [cameraActive, setCameraActive] = useState(false);
  const [autoImport, setAutoImport] = useState(true);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [statusBanner, setStatusBanner] = useState<{
    type: 'success' | 'info' | 'error';
    message: string;
  } | null>(null);

  const [sampleIndex, setSampleIndex] = useState(0);
  const [generatedQrUrl, setGeneratedQrUrl] = useState('');
  const [manualPayload, setManualPayload] = useState('');
  const { ref: qrBoxRef, width: qrBoxWidth } = useContainerWidth<HTMLDivElement>();
  const isQrHorizontal = qrBoxWidth >= 380;

  const currentSampleTrade = useCallback((): Trade => {
    const base = SAMPLE_QR_TRADES[sampleIndex % SAMPLE_QR_TRADES.length];
    return {
      ...base,
      id: `QR-${base.symbol.replace('/', '')}-${Date.now().toString(36).slice(-4).toUpperCase()}`,
    };
  }, [sampleIndex]);

  const [previewTrade, setPreviewTrade] = useState<Trade>(() => currentSampleTrade());

  useEffect(() => {
    const t = currentSampleTrade();
    setPreviewTrade(t);
    const payload = encodeTradeToQRPayload(t);
    QRCode.toDataURL(payload, {
      width: 240,
      margin: 2,
      color: { dark: '#09090B', light: '#FFFFFF' },
    })
      .then(setGeneratedQrUrl)
      .catch(() => setGeneratedQrUrl(''));
  }, [currentSampleTrade]);

  const processDecodedPayload = useCallback(
    (raw: string, method: QRScanRecord['method']) => {
      const now = Date.now();
      if (
        raw === lastScannedRef.current.payload &&
        now - lastScannedRef.current.ts < 3500
      ) {
        return;
      }

      const parsed = parseQRPayloadToTrades(raw);
      if (parsed.length === 0) {
        setStatusBanner({
          type: 'error',
          message:
            'QR detected, but payload format was not recognized as a TradeVault execution.',
        });
        return;
      }

      lastScannedRef.current = { payload: raw, ts: now };

      if (!autoImport && method === 'camera') {
        setManualPayload(raw);
        setStatusBanner({
          type: 'info',
          message: `Detected ${parsed.length} trade(s) in frame. Click Import below to confirm.`,
        });
        return;
      }

      const res = onImportTrades(parsed, raw, method);
      if (res.added > 0) {
        const first = parsed[0];
        setStatusBanner({
          type: 'success',
          message: `Auto-imported ${res.added} trade (${first.symbol} ${first.side} ${formatCurrency(
            first.pnl,
            true
          )}) into your local vault.`,
        });
      } else {
        setStatusBanner({
          type: 'info',
          message: 'Trade already exists in your local history (duplicate skipped).',
        });
      }
    },
    [autoImport, onImportTrades]
  );

  const stopCamera = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraActive(false);
  }, []);

  const scanFrame = useCallback(() => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas || video.readyState !== video.HAVE_ENOUGH_DATA) {
      rafRef.current = requestAnimationFrame(scanFrame);
      return;
    }

    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return;

    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

    const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const code = jsQR(imageData.data, imageData.width, imageData.height, {
      inversionAttempts: 'dontInvert',
    });

    if (code && code.data) {
      processDecodedPayload(code.data, 'camera');
    }

    rafRef.current = requestAnimationFrame(scanFrame);
  }, [processDecodedPayload]);

  const startCamera = async () => {
    setCameraError(null);
    setStatusBanner(null);

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setCameraError(
        'Camera API is unavailable in this browser context. Use Image Upload or the QR Simulator instead.'
      );
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setCameraActive(true);
      rafRef.current = requestAnimationFrame(scanFrame);
    } catch {
      setCameraError(
        'Camera permission was denied or no camera was found. You can still auto-scan QR images or run the QR Simulator.'
      );
      stopCamera();
    }
  };

  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, [stopCamera]);

  const handleImageFile = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const offscreen = document.createElement('canvas');
        offscreen.width = img.width;
        offscreen.height = img.height;
        const ctx = offscreen.getContext('2d');
        if (!ctx) return;
        ctx.drawImage(img, 0, 0);
        const data = ctx.getImageData(0, 0, offscreen.width, offscreen.height);
        const code = jsQR(data.data, data.width, data.height);
        if (code && code.data) {
          processDecodedPayload(code.data, 'image');
        } else {
          setStatusBanner({
            type: 'error',
            message: 'No readable QR code found inside that image.',
          });
        }
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const handleSimulateAutoScan = () => {
    if (!generatedQrUrl) return;
    const img = new Image();
    img.onload = () => {
      const offscreen = document.createElement('canvas');
      offscreen.width = img.width;
      offscreen.height = img.height;
      const ctx = offscreen.getContext('2d');
      if (!ctx) return;
      ctx.drawImage(img, 0, 0);
      const data = ctx.getImageData(0, 0, offscreen.width, offscreen.height);
      const code = jsQR(data.data, data.width, data.height);
      if (code && code.data) {
        processDecodedPayload(code.data, 'simulator');
        setSampleIndex((i) => i + 1);
      }
    };
    img.src = generatedQrUrl;
  };

  const handleManualImport = (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualPayload.trim()) return;
    processDecodedPayload(manualPayload, 'simulator');
    setManualPayload('');
  };

  return (
    <div className="space-y-5">
      <AnimatePresence>
        {statusBanner && (
          <motion.div
            initial={{ opacity: 0, y: -10, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.98 }}
            transition={{ type: 'spring', stiffness: 420, damping: 28 }}
            className={`rounded-xl px-4 py-3 border text-xs flex items-center justify-between gap-3 ${
              statusBanner.type === 'success'
                ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                : statusBanner.type === 'error'
                ? 'bg-rose-500/10 border-rose-500/30 text-rose-300'
                : 'bg-white/[0.06] border-white/15 text-zinc-200'
            }`}
          >
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{statusBanner.message}</span>
            </div>
            <motion.button
              type="button"
              whileTap={{ scale: 0.9 }}
              onClick={() => setStatusBanner(null)}
              className="text-xs underline cursor-pointer shrink-0"
            >
              Dismiss
            </motion.button>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <InteractiveGlassCard
          order={0}
          className="lg:col-span-7 rounded-2xl p-5 sm:p-6 space-y-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-display font-semibold text-white">
                <TypewriterText
                  text="Automatic QR Code Scanner"
                  speedMs={24}
                  delayMs={50}
                />
              </h2>
              <p className="text-xs text-zinc-400">
                Continuous offline recognition — scan with camera or drop a QR screenshot
              </p>
            </div>

            <div className="flex items-center gap-2">
              <motion.button
                type="button"
                whileHover={{ y: -1 }}
                whileTap={{ scale: 0.94 }}
                onClick={() => setAutoImport((v) => !v)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer whitespace-nowrap ${
                  autoImport
                    ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-300'
                    : 'bg-white/[0.04] border-white/10 text-zinc-400'
                }`}
              >
                Auto-Import: {autoImport ? 'ON' : 'Manual'}
              </motion.button>

              {cameraActive ? (
                <motion.button
                  type="button"
                  whileHover={{ scale: 1.03 }}
                  whileTap={{ scale: 0.94 }}
                  onClick={stopCamera}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-rose-500 hover:bg-rose-400 text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
                >
                  <CameraOff className="w-3.5 h-3.5" />
                  Stop Lens
                </motion.button>
              ) : (
                <motion.button
                  type="button"
                  whileHover={{ y: -1, scale: 1.03 }}
                  whileTap={{ scale: 0.94 }}
                  onClick={startCamera}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-white hover:bg-zinc-200 text-zinc-950 text-xs font-semibold cursor-pointer whitespace-nowrap"
                >
                  <Camera className="w-3.5 h-3.5" />
                  Start Auto-Scan
                </motion.button>
              )}
            </div>
          </div>

          <div className="relative aspect-video w-full rounded-xl overflow-hidden bg-black/80 border border-white/[0.08] flex items-center justify-center">
            <video
              ref={videoRef}
              playsInline
              muted
              className={`w-full h-full object-cover ${cameraActive ? 'block' : 'hidden'}`}
            />
            <canvas ref={canvasRef} className="hidden" />

            {cameraActive ? (
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                <div className="w-40 h-40 sm:w-56 sm:h-56 rounded-2xl border-2 border-emerald-400/80 shadow-[0_0_0_9999px_rgba(0,0,0,0.5)] relative overflow-hidden">
                  <motion.div
                    animate={{ top: ['8%', '88%', '8%'] }}
                    transition={{ repeat: Infinity, duration: 2.2, ease: 'easeInOut' }}
                    className="absolute inset-x-0 flex items-center justify-center"
                  >
                    <ScanLine className="w-full h-6 text-emerald-400 drop-shadow-[0_0_8px_rgba(52,211,153,0.9)]" />
                  </motion.div>
                </div>
              </div>
            ) : (
              <div className="p-6 text-center max-w-sm">
                <motion.div
                  animate={{ scale: [1, 1.06, 1] }}
                  transition={{ repeat: Infinity, duration: 2.8, ease: 'easeInOut' }}
                  className="w-12 h-12 rounded-xl glass-tile flex items-center justify-center mx-auto mb-3"
                >
                  <QrCode className="w-6 h-6 text-emerald-400" />
                </motion.div>
                <p className="text-sm font-medium text-white">
                  Camera Scanner Standby
                </p>
                <p className="mt-1 text-xs text-zinc-400 leading-relaxed">
                  Click &ldquo;Start Auto-Scan&rdquo; for continuous live QR recognition, or drop a QR screenshot below.
                </p>
                {cameraError && (
                  <p className="mt-3 text-xs text-rose-400 bg-rose-500/10 border border-rose-500/20 rounded-lg p-2.5">
                    {cameraError}
                  </p>
                )}
              </div>
            )}
          </div>

          <motion.label
            whileHover={{ y: -2, borderColor: 'rgba(255,255,255,0.32)' }}
            whileTap={{ scale: 0.99 }}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              const file = e.dataTransfer.files?.[0];
              if (file) handleImageFile(file);
            }}
            className="flex items-center justify-between gap-4 p-4 rounded-xl border border-dashed border-white/15 glass-tile transition-colors cursor-pointer"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-lg bg-white/[0.06] flex items-center justify-center shrink-0">
                <FileImage className="w-4 h-4 text-emerald-400" />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-semibold text-white truncate">
                  Drop or upload a QR image screenshot
                </p>
                <p className="text-[11px] text-zinc-400">
                  Decodes PNG/JPG/WebP locally offline with zero network calls
                </p>
              </div>
            </div>
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/[0.08] border border-white/10 text-xs font-medium text-white shrink-0">
              <Upload className="w-3.5 h-3.5" />
              Browse
            </span>
            <input
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) handleImageFile(file);
                e.target.value = '';
              }}
            />
          </motion.label>
        </InteractiveGlassCard>

        <div className="lg:col-span-5 space-y-5">
          <InteractiveGlassCard order={1.2} className="rounded-2xl p-5 sm:p-6">
            <div className="flex items-center justify-between mb-3">
              <div>
                <h3 className="text-base font-display font-semibold text-white">
                  <TypewriterText
                    text="Instant QR Trade Generator"
                    speedMs={24}
                    delayMs={140}
                  />
                </h3>
                <p className="text-xs text-zinc-400">
                  Test auto-scanning or transfer trades across devices
                </p>
              </div>
              <motion.button
                type="button"
                whileHover={{ rotate: 180 }}
                whileTap={{ scale: 0.9 }}
                transition={{ duration: 0.3 }}
                onClick={() => setSampleIndex((i) => i + 1)}
                aria-label="Next sample trade QR"
                className="p-2 rounded-lg border border-white/10 text-zinc-400 hover:text-white cursor-pointer"
              >
                <RefreshCw className="w-4 h-4" />
              </motion.button>
            </div>

            <div
              ref={qrBoxRef}
              className={`flex gap-4 p-4 rounded-xl glass-tile overflow-hidden ${
                isQrHorizontal ? 'flex-row items-center' : 'flex-col items-center'
              }`}
            >
              {generatedQrUrl && (
                <motion.img
                  key={previewTrade.id}
                  initial={{ opacity: 0, scale: 0.88 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ type: 'spring', stiffness: 320, damping: 24 }}
                  whileHover={{ scale: 1.04 }}
                  src={generatedQrUrl}
                  alt={`QR Code for ${previewTrade.symbol}`}
                  className="w-32 h-32 rounded-lg bg-white p-1.5 shrink-0"
                />
              )}
              <div className="min-w-0 flex-1 w-full space-y-2 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5">
                  <span className="font-display font-semibold text-white truncate">
                    {previewTrade.symbol}
                  </span>
                  <AnimatedNumber
                    value={previewTrade.pnl}
                    durationMs={750}
                    formatter={(v) => formatCurrency(v, true)}
                    className={`font-mono font-semibold shrink-0 ${
                      previewTrade.pnl >= 0 ? 'text-emerald-400' : 'text-rose-400'
                    }`}
                  />
                </div>
                <div className="text-[11px] font-mono text-zinc-400 space-y-0.5">
                  <div className="truncate">
                    Side: {previewTrade.side} · {previewTrade.setup}
                  </div>
                  <div className="truncate">Entry: ${previewTrade.entryPrice}</div>
                  <div className="truncate">Exit: ${previewTrade.exitPrice}</div>
                </div>

                <motion.button
                  type="button"
                  whileHover={{ y: -1, scale: 1.01 }}
                  whileTap={{ scale: 0.96 }}
                  onClick={handleSimulateAutoScan}
                  className="w-full mt-2 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-white hover:bg-zinc-200 text-zinc-950 text-xs font-semibold transition-colors cursor-pointer text-center"
                >
                  <Zap className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">Run Auto-Scan on This QR</span>
                </motion.button>
              </div>
            </div>

            <form onSubmit={handleManualImport} className="mt-4 space-y-2">
              <label className="block text-xs font-medium text-zinc-400">
                Or paste QR payload (TV1 or JSON)
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={manualPayload}
                  onChange={(e) => setManualPayload(e.target.value)}
                  placeholder="TV1|ID|BTC/USDT|Crypto|LONG|..."
                  className="flex-1 min-w-0 px-3 py-2 text-xs font-mono rounded-lg bg-white/[0.04] border border-white/10 text-white"
                />
                <motion.button
                  type="submit"
                  whileHover={{ scale: 1.03 }}
                  whileTap={{ scale: 0.94 }}
                  className="px-3.5 py-2 text-xs font-semibold rounded-lg bg-white/[0.12] hover:bg-white/[0.18] text-white border border-white/10 cursor-pointer shrink-0"
                >
                  Import
                </motion.button>
              </div>
            </form>
          </InteractiveGlassCard>

          <InteractiveGlassCard order={2.2} className="rounded-2xl p-5">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <History className="w-4 h-4 text-zinc-400" />
                <h3 className="text-sm font-display font-semibold text-white">
                  Recent Local QR Scans
                </h3>
              </div>
              <span className="text-xs font-mono text-zinc-500">
                <AnimatedNumber
                  value={scanHistory.length}
                  durationMs={700}
                  formatter={(v) => `${Math.round(v)}`}
                />{' '}
                total
              </span>
            </div>

            {scanHistory.length === 0 ? (
              <p className="text-xs text-zinc-500 py-4 text-center">
                No QR imports recorded yet. Scan a code or run the test above.
              </p>
            ) : (
              <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                {scanHistory.map((item, idx) => (
                  <motion.div
                    key={item.id}
                    initial={{ opacity: 0, x: -10 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ duration: 0.25, delay: idx * 0.05 }}
                    whileHover={{ x: 3 }}
                    className="flex items-center justify-between p-2.5 rounded-lg glass-tile text-xs"
                  >
                    <div className="min-w-0">
                      <div className="font-medium text-zinc-200 truncate">
                        {item.symbols.join(', ')} ({item.importedCount})
                      </div>
                      <div className="text-[11px] font-mono text-zinc-500">
                        {formatDateTime(item.scannedAt)} · {item.method}
                      </div>
                    </div>
                    <span
                      className={`font-mono font-semibold shrink-0 ${
                        item.totalPnl >= 0 ? 'text-emerald-400' : 'text-rose-400'
                      }`}
                    >
                      {formatCurrency(item.totalPnl, true)}
                    </span>
                  </motion.div>
                ))}
              </div>
            )}
          </InteractiveGlassCard>
        </div>
      </div>
    </div>
  );
};
