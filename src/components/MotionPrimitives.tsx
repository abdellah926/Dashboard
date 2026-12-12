import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';

/* -------------------------------------------------------------------------- */
/* 0. useContainerWidth — Live ResizeObserver width tracker for any element   */
/* -------------------------------------------------------------------------- */
export function useContainerWidth<T extends HTMLElement = HTMLDivElement>() {
  const ref = useRef<T | null>(null);
  const [width, setWidth] = useState<number>(0);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    const update = () => {
      const next = Math.round(el.getBoundingClientRect().width);
      if (next > 0) setWidth(next);
    };

    update();

    if (typeof ResizeObserver !== 'undefined') {
      const observer = new ResizeObserver((entries) => {
        for (const entry of entries) {
          const next = Math.round(entry.contentRect.width);
          if (next > 0) setWidth(next);
        }
      });
      observer.observe(el);
      return () => observer.disconnect();
    }

    window.addEventListener('resize', update);
    return () => window.removeEventListener('resize', update);
  }, []);

  return { ref, width };
}

/* -------------------------------------------------------------------------- */
/* 1. TypewriterText — Sleek letter-by-letter reveal on mount / text change   */
/* -------------------------------------------------------------------------- */
interface TypewriterTextProps {
  text: string;
  className?: string;
  speedMs?: number;
  delayMs?: number;
  showCursor?: boolean;
}

export const TypewriterText: React.FC<TypewriterTextProps> = ({
  text,
  className = '',
  speedMs = 24,
  delayMs = 40,
  showCursor = true,
}) => {
  const [count, setCount] = useState(0);
  const [done, setDone] = useState(false);

  useEffect(() => {
    setCount(0);
    setDone(false);

    if (!text) {
      setDone(true);
      return;
    }

    let intervalId: number | undefined;
    const startTimer = window.setTimeout(() => {
      let current = 0;
      intervalId = window.setInterval(() => {
        current += 1;
        setCount(current);
        if (current >= text.length) {
          if (intervalId !== undefined) window.clearInterval(intervalId);
          setDone(true);
        }
      }, speedMs);
    }, delayMs);

    return () => {
      window.clearTimeout(startTimer);
      if (intervalId !== undefined) window.clearInterval(intervalId);
    };
  }, [text, speedMs, delayMs]);

  return (
    <span className={className}>
      {text.slice(0, count)}
      {showCursor && !done && (
        <span
          aria-hidden="true"
          className="inline-block w-[2px] h-[0.95em] ml-0.5 align-middle bg-emerald-400 animate-pulse"
        />
      )}
    </span>
  );
};

/* -------------------------------------------------------------------------- */
/* 2. AnimatedNumber — Gradual count-up from 0 (or previous) on open/change   */
/* -------------------------------------------------------------------------- */
interface AnimatedNumberProps {
  value: number;
  durationMs?: number;
  delayMs?: number;
  formatter: (val: number) => string;
  className?: string;
}

export const AnimatedNumber: React.FC<AnimatedNumberProps> = ({
  value,
  durationMs = 1050,
  delayMs = 0,
  formatter,
  className = '',
}) => {
  const [display, setDisplay] = useState(0);
  const prevValueRef = useRef<number>(0);
  const hasMountedRef = useRef(false);

  useEffect(() => {
    const startFrom = hasMountedRef.current ? prevValueRef.current : 0;
    hasMountedRef.current = true;
    const target = Number.isFinite(value) ? value : 0;

    let rafId = 0;
    let startTime: number | null = null;

    const timer = window.setTimeout(() => {
      const tick = (now: number) => {
        if (startTime === null) startTime = now;
        const elapsed = now - startTime;
        const progress = Math.min(1, elapsed / durationMs);
        // Smooth quartic ease-out
        const eased = 1 - Math.pow(1 - progress, 4);
        const current = startFrom + (target - startFrom) * eased;
        setDisplay(current);

        if (progress < 1) {
          rafId = requestAnimationFrame(tick);
        } else {
          setDisplay(target);
          prevValueRef.current = target;
        }
      };

      rafId = requestAnimationFrame(tick);
    }, delayMs);

    return () => {
      window.clearTimeout(timer);
      if (rafId) cancelAnimationFrame(rafId);
      prevValueRef.current = target;
    };
  }, [value, durationMs, delayMs]);

  return <span className={className}>{formatter(display)}</span>;
};

/* -------------------------------------------------------------------------- */
/* 3. ProgressRing — Animated SVG circular ring filling smoothly from 0%      */
/* -------------------------------------------------------------------------- */
interface ProgressRingProps {
  percentage: number;
  size?: number;
  strokeWidth?: number;
  color?: string;
  trackColor?: string;
  delay?: number;
  duration?: number;
  label?: React.ReactNode;
  className?: string;
}

export const ProgressRing: React.FC<ProgressRingProps> = ({
  percentage,
  size = 44,
  strokeWidth = 4,
  color = '#34D399',
  trackColor = 'rgba(255,255,255,0.08)',
  delay = 0.15,
  duration = 1.1,
  label,
  className = '',
}) => {
  const clamped = Math.max(0, Math.min(100, Number.isFinite(percentage) ? percentage : 0));
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const targetOffset = circumference - (clamped / 100) * circumference;

  return (
    <div
      className={`relative inline-flex items-center justify-center shrink-0 ${className}`}
      style={{ width: size, height: size }}
    >
      <svg width={size} height={size} className="-rotate-90 overflow-visible">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={trackColor}
          strokeWidth={strokeWidth}
        />
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          initial={{ strokeDashoffset: circumference }}
          animate={{ strokeDashoffset: targetOffset }}
          transition={{ duration, delay, ease: [0.22, 1, 0.36, 1] }}
          style={{
            filter: `drop-shadow(0 0 6px ${color}55)`,
          }}
        />
      </svg>
      {label !== undefined && (
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          {label}
        </div>
      )}
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* 4. InteractiveGlassCard — Staggered degree entrance + hover spotlight      */
/* -------------------------------------------------------------------------- */
interface InteractiveGlassCardProps {
  children: React.ReactNode;
  className?: string;
  order?: number;
  onClick?: () => void;
  clickable?: boolean;
  variant?: 'panel' | 'tile';
  clipContent?: boolean;
}

export const InteractiveGlassCard: React.FC<InteractiveGlassCardProps> = ({
  children,
  className = '',
  order = 0,
  onClick,
  clickable = Boolean(onClick),
  variant = 'panel',
  clipContent = false,
}) => {
  const cardRef = useRef<HTMLDivElement | null>(null);

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const el = cardRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    el.style.setProperty('--spot-x', `${e.clientX - rect.left}px`);
    el.style.setProperty('--spot-y', `${e.clientY - rect.top}px`);
  };

  return (
    <motion.div
      ref={cardRef}
      onMouseMove={handleMouseMove}
      onClick={onClick}
      initial={{ opacity: 0, y: 16, scale: 0.985 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{
        duration: 0.45,
        delay: order * 0.06,
        ease: [0.22, 1, 0.36, 1],
      }}
      whileHover={{
        y: -2,
        transition: { duration: 0.2, ease: 'easeOut' },
      }}
      whileTap={
        clickable
          ? {
              scale: 0.985,
              transition: { type: 'spring', stiffness: 520, damping: 28 },
            }
          : undefined
      }
      className={`${variant === 'panel' ? 'glass-panel' : 'glass-tile'} spotlight-card relative ${
        clipContent ? 'overflow-hidden' : ''
      } ${clickable ? 'cursor-pointer' : ''} ${className}`}
    >
      {children}
    </motion.div>
  );
};
