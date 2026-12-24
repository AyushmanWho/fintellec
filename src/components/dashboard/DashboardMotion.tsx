import { useEffect, useRef, useState } from "react";
import { formatMoneyDisplay } from "../../lib/dashboardEngine";

/**
 * Cubic ease-out interpolation for smooth tactile tabular number transitions.
 */
export function easeOutCubic(t: number): number {
  const clamped = Math.max(0, Math.min(1, t));
  return 1 - Math.pow(1 - clamped, 3);
}

export function interpolateNumber(from: number, to: number, progress: number): number {
  return from + (to - from) * easeOutCubic(progress);
}

export function prefersReducedMotion(): boolean {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") return false;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/**
 * Smoothly rolls a numeric value using requestAnimationFrame whenever `value` changes.
 * Respects `prefers-reduced-motion: reduce` and keeps layout rock-steady with tabular numerals.
 */
export function useAnimatedNumber(value: number, durationMs = 420): number {
  const [display, setDisplay] = useState<number>(value);
  const currentRef = useRef<number>(value);

  useEffect(() => {
    const startVal = currentRef.current;
    if (startVal === value) return;
    if (prefersReducedMotion() || durationMs <= 0) {
      currentRef.current = value;
      setDisplay(value);
      return;
    }

    let rafId = 0;
    const startTime = performance.now();

    const step = (now: number) => {
      const elapsed = now - startTime;
      const progress = Math.min(1, elapsed / durationMs);
      const next = interpolateNumber(startVal, value, progress);
      currentRef.current = next;
      setDisplay(next);
      if (progress < 1) {
        rafId = window.requestAnimationFrame(step);
      } else {
        currentRef.current = value;
        setDisplay(value);
      }
    };

    rafId = window.requestAnimationFrame(step);
    return () => window.cancelAnimationFrame(rafId);
  }, [value, durationMs]);

  return display;
}

export function AnimatedMoney({
  value,
  hideBalance,
  durationMs = 420,
  className,
}: {
  value: number;
  hideBalance: boolean;
  durationMs?: number;
  className?: string;
}) {
  const animated = useAnimatedNumber(value, durationMs);
  if (hideBalance) {
    return <span className={className}>{formatMoneyDisplay(value, true)}</span>;
  }
  return <span className={className}>{formatMoneyDisplay(Math.round(animated), false)}</span>;
}

export function AnimatedInt({
  value,
  suffix = "",
  durationMs = 420,
  className,
}: {
  value: number;
  suffix?: string;
  durationMs?: number;
  className?: string;
}) {
  const animated = useAnimatedNumber(value, durationMs);
  return (
    <span className={className}>
      {Math.round(animated)}
      {suffix}
    </span>
  );
}

export function AnimatedDecimal({
  value,
  decimals = 2,
  suffix = "",
  durationMs = 420,
  className,
}: {
  value: number;
  decimals?: number;
  suffix?: string;
  durationMs?: number;
  className?: string;
}) {
  const animated = useAnimatedNumber(value, durationMs);
  return (
    <span className={className}>
      {animated.toFixed(decimals)}
      {suffix}
    </span>
  );
}
