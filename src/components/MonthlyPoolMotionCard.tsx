import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Pause, Play } from "lucide-react";
import { useMotionPreferences } from "../motion/CinematicMotion";
import {
  MONTH_CATEGORY_COLORS,
  MONTH_TIMELINE_EVENTS,
  type MonthDaySnapshot,
  computeMonthCategoryShares,
  formatINR,
  getNextAutoMonthStep,
} from "../lib/studentFinance";
import { updateStoryInteractiveState } from "../story/journey";

const MONTH_QUICK_DAYS = [1, 9, 17, 25, 30] as const;

const TONE_STYLE: Record<
  MonthDaySnapshot["statusTone"],
  {
    accent: string;
    headerColor: string;
    softBg: string;
    dot: string;
  }
> = {
  calm: {
    accent: "#167a67",
    headerColor: "#5fe3c6",
    softBg: "rgba(35, 158, 136, 0.14)",
    dot: "#1f9d85",
  },
  tight: {
    accent: "#a5630a",
    headerColor: "#fbbf24",
    softBg: "rgba(210, 135, 24, 0.16)",
    dot: "#d28718",
  },
  squeeze: {
    accent: "#9a2a38",
    headerColor: "#fb7185",
    softBg: "rgba(165, 52, 68, 0.16)",
    dot: "#b83b4c",
  },
};

function AnimatedINR({
  value,
  durationMs = 420,
}: {
  value: number;
  durationMs?: number;
}) {
  const { reducedMotion } = useMotionPreferences();
  const [shown, setShown] = useState(value);
  const currentRef = useRef(value);

  useEffect(() => {
    if (reducedMotion || currentRef.current === value) {
      currentRef.current = value;
      setShown(value);
      return;
    }

    const from = currentRef.current;
    const to = value;
    const start = performance.now();
    let rafId = 0;

    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / Math.max(120, durationMs));
      const eased = 1 - Math.pow(1 - t, 3);
      const next = Math.round(from + (to - from) * eased);
      currentRef.current = next;
      setShown(next);
      if (t < 1) {
        rafId = window.requestAnimationFrame(tick);
      } else {
        currentRef.current = to;
        setShown(to);
      }
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [durationMs, reducedMotion, value]);

  return <span className="tabular-nums">{formatINR(shown)}</span>;
}

