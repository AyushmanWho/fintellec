import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { AudioLines, MessageSquareMore } from "lucide-react";
import { FinLogo, FinOrb } from "./FinOrb";
import { FinApiError, fetchApiHealth, requestAiNudge } from "../../lib/finApiClient";
import {
  buildHoverFinNudge,
  resolveFinBarPresentation,
  type FinHoverContext,
  type FinNudge,
} from "../../lib/finAmbientEngine";
import type {
  CategorySpendRow,
  DashboardState,
  FinancialIQResult,
  OverviewMetrics,
} from "../../lib/dashboardEngine";

export interface FinHoverSpotlight {
  targetId: string;
  targetTitle: string;
  phase: "logo" | "loading" | "ready";
  nudge: FinNudge;
}

interface FinAmbientContextValue {
  state: DashboardState;
  overview: OverviewMetrics;
  categories: CategorySpendRow[];
  iq: FinancialIQResult;
  setHoverSpotlight: (
    next: FinHoverSpotlight | null | ((prev: FinHoverSpotlight | null) => FinHoverSpotlight | null),
  ) => void;
  askFin: (prompt: string, sourceEl?: HTMLElement | null) => void;
  requestLiveUpgrade: (
    triggerType: "hover" | "page" | "action",
    targetId: string,
    targetTitle: string,
    actionSummary?: string,
  ) => Promise<Partial<FinNudge> | null>;
}

const FinAmbientContext = createContext<FinAmbientContextValue | null>(null);
const FinSpotlightContext = createContext<FinHoverSpotlight | null>(null);

