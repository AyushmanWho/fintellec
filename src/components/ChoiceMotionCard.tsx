import { useEffect, useRef, useState } from "react";
import { ArrowRight } from "lucide-react";
import { useMotionPreferences } from "../motion/CinematicMotion";
import { formatINR } from "../lib/studentFinance";
import {
  CHOICE_AUTO_BEATS,
  type ChoiceAutoBeatTone,
  computeChoicePoolShare,
  getChoiceBeatAtIndex,
} from "../story/choiceAutoLoop";
import { updateStoryInteractiveState } from "../story/journey";

const TONE_THEME: Record<
  ChoiceAutoBeatTone,
  {
    accentText: string;
    barColor: string;
    headerStatus: string;
  }
> = {
  squeeze: {
    accentText: "#9a2a38",
    barColor: "#c23b4e",
    headerStatus: "#fb7185",
  },
  tight: {
    accentText: "#a5630a",
    barColor: "#d28718",
    headerStatus: "#fbbf24",
  },
  calm: {
    accentText: "#167a67",
    barColor: "#1f9d85",
    headerStatus: "#5fe3c6",
  },
};

function SmoothINR({
  value,
  durationMs = 480,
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

export function ChoiceMotionCard({
  onCarryToDashboard,
}: {
  onCarryToDashboard: (payload: { title: string; cost: number }) => void;
}) {
  const { reducedMotion } = useMotionPreferences();
  const cardRef = useRef<HTMLDivElement>(null);
  const [inView, setInView] = useState(false);
  const [beatIndex, setBeatIndex] = useState(0);

  const activeBeat = getChoiceBeatAtIndex(beatIndex);
  const theme = TONE_THEME[activeBeat.tone];
  const { buyPct, reservePct, breathingRoom } = computeChoicePoolShare(
    activeBeat.outflowThisMonth,
  );

  // Sync every automatic beat directly to the 3D Balance Scale & Hero Coin
  useEffect(() => {
    updateStoryInteractiveState({
      choiceCost: activeBeat.outflowThisMonth,
      choicePreset: activeBeat.preset,
      selectedPath: activeBeat.selectedPath,
      coinBias: activeBeat.coinBias,
      choiceTone: activeBeat.tone,
    });
  }, [activeBeat]);

  // Run automatically whenever Chapter 2 enters the viewport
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
      { threshold: 0.25 },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (reducedMotion || !inView) return;
    const timer = window.setTimeout(() => {
      setBeatIndex((prev) => (prev + 1) % CHOICE_AUTO_BEATS.length);
    }, activeBeat.durationMs);
    return () => window.clearTimeout(timer);
  }, [activeBeat.durationMs, beatIndex, inView, reducedMotion]);

  return (
    <div
      ref={cardRef}
      data-testid="choice-motion-card"
      data-beat-id={activeBeat.id}
      data-tone={activeBeat.tone}
      data-story-details
      className="mt-6 max-w-[500px]"
    >
      <div className="rounded-2xl overflow-hidden border border-slate-900/10 bg-[#fbfaf6] shadow-[0_20px_44px_-18px_rgba(15,23,42,0.16)]">
        {/* Top Obsidian Instrument Header matching the 3D Scale Dial */}
        <div className="bg-[#151a1d] px-5 pt-4 pb-3.5 text-white border-b border-white/10">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="text-[11px] font-mono tracking-[0.06em] text-slate-400 leading-none">
                Auto replay · {activeBeat.stepNumber} / 0{CHOICE_AUTO_BEATS.length}
              </div>
              <div
                className="mt-1.5 font-sans text-[13.5px] font-medium leading-tight truncate transition-colors duration-300"
                style={{ color: theme.headerStatus }}
              >
                {activeBeat.statusLabel}
              </div>
            </div>

            <div className="text-right shrink-0">
              <div className="text-[12px] font-sans text-slate-300 leading-none">
                {activeBeat.title}
              </div>
              <div className="mt-1 font-mono text-[15px] font-semibold text-white tabular-nums leading-none">
                {formatINR(activeBeat.fullCost)}
              </div>
            </div>
          </div>

          {/* Segmented Story Beat Progress Indicator */}
          <div className="mt-3.5 grid grid-cols-4 gap-1.5" aria-hidden="true">
            {CHOICE_AUTO_BEATS.map((beat, idx) => {
              const isCurrent = idx === beatIndex;
              const isPast = idx < beatIndex;
              return (
                <div
                  key={beat.id}
                  className="h-[3px] rounded-full bg-white/15 overflow-hidden"
                >
                  <div
                    className="h-full rounded-full transition-all duration-500 ease-out"
                    style={{
                      width: isCurrent || isPast ? "100%" : "0%",
                      backgroundColor: isCurrent ? theme.headerStatus : "rgba(255,255,255,0.45)",
                    }}
                  />
                </div>
              );
            })}
          </div>
        </div>

        {/* Main Hook Outcome Body */}
        <div className="px-5 pt-4 pb-4">
          <div className="flex items-end justify-between gap-4 pb-3.5 border-b border-dashed border-slate-300/90">
            <div className="min-w-0">
              <div className="text-[11px] font-mono text-slate-500">
                {activeBeat.modeLabel}
              </div>
              <div className="mt-1 flex items-baseline gap-1.5">
                <strong
                  data-testid="choice-daily-left"
                  className="font-mono text-[32px] sm:text-[36px] leading-none font-semibold tracking-[-0.04em] transition-colors duration-300"
                  style={{ color: theme.accentText }}
                >
                  <SmoothINR value={activeBeat.dailyAfterChoice} />
                </strong>
                <span className="text-xs font-mono text-slate-500">
                  / day left
                </span>
              </div>
            </div>

            <div className="text-right shrink-0 max-w-[48%]">
              <div className="text-[11px] font-mono text-slate-400">
                Goal impact
              </div>
              <div className="mt-1 text-[13px] font-medium leading-snug text-slate-900">
                {activeBeat.hookDetail}
              </div>
            </div>
          </div>

          {/* Automatic Coin Pool Split Bar */}
          <div className="mt-3.5">
            <div className="flex items-center justify-between text-[11.5px] font-mono text-slate-600 mb-1.5">
              <span>
                This month: <strong className="text-slate-950 font-semibold"><SmoothINR value={activeBeat.outflowThisMonth} /></strong> ({buyPct}%)
              </span>
              <span>
                Left for goals: <strong className="text-slate-950 font-semibold"><SmoothINR value={activeBeat.remainingAfterChoice} /></strong>
              </span>
            </div>

            <div className="flex h-2.5 w-full rounded-full bg-slate-900/[0.08] overflow-hidden">
              <div
                className="h-full transition-all duration-500 ease-out"
                style={{
                  width: `${Math.max(4, buyPct)}%`,
                  backgroundColor: theme.barColor,
                }}
              />
              <div
                className="h-full bg-[#239e88]/30 transition-all duration-500 ease-out"
                style={{
                  width: `${Math.max(0, reservePct)}%`,
                }}
              />
            </div>

            <div className="mt-2 flex items-center justify-between text-[11px] text-slate-500 font-mono">
              <span>Budget checked: {formatINR(breathingRoom)}</span>
              <span>{activeBeat.pace === "split" ? "3-month split" : "Pay all at once"}</span>
            </div>
          </div>

          {/* Quiet Carry-Through Link */}
          <div className="mt-4 pt-3 border-t border-slate-900/[0.07] flex items-center justify-between gap-3">
            <button
              type="button"
              className="story-sandbox-carry whitespace-nowrap shrink-0"
              onClick={() =>
                onCarryToDashboard({
                  title: activeBeat.title,
                  cost: activeBeat.fullCost,
                })
              }
            >
              Test {formatINR(activeBeat.fullCost)} on your allowance
              <ArrowRight size={14} aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