export function MonthlyPoolMotionCard({
  monthDay,
  onChangeDay,
  snapshot,
  onChargeChange,
}: {
  monthDay: number;
  onChangeDay: (nextDay: number) => void;
  snapshot: MonthDaySnapshot;
  onChargeChange?: (ratio: number) => void;
}) {
  const { reducedMotion } = useMotionPreferences();
  const cardRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const [inView, setInView] = useState(false);
  const [userPaused, setUserPaused] = useState(false);
  const [inspectionHoldUntil, setInspectionHoldUntil] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [chargePhase, setChargePhase] = useState<"charging" | "ready">(
    reducedMotion ? "ready" : "charging",
  );
  const [chargeRatio, setChargeRatio] = useState<number>(reducedMotion ? 1 : 0);

  const isPlaying = !reducedMotion && !userPaused;
  const tone = TONE_STYLE[snapshot.statusTone];
  const shares = useMemo(() => computeMonthCategoryShares(snapshot), [snapshot]);
  const progressPct = ((snapshot.day - 1) / 29) * 100;
  const spentPct = Math.min(100, (snapshot.spent / snapshot.pool) * 100);

  const commitCharge = useCallback(
    (next: number) => {
      setChargeRatio(next);
      updateStoryInteractiveState({ poolChargeRatio: next });
      onChargeChange?.(next);
    },
    [onChargeChange],
  );

  // Sync reducedMotion preference cleanly
  useEffect(() => {
    if (reducedMotion) {
      setChargePhase("ready");
      commitCharge(1);
    }
  }, [commitCharge, reducedMotion]);

  // Run automatically whenever Chapter 1 is in view
  useEffect(() => {
    const el = cardRef.current;
    if (!el || typeof IntersectionObserver === "undefined") {
      setInView(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        setInView(Boolean(entries[0]?.isIntersecting));
      },
      { threshold: 0.12 },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // Phase 1: Hero Coin charges pool ₹0 -> ₹18,000 cleanly
  useEffect(() => {
    if (reducedMotion || !inView || !isPlaying || chargePhase !== "charging") return;

    const durationMs = 760;
    const start = performance.now();
    let lastUiUpdate = 0;
    let rafId = 0;

    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / durationMs);
      const eased = 1 - Math.pow(1 - t, 3);
      updateStoryInteractiveState({ poolChargeRatio: eased });
      onChargeChange?.(eased);
      if (t >= 1) {
        commitCharge(1);
        setChargePhase("ready");
      } else {
        if (now - lastUiUpdate >= 40) {
          lastUiUpdate = now;
          setChargeRatio(eased);
        }
        rafId = window.requestAnimationFrame(tick);
      }
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [chargePhase, commitCharge, inView, isPlaying, onChargeChange, reducedMotion]);

  // Phase 2: Automatic Day 1 -> Day 30 progression synced with 3D Cart item drops
  useEffect(() => {
    if (!isPlaying || !inView || isDragging || reducedMotion || chargePhase !== "ready") {
      return;
    }

    const { nextDay, restartsCycle, delayMs } = getNextAutoMonthStep(monthDay);
    const holdRemaining = Math.max(0, inspectionHoldUntil - Date.now());
    const effectiveDelay = Math.max(delayMs, holdRemaining);

    const timer = window.setTimeout(() => {
      if (restartsCycle) {
        onChangeDay(1);
        commitCharge(0);
        setChargePhase("charging");
      } else {
        onChangeDay(nextDay);
      }
    }, effectiveDelay);

    return () => window.clearTimeout(timer);
  }, [
    chargePhase,
    commitCharge,
    inView,
    inspectionHoldUntil,
    isDragging,
    isPlaying,
    monthDay,
    onChangeDay,
    reducedMotion,
  ]);

  const scrubFromClientX = (clientX: number) => {
    const track = trackRef.current;
    if (!track) return;
    const rect = track.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / Math.max(1, rect.width)));
    const nextDay = Math.max(1, Math.min(30, Math.round(1 + ratio * 29)));
    setInspectionHoldUntil(Date.now() + 1800);
    setChargePhase("ready");
    commitCharge(1);
    onChangeDay(nextDay);
  };

  const handleManualDay = (nextDay: number) => {
    // Allow brief inspection on the chosen day, then automatically continue playing
    setInspectionHoldUntil(Date.now() + 1800);
    setChargePhase("ready");
    commitCharge(1);
    onChangeDay(nextDay);
  };

  const displayedRemaining = Math.round(snapshot.remaining * chargeRatio);
  const displayedDailyPace = Math.round(snapshot.dailyPace * chargeRatio);
  const inkMeterPct =
    chargePhase === "charging"
      ? Math.max(2, chargeRatio * 100)
      : Math.max(2, snapshot.remainingPct * chargeRatio);

  const visibleReceiptLines = useMemo(() => {
    return snapshot.triggeredEvents.slice(-4);
  }, [snapshot.triggeredEvents]);

  const isCharging = chargePhase === "charging" && chargeRatio < 0.98;
  const activeStatusLabel = isCharging ? "Crediting monthly pool" : snapshot.statusLabel;

  return (
    <div
      ref={cardRef}
      data-testid="monthly-pool-motion-card"
      data-tone={snapshot.statusTone}
      data-auto-playing={isPlaying ? "true" : "false"}
      data-story-live-card
      className="relative mt-5 max-w-[500px] select-none"
    >
      <div className="rounded-t-2xl shadow-[0_22px_48px_-18px_rgba(15,23,42,0.18)]">
        {/* Top Obsidian Dispenser Header + Integrated Day Progress Hairline */}
        <div className="relative overflow-hidden rounded-t-2xl bg-[#121619] px-4 sm:px-5 pt-4 pb-3.5 text-white border border-slate-900 shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]">
          <div className="flex items-center justify-between gap-2.5">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-400 leading-none whitespace-nowrap">
                <span>Campus Pool Ledger</span>
                <span aria-hidden="true">·</span>
                <span style={{ color: isPlaying ? "#5fe3c6" : "#94a3b8" }}>
                  {isPlaying ? "Auto" : "Paused"}
                </span>
              </div>
              <div
                className="mt-1.5 font-sans text-[13.5px] font-medium leading-tight truncate transition-colors duration-300"
                style={{ color: isCharging ? "#5fe3c6" : tone.headerColor }}
              >
                {activeStatusLabel}
              </div>
            </div>

            <div className="flex items-center gap-3 shrink-0">
              <div className="text-right">
                <div
                  data-testid="pool-day-label"
                  className="text-[13px] font-semibold text-white leading-none tabular-nums"
                >
                  Day {snapshot.day}
                  <span className="text-slate-400 font-normal"> / 30</span>
                </div>
                <div className="text-[11px] text-slate-400 mt-1 tabular-nums">
                  {snapshot.daysRemaining}d left
                </div>
              </div>

              <button
                type="button"
                data-testid="pool-play-toggle"
                aria-label={isPlaying ? "Pause monthly timeline" : "Play monthly timeline"}
                onClick={() => {
                  if (userPaused) {
                    setInspectionHoldUntil(0);
                    if (monthDay === 1 && chargeRatio < 1) {
                      setChargePhase("charging");
                    }
                    setUserPaused(false);
                  } else {
                    setUserPaused(true);
                  }
                }}
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/15 bg-white/10 text-white hover:bg-white/20 transition-colors cursor-pointer shrink-0"
              >
                {isPlaying ? (
                  <Pause size={12} fill="currentColor" aria-hidden="true" />
                ) : (
                  <Play size={12} fill="currentColor" className="translate-x-[1px]" aria-hidden="true" />
                )}
              </button>
            </div>
          </div>

          {/* Printer Slot Month Progress Beam */}
          <div
            aria-hidden="true"
            className="absolute inset-x-0 bottom-0 h-[3px] bg-white/10"
          >
            <div
              className="h-full transition-[width,background-color] duration-300 ease-out"
              style={{
                width: `${Math.max(3, progressPct)}%`,
                backgroundColor: isCharging ? "#5fe3c6" : tone.headerColor,
              }}
            />
          </div>
        </div>

        {/* Warm Ivory Thermal Receipt Paper Body (Feeding smoothly from printer slot) */}
        <div className="bg-[#fbfaf6] px-5 pt-4 pb-3.5 border-x border-slate-900/10 shadow-[inset_0_8px_14px_-10px_rgba(15,23,42,0.18)]">
          {/* Balance Hero Readout + Safe/Day */}
          <div className="flex items-end justify-between gap-4 pb-3 border-b border-dashed border-slate-300/90">
            <div className="min-w-0">
              <div className="text-[11px] font-medium text-slate-500 leading-none">
                {isCharging ? "Loading monthly allowance" : "Remaining balance"}
              </div>
              <div className="mt-1.5 flex items-baseline gap-2 flex-wrap">
                <strong
                  data-testid="pool-remaining-value"
                  className="text-[32px] sm:text-[36px] leading-none font-bold tracking-[-0.03em] text-slate-950 tabular-nums"
                  style={{ fontFamily: "var(--font-display)" }}
                >
                  {isCharging ? (
                    <span className="tabular-nums">{formatINR(displayedRemaining)}</span>
                  ) : (
                    <AnimatedINR value={displayedRemaining} durationMs={440} />
                  )}
                </strong>
                <span className="text-xs font-medium text-slate-500 tabular-nums">
                  / {formatINR(snapshot.pool)}
                </span>
                {!isCharging && (
                  <span
                    className="text-[11px] font-semibold tabular-nums"
                    style={{ color: tone.accent }}
                  >
                    ({snapshot.remainingPct}% left)
                  </span>
                )}
              </div>
            </div>

            <div className="text-right shrink-0">
              <div className="text-[11px] font-medium text-slate-500 leading-none">
                Safe / day
              </div>
              <div
                className="text-[17px] font-bold tracking-[-0.02em] tabular-nums mt-1.5 leading-none"
                style={{
                  fontFamily: "var(--font-display)",
                  color: spentPct >= 80 && !isCharging ? "#9a2a38" : "#0f172a",
                }}
              >
                {isCharging ? (
                  <span className="tabular-nums">{formatINR(displayedDailyPace)}</span>
                ) : (
                  <AnimatedINR value={displayedDailyPace} durationMs={420} />
                )}
              </div>
            </div>
          </div>

          {/* Pool Capacity Gauge with Subtle Quarter Hairlines */}
          <div className="mt-3 relative">
            <div className="relative h-2 w-full rounded-full bg-slate-900/[0.08] overflow-hidden">
              <div
                className="pool-track-shimmer h-full rounded-full transition-[width,background-color] duration-300 ease-out"
                style={{
                  width: `${inkMeterPct}%`,
                  backgroundColor: isCharging ? "#1f9d85" : tone.dot,
                }}
              />
              {[25, 50, 75].map((pct) => (
                <span
                  key={pct}
                  aria-hidden="true"
                  className="pointer-events-none absolute top-0 bottom-0 w-px bg-[#fbfaf6]/80"
                  style={{ left: `${pct}%` }}
                />
              ))}
            </div>
          </div>

          {/* Live Itemized Thermal Receipt Lines (with dotted leader & category indicator) */}
          <div className="mt-3.5 pb-3 border-b border-dashed border-slate-300/90" aria-live="polite">
            <div className="flex items-center justify-between text-[11px] font-medium text-slate-500 mb-2">
              <span>Itemized cart bill</span>
              <span className="tabular-nums text-slate-500">
                {snapshot.triggeredEvents.length} of {MONTH_TIMELINE_EVENTS.length} items
              </span>
            </div>

            <div className="space-y-1 text-[12.5px]">
              {visibleReceiptLines.length === 0 ? (
                <div className="flex items-center justify-between gap-2 rounded-md bg-[#f2efe6]/80 px-2 -mx-2 py-1.5 text-slate-900">
                  <span className="flex items-center gap-2 min-w-0">
                    <span className="h-3 w-[2.5px] rounded-full bg-[#1f9d85] shrink-0" />
                    <span className="text-slate-400 shrink-0">D01</span>
                    <span className="font-medium truncate">
                      {isCharging ? "Cart pool coin crediting..." : "Monthly pool coin credited"}
                    </span>
                  </span>
                  <span
                    aria-hidden="true"
                    className="flex-1 border-b border-dotted border-slate-300/90 mx-1 translate-y-[2px]"
                  />
                  <span className="shrink-0 font-semibold text-[#167a67] tabular-nums">
                    +{formatINR(Math.round(snapshot.pool * chargeRatio))}
                  </span>
                </div>
              ) : (
                visibleReceiptLines.map((ev, idx) => {
                  const isLatest = idx === visibleReceiptLines.length - 1;
                  const catColor = MONTH_CATEGORY_COLORS[ev.category];
                  return (
                    <div
                      key={`${ev.day}-${ev.title}`}
                      className={`flex items-center gap-2 py-1 rounded-md transition-colors ${
                        isLatest
                          ? "pool-event-in bg-[#f1ede3]/90 px-2 -mx-2 text-slate-950 font-medium"
                          : "text-slate-500"
                      }`}
                    >
                      <span
                        aria-hidden="true"
                        className="h-3 w-[2.5px] rounded-full shrink-0"
                        style={{
                          backgroundColor: catColor,
                          opacity: isLatest ? 1 : 0.45,
                        }}
                      />
                      <span className="text-slate-400 shrink-0 tabular-nums">
                        D{String(ev.day).padStart(2, "0")}
                      </span>
                      <span className="truncate">{ev.title}</span>
                      <span
                        aria-hidden="true"
                        className="flex-1 min-w-[12px] border-b border-dotted border-slate-300/80 translate-y-[2px]"
                      />
                      <span
                        className="shrink-0 tabular-nums font-medium"
                        style={{ color: isLatest ? tone.accent : undefined }}
                      >
                        −{formatINR(ev.amount)}
                      </span>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Interactive 30-Day Receipt Scrubber & Clean Underline Quick-Jump Strip */}
          <div className="mt-2.5">
            <div
              ref={trackRef}
              role="slider"
              tabIndex={0}
              aria-label="Scrub day of the month from Day 1 to Day 30"
              aria-valuemin={1}
              aria-valuemax={30}
              aria-valuenow={snapshot.day}
              onKeyDown={(e) => {
                if (e.key === "ArrowRight" || e.key === "ArrowUp") {
                  e.preventDefault();
                  handleManualDay(Math.min(30, snapshot.day + 1));
                } else if (e.key === "ArrowLeft" || e.key === "ArrowDown") {
                  e.preventDefault();
                  handleManualDay(Math.max(1, snapshot.day - 1));
                } else if (e.key === "Home") {
                  e.preventDefault();
                  handleManualDay(1);
                } else if (e.key === "End") {
                  e.preventDefault();
                  handleManualDay(30);
                }
              }}
              onPointerDown={(e) => {
                setIsDragging(true);
                e.currentTarget.setPointerCapture(e.pointerId);
                scrubFromClientX(e.clientX);
              }}
              onPointerMove={(e) => {
                if (!isDragging) return;
                scrubFromClientX(e.clientX);
              }}
              onPointerUp={() => setIsDragging(false)}
              onPointerCancel={() => setIsDragging(false)}
              className="relative h-8 flex items-center cursor-ew-resize touch-none select-none focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-teal-700 rounded-lg"
            >
              <div className="relative h-[6px] w-full rounded-full bg-slate-900/10 overflow-hidden">
                <div
                  className="h-full rounded-full transition-[width,background-color] duration-200 ease-out"
                  style={{
                    width: `${Math.max(3, progressPct)}%`,
                    backgroundColor: tone.dot,
                  }}
                />
              </div>

              {MONTH_TIMELINE_EVENTS.map((ev) => {
                const leftPct = ((ev.day - 1) / 29) * 100;
                const passed = snapshot.day >= ev.day;
                const isCurrent = snapshot.latestEvent?.day === ev.day;
                return (
                  <button
                    key={ev.day}
                    type="button"
                    tabIndex={-1}
                    title={`Day ${ev.day}: ${ev.title} (−${formatINR(ev.amount)})`}
                    aria-label={`Jump to Day ${ev.day}: ${ev.title}`}
                    onPointerDown={(e) => e.stopPropagation()}
                    onClick={(e) => {
                      e.stopPropagation();
                      handleManualDay(ev.day);
                    }}
                    className="group absolute top-1/2 -translate-x-1/2 -translate-y-1/2 h-6 w-6 bg-transparent flex items-center justify-center cursor-pointer"
                    style={{ left: `${leftPct}%` }}
                  >
                    <span
                      className={`rounded-full transition-all duration-200 ${
                        isCurrent
                          ? "h-2.5 w-2.5 ring-3 ring-[#fbfaf6]"
                          : passed
                            ? "h-1.5 w-1.5 bg-slate-900/75"
                            : "h-1.5 w-1.5 bg-white border border-slate-400 group-hover:scale-125 group-hover:border-slate-900"
                      }`}
                      style={isCurrent ? { backgroundColor: tone.dot } : undefined}
                    />
                  </button>
                );
              })}

              <div
                aria-hidden="true"
                className="pointer-events-none absolute top-1/2 -translate-x-1/2 -translate-y-1/2 h-4 w-4 rounded-full bg-slate-950 border-2 border-[#fbfaf6] transition-[left,box-shadow] duration-200 ease-out"
                style={{
                  left: `${progressPct}%`,
                  boxShadow: `0 0 0 4px ${tone.softBg}`,
                }}
              />
            </div>

            <div
              className="mt-1 flex items-center justify-between border-b border-slate-200/90 select-none"
              role="group"
              aria-label="Jump to day of month"
            >
              {MONTH_QUICK_DAYS.map((day) => {
                const isActive = snapshot.day === day;
                return (
                  <button
                    key={day}
                    type="button"
                    aria-pressed={isActive}
                    onClick={() => handleManualDay(day)}
                    className={`relative bg-transparent px-1 pb-2 pt-1 text-[11.5px] font-mono whitespace-nowrap transition-colors cursor-pointer select-none ${
                      isActive
                        ? "text-slate-950 font-semibold"
                        : "text-slate-400 hover:text-slate-800"
                    }`}
                  >
                    Day {day}
                    <span
                      aria-hidden="true"
                      className="absolute inset-x-0 bottom-[-1px] h-[2px] rounded-full transition-all duration-200"
                      style={{
                        backgroundColor: isActive ? tone.accent : "transparent",
                        transform: isActive ? "scaleX(1)" : "scaleX(0)",
                      }}
                    />
                  </button>
                );
              })}
            </div>
          </div>

          {/* Balanced 4-Column Category Allocation Summary */}
          <div className="mt-3.5 space-y-2.5">
            <div className="h-2 w-full rounded-full bg-[#eae7de] overflow-hidden flex gap-[1.5px]">
              {shares.map((share) =>
                share.pctOfPool > 0 ? (
                  <div
                    key={share.id}
                    className="h-full transition-[width] duration-300 ease-out"
                    style={{
                      width: `${share.pctOfPool}%`,
                      backgroundColor: share.color,
                    }}
                    title={`${share.label}: ${formatINR(share.amount)}`}
                  />
                ) : null,
              )}
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {shares.map((share) => (
                <div key={share.id} className="min-w-0">
                  <span
                    aria-hidden="true"
                    className="block h-[2.5px] w-4 rounded-full mb-1"
                    style={{ backgroundColor: share.color }}
                  />
                  <div className="text-[10.5px] text-slate-500 leading-none truncate">
                    {share.label}
                  </div>
                  <div className="mt-1 font-mono text-[12px] font-semibold text-slate-900 tabular-nums leading-none">
                    {formatINR(share.amount)}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Classic Serrated Thermal Receipt Bottom Tear Edge */}
      <svg
        aria-hidden="true"
        viewBox="0 0 400 10"
        preserveAspectRatio="none"
        className="block w-full h-[10px] text-[#fbfaf6] drop-shadow-[0_6px_8px_rgba(15,23,42,0.08)]"
      >
        <path
          fill="currentColor"
          d="M0,0 L400,0 L400,2 L390,10 L380,2 L370,10 L360,2 L350,10 L340,2 L330,10 L320,2 L310,10 L300,2 L290,10 L280,2 L270,10 L260,2 L250,10 L240,2 L230,10 L220,2 L210,10 L200,2 L190,10 L180,2 L170,10 L160,2 L150,10 L140,2 L130,10 L120,2 L110,10 L100,2 L90,10 L80,2 L70,10 L60,2 L50,10 L40,2 L30,10 L20,2 L10,10 L0,2 Z"
        />
      </svg>
    </div>
  );
}