export function FinAmbientProvider({
  state,
  overview,
  categories,
  iq,
  onAskFin,
  children,
}: {
  state: DashboardState;
  overview: OverviewMetrics;
  categories: CategorySpendRow[];
  iq: FinancialIQResult;
  onAskFin: (prompt: string, sourceEl?: HTMLElement | null) => void;
  children: ReactNode;
}) {
  const cacheRef = useRef<Map<string, Partial<FinNudge>>>(new Map());
  const inflightRef = useRef<Map<string, Promise<Partial<FinNudge> | null>>>(new Map());
  const aiUnavailableRef = useRef(false);
  const [hoverSpotlight, setHoverSpotlight] = useState<FinHoverSpotlight | null>(null);

  useEffect(() => {
    let active = true;
    void fetchApiHealth()
      .then((h) => {
        if (active && !h.aiConfigured) {
          aiUnavailableRef.current = true;
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const contextPayload = useMemo(
    () => ({
      profession: state.profile.profession,
      monthlyPool: state.profile.monthlyPool,
      totalIncome: overview.totalIncome,
      monthlyExpense: overview.monthlyExpense,
      totalBalance: overview.totalBalance,
      savingsRatePct: overview.savingsRatePct,
      dailySafeSpend: overview.dailySafeSpend,
      daysLeft: overview.daysLeft,
      iqScore: iq.score,
      topCategories: categories.slice(0, 4).map((c) => ({
        name: c.budget.name,
        spent: c.spent,
        limit: c.budget.limit,
        status: c.status,
      })),
    }),
    [state.profile.profession, state.profile.monthlyPool, overview, iq.score, categories],
  );

  const requestLiveUpgrade = useCallback(
    async (
      triggerType: "hover" | "page" | "action",
      targetId: string,
      targetTitle: string,
      actionSummary?: string,
    ): Promise<Partial<FinNudge> | null> => {
      if (aiUnavailableRef.current) return null;

      const signature = `${triggerType}:${targetId}:${overview.monthlyExpense}:${overview.totalBalance}:${actionSummary ?? ""}`;
      const cached = cacheRef.current.get(signature);
      if (cached) return cached;

      const existing = inflightRef.current.get(signature);
      if (existing) return existing;

      const reqPromise = (async () => {
        try {
          const json = await requestAiNudge({
            triggerType,
            targetTitle,
            actionSummary: actionSummary ?? "",
            context: contextPayload,
          });
          if (json && typeof json.headline === "string" && json.headline.trim()) {
            const upgrade: Partial<FinNudge> = {
              headline: json.headline.trim(),
              suggestion:
                typeof json.suggestion === "string" ? json.suggestion.trim() : undefined,
              askPrompt:
                typeof json.askPrompt === "string" ? json.askPrompt.trim() : undefined,
            };
            cacheRef.current.set(signature, upgrade);
            return upgrade;
          }
          return null;
        } catch (err) {
          if (
            err instanceof FinApiError &&
            (err.code === "AI_NOT_CONFIGURED" || err.code === "AI_KEY_INVALID")
          ) {
            aiUnavailableRef.current = true;
          }
          return null;
        } finally {
          inflightRef.current.delete(signature);
        }
      })();

      inflightRef.current.set(signature, reqPromise);
      return reqPromise;
    },
    [contextPayload, overview.monthlyExpense, overview.totalBalance],
  );

  const value = useMemo<FinAmbientContextValue>(
    () => ({
      state,
      overview,
      categories,
      iq,
      setHoverSpotlight,
      askFin: onAskFin,
      requestLiveUpgrade,
    }),
    [state, overview, categories, iq, onAskFin, requestLiveUpgrade],
  );

  return (
    <FinAmbientContext.Provider value={value}>
      <FinSpotlightContext.Provider value={hoverSpotlight}>{children}</FinSpotlightContext.Provider>
    </FinAmbientContext.Provider>
  );
}

export function useFinAmbient() {
  return useContext(FinAmbientContext);
}

/**
 * Non-obstructing hover wrapper for dashboard cards, KPIs, charts, buckets, and goals.
 */
export function FinHoverPeek({
  targetId,
  targetTitle,
  extraValue,
  extraLabel,
  className = "",
  badgePosition = "top-right",
  children,
}: {
  targetId: string;
  targetTitle: string;
  extraValue?: number;
  extraLabel?: string;
  className?: string;
  badgePosition?: "top-right" | "bottom-right";
  children: ReactNode;
}) {
  const ambient = useFinAmbient();
  const [phase, setPhase] = useState<"idle" | "logo" | "loading" | "ready">("idle");
  const [livePatch, setLivePatch] = useState<Partial<FinNudge> | null>(null);

  const loadTimerRef = useRef<number | null>(null);
  const readyTimerRef = useRef<number | null>(null);
  const leaveTimerRef = useRef<number | null>(null);

  const clearAllTimers = useCallback(() => {
    if (loadTimerRef.current !== null) {
      window.clearTimeout(loadTimerRef.current);
      loadTimerRef.current = null;
    }
    if (readyTimerRef.current !== null) {
      window.clearTimeout(readyTimerRef.current);
      readyTimerRef.current = null;
    }
    if (leaveTimerRef.current !== null) {
      window.clearTimeout(leaveTimerRef.current);
      leaveTimerRef.current = null;
    }
  }, []);

  useEffect(() => () => clearAllTimers(), [clearAllTimers]);

  const baseNudge = useMemo(() => {
    if (!ambient) return null;
    const ctx: FinHoverContext = {
      targetId,
      targetTitle,
      state: ambient.state,
      overview: ambient.overview,
      categories: ambient.categories,
      iq: ambient.iq,
      extraValue,
      extraLabel,
    };
    return buildHoverFinNudge(ctx);
  }, [ambient, targetId, targetTitle, extraValue, extraLabel]);

  const nudge = useMemo(() => {
    if (!baseNudge) return null;
    return livePatch ? { ...baseNudge, ...livePatch } : baseNudge;
  }, [baseNudge, livePatch]);

  const setHoverSpotlight = ambient?.setHoverSpotlight;
  useEffect(() => {
    if (!setHoverSpotlight || !nudge) return;
    if (phase === "idle") {
      setHoverSpotlight((prev) => (prev?.targetId === targetId ? null : prev));
      return;
    }
    setHoverSpotlight({
      targetId,
      targetTitle,
      phase,
      nudge,
    });
  }, [setHoverSpotlight, nudge, phase, targetId, targetTitle]);

  const startHoverSequence = useCallback(() => {
    if (!ambient || !nudge) return;
    if (leaveTimerRef.current !== null) {
      window.clearTimeout(leaveTimerRef.current);
      leaveTimerRef.current = null;
    }
    if (phase !== "idle") return;

    setPhase("logo");

    loadTimerRef.current = window.setTimeout(() => {
      setPhase("loading");
      void ambient
        .requestLiveUpgrade("hover", targetId, targetTitle)
        .then((patch) => {
          if (patch) setLivePatch(patch);
        });
    }, 220);

    readyTimerRef.current = window.setTimeout(() => {
      setPhase("ready");
    }, 560);
  }, [ambient, nudge, phase, targetId, targetTitle]);

  const endHoverSequence = useCallback(() => {
    clearAllTimers();
    leaveTimerRef.current = window.setTimeout(() => {
      setPhase("idle");
    }, 240);
  }, [clearAllTimers]);

  if (!ambient || !nudge) {
    return <div className={className}>{children}</div>;
  }

  const isTop = badgePosition === "top-right";

  return (
    <div
      data-testid={`fin-hover-${targetId}`}
      data-fin-peek={phase}
      onMouseEnter={startHoverSequence}
      onMouseLeave={endHoverSequence}
      className={`relative rounded-2xl transition-shadow duration-200 ${
        phase !== "idle" ? "ring-1 ring-teal-500/35" : ""
      } ${className}`}
    >
      {children}

      {phase !== "idle" && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            ambient.askFin(nudge.askPrompt, e.currentTarget);
          }}
          aria-label={`Ask FIN about ${targetTitle}`}
          className={`absolute ${
            isTop ? "-top-3 right-3.5" : "-bottom-3 right-3.5"
          } z-20 inline-flex items-center gap-1.5 rounded-full bg-[#0b1110] text-white pl-1 pr-2.5 py-0.5 border border-teal-400/45 shadow-[0_6px_16px_-4px_rgba(11,17,16,0.45)] animate-in fade-in zoom-in-95 duration-150 hover:border-teal-300`}
        >
          {phase === "loading" ? (
            <FinOrb size={18} variant="emerald" speaking label="FIN loading suggestion" />
          ) : (
            <FinLogo size={18} label="FIN logo" />
          )}
          <span className="text-[10px] font-bold tracking-wider text-white">FIN</span>
        </button>
      )}
    </div>
  );
}

/**
 * Sleek dark pill-shaped FIN Companion Bar matching the docked Live Island design:
 * 3D particle sphere orb · green status dot + live context · borderless "Ask FIN anything..." input ·
 * chat drawer icon · dark-emerald circular waveform button.
 */
export function FinAmbientStrip({
  nudge,
  speaking,
  onAskFin,
  onOpenChat,
  onOpenVoice,
}: {
  nudge: FinNudge;
  speaking: boolean;
  onAskFin: (prompt: string, sourceEl?: HTMLElement | null) => void;
  onOpenChat: (sourceEl?: HTMLElement | null) => void;
  onOpenVoice: (sourceEl?: HTMLElement | null) => void;
}) {
  const spotlight = useContext(FinSpotlightContext);
  const [draft, setDraft] = useState("");
  const [focused, setFocused] = useState(false);
  const [typingImpulse, setTypingImpulse] = useState(0);

  const barState = resolveFinBarPresentation({
    speaking,
    focused,
    hoveredTitle: spotlight?.targetTitle,
    hoveredPhase: spotlight?.phase,
  });

  const barRef = useRef<HTMLDivElement>(null);
  const activePrompt = spotlight ? spotlight.nudge.askPrompt : nudge.askPrompt;
  const activeHeadline = spotlight ? spotlight.nudge.headline : nudge.headline;

  const submitDraft = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = draft.trim();
    if (!clean) {
      onAskFin(activePrompt, barRef.current);
      return;
    }
    onAskFin(clean, barRef.current);
    setDraft("");
  };

  return (
    <section
      ref={barRef}
      data-testid="fin-ambient-strip"
      data-fin-strip-mode={spotlight ? `hover-${spotlight.phase}` : "ambient"}
      aria-label="FIN live companion bar"
      className="md:sticky md:top-[76px] z-30 mb-6"
    >
      <div
        className={`rounded-full p-[1px] transition-all duration-200 ${
          barState.isHighlighted
            ? "bg-gradient-to-r from-[#14e2a8]/45 via-white/15 to-[#14e2a8]/45 shadow-[0_14px_34px_-12px_rgba(11,14,13,0.65)]"
            : "bg-white/12 shadow-[0_14px_30px_-14px_rgba(11,14,13,0.55)]"
        }`}
      >
        <div className="rounded-full bg-[#0e1212] text-white pl-3 pr-2 py-2 flex items-center gap-3">
          {/* Expandable 3D Particle Sphere Orb */}
          <button
            type="button"
            onClick={(e) => onOpenChat(e.currentTarget)}
            aria-label="Expand FIN Command Sheet"
            className="shrink-0 cursor-pointer rounded-full focus:outline-none focus-visible:ring-2 focus-visible:ring-[#14e2a8]/60"
          >
            <FinOrb
              size={36}
              variant="emerald"
              mode={barState.isAnimated ? "thinking" : "idle"}
              impulseTick={typingImpulse}
              speaking={barState.isAnimated}
              label="FIN particle orb"
            />
          </button>

          {/* Status Ticker + Seamless Borderless Ask Input */}
          <form onSubmit={submitDraft} className="min-w-0 flex-1 flex flex-col justify-center">
            <div className="flex items-center gap-2 min-w-0">
              <span
                className={`h-2 w-2 rounded-full bg-[#14e2a8] shrink-0 ${
                  barState.isAnimated ? "animate-pulse" : ""
                }`}
              />
              <span className="font-mono text-[12px] text-[#a3b0ad] truncate">
                {spotlight ? `${barState.contextLabel} · ${activeHeadline}` : barState.contextLabel}
              </span>
            </div>
            <input
              type="text"
              value={draft}
              onFocus={() => setFocused(true)}
              onBlur={() => setFocused(false)}
              onChange={(e) => {
                setDraft(e.target.value);
                setTypingImpulse((n) => n + 1);
              }}
              placeholder="Ask FIN anything..."
              aria-label="Ask FIN anything"
              className="w-full appearance-none border-0 bg-transparent p-0 text-[15px] text-white placeholder:text-[#7a8489] outline-none focus:outline-none focus-visible:outline-none focus:ring-0 leading-snug"
            />
          </form>

          {/* Right Pill Controls: Chat Sheet Trigger & Emerald Waveform Voice Trigger */}
          <div className="relative z-10 flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              data-testid="fin-bar-chat-btn"
              onClick={(e) => {
                if (draft.trim()) {
                  const clean = draft.trim();
                  setDraft("");
                  onAskFin(clean, e.currentTarget);
                } else {
                  onOpenChat(e.currentTarget);
                }
              }}
              aria-label="Open FIN chat"
              title="Expand FIN Command Sheet"
              className="h-9 w-9 rounded-full cursor-pointer flex items-center justify-center text-[#c2ccc9] hover:text-white hover:bg-white/[0.08] active:scale-95 transition-all"
            >
              <MessageSquareMore size={18} strokeWidth={1.75} className="pointer-events-none" />
            </button>

            <button
              type="button"
              data-testid="fin-bar-voice-btn"
              onClick={(e) => onOpenVoice(e.currentTarget)}
              aria-label="Speak to FIN"
              title="Live Voice Mode"
              className="h-10 w-10 rounded-full cursor-pointer bg-[#0e2e25] hover:bg-[#144336] border border-[#14e2a8]/25 text-[#14e2a8] flex items-center justify-center active:scale-95 transition-all"
            >
              <AudioLines size={18} strokeWidth={2} className="pointer-events-none" />
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
