import React, { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router";
import { ArrowRight, Check, Lock, ShieldCheck, Wifi } from "lucide-react";
import { loadDashboardState, saveDashboardState } from "../../lib/dashboardEngine";
import { loadUserDashboardFromCloud, signInWithGoogle } from "../../lib/firebase";
import { validateAuthSubmission } from "../../lib/loginPreviewMath";
import { formatINR, loadSession, saveSession, type StudentSession } from "../../lib/studentFinance";
import {
  buildWalletDeck,
  computeCardOrbitTransform,
  getFrontCardIndex,
  type WalletCardModel,
} from "../../lib/walletCarouselMath";

type AuthMode = "signin" | "signup";
type RevealStage = "idle" | "drawing" | "unfolding";

function GoogleMark({ className = "h-4 w-4 shrink-0" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.51h6.47a5.54 5.54 0 0 1-2.4 3.63v3h3.88c2.27-2.09 3.54-5.17 3.54-8.87Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.07 7.94-2.86l-3.88-3c-1.07.72-2.45 1.15-4.06 1.15-3.12 0-5.77-2.11-6.72-4.95H1.28v3.1A12 12 0 0 0 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.28 14.34a7.2 7.2 0 0 1 0-4.68v-3.1H1.28a12 12 0 0 0 0 10.88l4-3.1Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.71c1.76 0 3.34.61 4.58 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.28 6.56l4 3.1C6.23 6.82 8.88 4.71 12 4.71Z"
      />
    </svg>
  );
}

/** Realistic brushed EMV metallic chip SVG */
function EmvChip({ finish }: { finish: "gold" | "silver" }) {
  const gradId = `emv-${finish}`;
  const stops =
    finish === "gold"
      ? ["#f6e2a7", "#d4ae5e", "#a98133"]
      : ["#f1f5f9", "#cbd5e1", "#94a3b8"];
  return (
    <svg viewBox="0 0 42 32" className="w-9 h-7 shrink-0 rounded-[5px]" aria-hidden="true">
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor={stops[0]} />
          <stop offset="55%" stopColor={stops[1]} />
          <stop offset="100%" stopColor={stops[2]} />
        </linearGradient>
      </defs>
      <rect width="42" height="32" rx="5" fill={`url(#${gradId})`} />
      <path
        d="M0 11 H14 M0 21 H14 M28 11 H42 M28 21 H42 M14 0 V32 M28 0 V32 M14 16 H28"
        stroke="rgba(15,23,42,0.28)"
        strokeWidth="1.2"
        fill="none"
      />
      <rect
        x="1"
        y="1"
        width="40"
        height="30"
        rx="4"
        fill="none"
        stroke="rgba(255,255,255,0.45)"
        strokeWidth="0.8"
      />
    </svg>
  );
}

const CARD_FINISHES: Record<WalletCardModel["theme"], string> = {
  titanium:
    "linear-gradient(135deg, #27272a 0%, #111114 48%, #1c1917 100%)",
  emerald:
    "linear-gradient(135deg, #0d6e52 0%, #064e3b 52%, #022c22 100%)",
  gold:
    "linear-gradient(135deg, #ead29c 0%, #cfa85c 52%, #a88038 100%)",
  pearl:
    "linear-gradient(135deg, #ffffff 0%, #f1f5f9 55%, #dde5ea 100%)",
};

const CARD_BORDERS: Record<WalletCardModel["theme"], string> = {
  titanium: "border-white/15",
  emerald: "border-emerald-300/25",
  gold: "border-amber-900/20",
  pearl: "border-slate-300/90",
};

export function WalletLoginPage() {
  const navigate = useNavigate();
  const [existing] = useState<StudentSession>(() => loadSession());
  const [mode, setMode] = useState<AuthMode>("signin");
  const [name, setName] = useState(existing.name || "Ayushman Gupta");
  const [email, setEmail] = useState("");
  const [campus, setCampus] = useState(existing.campus || "Delhi · Semester 6");
  const [monthlyPool, setMonthlyPool] = useState<number>(existing.monthlyPool || 25000);
  const [error, setError] = useState("");
  const [googleBusy, setGoogleBusy] = useState(false);

  const [frontIndex, setFrontIndex] = useState(0);
  const [stage, setStage] = useState<RevealStage>("idle");
  const [drawnUserLabel, setDrawnUserLabel] = useState("");

  // Zero-rerender 60fps animation refs
  const phaseRef = useRef(0);
  const targetPhaseRef = useRef<number | null>(null);
  const pausedRef = useRef(false);
  const stageRef = useRef<RevealStage>("idle");
  const cardElsRef = useRef<Array<HTMLButtonElement | null>>([]);
  const timersRef = useRef<number[]>([]);

  const deck = useMemo(
    () => buildWalletDeck({ name, campus, monthlyPool }),
    [name, campus, monthlyPool],
  );

  useEffect(() => {
    stageRef.current = stage;
  }, [stage]);

  useEffect(() => {
    return () => {
      for (const t of timersRef.current) window.clearTimeout(t);
    };
  }, []);

  // Continuous silky 3D Rolodex revolution inside the leather wallet
  useEffect(() => {
    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const applyTransforms = (phase: number) => {
      const currentStage = stageRef.current;
      for (let i = 0; i < deck.length; i++) {
        const el = cardElsRef.current[i];
        if (!el) continue;

        if (currentStage === "drawing" || currentStage === "unfolding") {
          if (i === 0) {
            // Selected Titanium Pass draws straight up and out of the leather pocket
            el.style.transform =
              "translate3d(0px, -152px, 0px) scale(1.08) rotateX(0deg) rotateY(0deg) rotateZ(0deg)";
            el.style.opacity = "1";
            el.style.filter = "brightness(1.05)";
            el.style.zIndex = "65";
          } else {
            // Other cards slide quietly down inside the receding wallet
            el.style.transform = `translate3d(0px, 76px, 0px) scale(0.84) rotateX(6deg) rotateY(0deg) rotateZ(0deg)`;
            el.style.opacity = "0";
            el.style.filter = "brightness(0.75)";
            el.style.zIndex = String(10 + i);
          }
          continue;
        }

        const t = computeCardOrbitTransform(i, deck.length, phase);
        el.style.transform = `translate3d(${t.x}px, ${t.y}px, 0px) scale(${t.scale}) rotateX(${t.rotateX}deg) rotateY(${t.rotateY}deg) rotateZ(${t.rotateZ}deg)`;
        el.style.opacity = String(t.opacity);
        el.style.filter = `brightness(${t.brightness})`;
        el.style.zIndex = String(t.zIndex);
      }
    };

    applyTransforms(phaseRef.current);
    if (prefersReduced) return;

    let rafId = 0;
    let lastTs = performance.now();
    let lastFront = getFrontCardIndex(deck.length, phaseRef.current);

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - lastTs) / 1000);
      lastTs = now;

      if (stageRef.current === "idle") {
        if (targetPhaseRef.current !== null) {
          const diff = targetPhaseRef.current - phaseRef.current;
          if (Math.abs(diff) < 0.008) {
            phaseRef.current = targetPhaseRef.current;
            targetPhaseRef.current = null;
          } else {
            phaseRef.current += diff * Math.min(1, dt * 8);
          }
        } else if (!pausedRef.current) {
          // Smooth, rhythmic revolution (~9.5s full 4-card cycle)
          phaseRef.current -= dt * 0.66;
        }

        const nextFront = getFrontCardIndex(deck.length, phaseRef.current);
        if (nextFront !== lastFront) {
          lastFront = nextFront;
          setFrontIndex(nextFront);
        }
      }

      applyTransforms(phaseRef.current);
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [deck.length]);

  const focusCard = (index: number) => {
    if (stage !== "idle") return;
    const baseAngle = (-index * Math.PI * 2) / deck.length;
    const twoPi = Math.PI * 2;
    const k = Math.round((phaseRef.current - baseAngle) / twoPi);
    targetPhaseRef.current = baseAngle + k * twoPi;
    setFrontIndex(index);
  };

  const launchRevealToDestination = (displayName: string, targetPath: "/dashboard" | "/onboarding") => {
    setDrawnUserLabel(displayName);
    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (prefersReduced) {
      navigate(targetPath);
      return;
    }

    setStage("drawing");
    const t1 = window.setTimeout(() => setStage("unfolding"), 640);
    const t2 = window.setTimeout(() => navigate(targetPath), 1620);
    timersRef.current.push(t1, t2);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (stage !== "idle") return;

    const validationError = validateAuthSubmission({
      mode,
      name,
      email,
      monthlyPool,
    });
    if (validationError) {
      setError(validationError);
      return;
    }

    const cleanName =
      name.trim() ||
      (email.trim() ? email.trim().split("@")[0].replace(/[._-]/g, " ") : "Student Member");
    const roundedPool = Math.max(1000, Math.round(monthlyPool));
    const cleanEmail = email.trim();
    const dash = loadDashboardState();

    const isReturningUser =
      mode === "signin" &&
      existing.signedIn &&
      dash.profile.onboardingComplete &&
      (!cleanEmail || cleanEmail.toLowerCase() === dash.profile.email.toLowerCase());

    const needsOnboarding = !isReturningUser;

    saveSession({
      ...existing,
      name: cleanName,
      campus: campus.trim() || "Campus Edition",
      monthlyPool: roundedPool,
      signedIn: true,
    });

    saveDashboardState({
      ...dash,
      profile: {
        ...dash.profile,
        displayName: cleanName,
        email: cleanEmail || dash.profile.email,
        campus: campus.trim() || dash.profile.campus || "Campus Edition",
        monthlyPool: roundedPool,
        onboardingComplete: !needsOnboarding,
      },
    });

    launchRevealToDestination(cleanName, needsOnboarding ? "/onboarding" : "/dashboard");
  };

  const handleGoogleSignIn = async () => {
    if (stage !== "idle") return;
    setError("");
    setGoogleBusy(true);
    try {
      const user = await signInWithGoogle();
      if (user) {
        const cloud = await loadUserDashboardFromCloud(user);
        const resolvedName = user.displayName || cloud.profile.displayName || "Student Member";
        saveDashboardState({
          ...cloud,
          profile: {
            ...cloud.profile,
            displayName: resolvedName,
            email: user.email || cloud.profile.email,
            monthlyPool:
              monthlyPool >= 1000 && !cloud.profile.onboardingComplete
                ? Math.round(monthlyPool)
                : cloud.profile.monthlyPool,
          },
        });
        setName(resolvedName);
        launchRevealToDestination(
          resolvedName,
          cloud.profile.onboardingComplete ? "/dashboard" : "/onboarding",
        );
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Could not sign in with Google.";
      if (!msg.includes("popup-closed-by-user")) {
        setError("Google sign-in couldn't complete. You can continue directly below.");
      }
    } finally {
      setGoogleBusy(false);
    }
  };

  const primaryCard = deck[0];

  return (
    <main
      id="main-content"
      className="min-h-[calc(100vh-76px)] bg-white pt-[76px] flex flex-col"
    >
      {/* True Edge-to-Edge Side-by-Side Split Starting at md (768px+) */}
      <section
        className="flex-1 grid grid-cols-1 md:grid-cols-12 items-stretch"
        aria-label="Fintellec interactive leather wallet sign-in"
      >
        {/* LEFT STAGE — Bright Architectural Studio + Sculpted Stitched Leather Wallet */}
        <div
          data-testid="wallet-stage"
          className="md:col-span-6 lg:col-span-7 relative flex flex-col justify-between px-6 sm:px-10 lg:px-14 py-8 sm:py-10 overflow-hidden border-b md:border-b-0 md:border-r border-slate-200/80"
          style={{
            background:
              "radial-gradient(circle at 50% 36%, #ffffff 0%, #eef2f0 64%, #e4eae7 100%)",
          }}
        >
          {/* Quiet Top Editorial Context */}
          <div className="relative z-20 flex items-center justify-between gap-3">
            <div className="text-xs font-medium text-slate-600">
              Fintellec Wallet ·{" "}
              <span className="text-teal-700 font-semibold">
                {stage === "idle" ? deck[frontIndex]?.eyebrow : "Drawing your card"}
              </span>
            </div>
            <span className="font-mono text-[11px] text-slate-500 tabular-nums">
              0{frontIndex + 1} / 04
            </span>
          </div>

          {/* Center Sculpted Leather Wallet + 4 Revolving Physical Metallic Cards */}
          <div
            className="relative mx-auto my-auto w-full max-w-[380px] h-[364px] sm:h-[392px] flex items-end justify-center select-none"
            style={{ perspective: "1200px" }}
            onMouseEnter={() => {
              pausedRef.current = true;
            }}
            onMouseLeave={() => {
              pausedRef.current = false;
            }}
          >
            {/* Realistic Soft Floor Cast Shadow on Light Studio */}
            <div
              aria-hidden="true"
              className={`pointer-events-none absolute bottom-0 inset-x-6 h-10 rounded-full blur-xl bg-slate-950/22 transition-all duration-500 ${
                stage !== "idle" ? "opacity-0 scale-75" : "opacity-100"
              }`}
            />

            {/* Back Leather Wallet Shell (behind cards, visible peeking above the front pocket) */}
            <div
              aria-hidden="true"
              className={`pointer-events-none absolute bottom-4 w-[312px] sm:w-[348px] h-[196px] rounded-[24px] border border-stone-700/40 shadow-2xl transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                stage !== "idle" ? "opacity-0 translate-y-16 scale-90" : "opacity-100"
              }`}
              style={{
                zIndex: 6,
                background: "linear-gradient(180deg, #29231f 0%, #171412 52%, #0e0c0b 100%)",
              }}
            >
              {/* Inner suede pocket opening groove */}
              <div
                className="mx-3 mt-3 h-4 rounded-t-xl"
                style={{
                  background: "linear-gradient(180deg, #090807 0%, #1c1816 100%)",
                  boxShadow: "inset 0 3px 6px rgba(0,0,0,0.8)",
                }}
              />
            </div>

            {/* 4 Distinct Physical Metallic Cards Revolving Inside the Wallet */}
            {deck.map((card, idx) => {
              const isDrawingPrimary = stage !== "idle" && idx === 0;
              const inkPrimary = card.lightInk ? "text-white" : "text-stone-950";
              const inkMuted = card.lightInk ? "text-white/65" : "text-stone-700/80";
              const dividerColor = card.lightInk ? "border-white/15" : "border-stone-900/15";

              return (
                <button
                  key={card.id}
                  data-wallet-card={idx}
                  ref={(el) => {
                    cardElsRef.current[idx] = el;
                  }}
                  type="button"
                  onClick={() => focusCard(idx)}
                  aria-label={`${card.eyebrow}: ${card.title}, ${card.metricValue}`}
                  className={`absolute bottom-[106px] w-[278px] sm:w-[308px] aspect-[1.586/1] rounded-[18px] border px-5 pt-4 pb-5 text-left flex flex-col justify-between overflow-hidden cursor-pointer will-change-transform focus-visible:outline-2 focus-visible:outline-teal-600 ${
                    CARD_BORDERS[card.theme]
                  } ${
                    stage !== "idle"
                      ? "transition-[transform,opacity] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]"
                      : ""
                  }`}
                  style={{
                    background: CARD_FINISHES[card.theme],
                    boxShadow: "0 18px 34px -12px rgba(15, 23, 42, 0.34)",
                    transformStyle: "preserve-3d",
                  }}
                >
                  {/* Brushed diagonal metallic light sheen */}
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0"
                    style={{
                      background:
                        "linear-gradient(118deg, rgba(255,255,255,0.22) 0%, rgba(255,255,255,0.03) 38%, rgba(255,255,255,0) 60%, rgba(255,255,255,0.12) 100%)",
                    }}
                  />

                  {/* Specular light sweep when card draws out on Sign In */}
                  {isDrawingPrimary && (
                    <span
                      aria-hidden="true"
                      className="wallet-card-glint pointer-events-none absolute inset-y-0 w-24 bg-gradient-to-r from-transparent via-white/50 to-transparent"
                    />
                  )}

                  {/* Top Row: Brand Mark + Contactless Waves */}
                  <div className="relative flex items-center justify-between gap-2">
                    <span
                      className={`text-[11px] font-semibold tracking-[0.14em] uppercase ${inkPrimary}`}
                    >
                      {card.eyebrow}
                    </span>
                    <Wifi
                      size={15}
                      className={`rotate-90 ${inkMuted}`}
                      aria-hidden="true"
                    />
                  </div>

                  {/* Middle Row: Brushed EMV Chip + Masked Card Digits */}
                  <div className="relative flex items-center justify-between gap-3">
                    <EmvChip finish={card.chipFinish} />
                    <span
                      className={`font-mono text-xs tracking-[0.16em] tabular-nums ${inkMuted}`}
                    >
                      •••• {card.lastFour}
                    </span>
                  </div>

                  {/* Bottom Row: Engraved Holder / Live Metric */}
                  <div
                    className={`relative flex items-end justify-between border-t pt-2.5 ${dividerColor}`}
                  >
                    <div className="min-w-0 pr-2">
                      <div className={`text-[9px] uppercase tracking-wider ${inkMuted}`}>
                        {card.footerNote}
                      </div>
                      <div
                        className={`text-sm font-semibold tracking-tight truncate ${inkPrimary}`}
                      >
                        {card.title}
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className={`text-[9px] uppercase tracking-wider ${inkMuted}`}>
                        {card.metricLabel}
                      </div>
                      <div
                        className={`font-mono text-sm font-semibold tabular-nums ${inkPrimary}`}
                      >
                        {card.metricValue}
                      </div>
                    </div>
                  </div>
                </button>
              );
            })}

            {/* Sculpted Front Stitched Leather Wallet Pocket Sleeve */}
            <div
              aria-hidden="true"
              className={`pointer-events-none absolute bottom-3 w-[328px] sm:w-[368px] h-[150px] transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                stage !== "idle" ? "opacity-0 translate-y-16 scale-90" : "opacity-100"
              }`}
              style={{ zIndex: 48 }}
            >
              <svg
                viewBox="0 0 380 154"
                className="w-full h-full drop-shadow-[0_18px_28px_rgba(15,23,42,0.28)]"
                fill="none"
              >
                <defs>
                  <linearGradient id="leatherFrontBody" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#2c2521" />
                    <stop offset="45%" stopColor="#1c1715" />
                    <stop offset="100%" stopColor="#120f0e" />
                  </linearGradient>
                  <linearGradient id="leatherTopEdge" x1="0" y1="0" x2="1" y2="0">
                    <stop offset="0%" stopColor="rgba(214,179,112,0.22)" />
                    <stop offset="50%" stopColor="rgba(255,255,255,0.32)" />
                    <stop offset="100%" stopColor="rgba(214,179,112,0.22)" />
                  </linearGradient>
                </defs>

                {/* Sculpted leather card pocket with smooth center thumb-cutout */}
                <path
                  d="M 22 14 L 136 14 C 154 14, 162 36, 190 36 C 218 36, 226 14, 244 14 L 358 14 C 369 14, 376 21, 376 32 L 376 124 C 376 138, 365 150, 350 150 L 30 150 C 15 150, 4 138, 4 124 L 4 32 C 4 21, 11 14, 22 14 Z"
                  fill="url(#leatherFrontBody)"
                  stroke="url(#leatherTopEdge)"
                  strokeWidth="1.2"
                />

                {/* Warm tan saddle-stitch perimeter seam */}
                <path
                  d="M 25 23 L 133 23 C 150 23, 159 44, 190 44 C 221 44, 230 23, 247 23 L 355 23 C 362 23, 367 28, 367 35 L 367 122 C 367 132, 359 140, 348 140 L 32 140 C 21 140, 13 132, 13 122 L 13 35 C 13 28, 18 23, 25 23 Z"
                  stroke="rgba(201,155,99,0.48)"
                  strokeWidth="1.1"
                  strokeDasharray="4.5 4.5"
                />

                {/* Subtle diagonal leather pocket crease for tactile depth */}
                <path
                  d="M 14 78 Q 190 92 366 78"
                  stroke="rgba(255,255,255,0.06)"
                  strokeWidth="1"
                />
              </svg>

              {/* Debossed Metallic Wallet Stamp */}
              <div className="absolute inset-x-0 bottom-7 flex flex-col items-center justify-center text-center">
                <span className="text-[11px] font-semibold tracking-[0.28em] uppercase text-[#e6d5b8]/90">
                  Fintellec
                </span>
                <span className="text-[9.5px] sm:text-[10px] font-mono text-stone-400 mt-0.5">
                  {stage === "idle" ? "Hover to inspect · Click any card" : "Drawing card…"}
                </span>
              </div>
            </div>
          </div>

          {/* Bottom Clean Card Deck Selector */}
          <div className="relative z-20 grid grid-cols-4 gap-2 pt-4 border-t border-slate-300/60">
            {deck.map((card, idx) => {
              const active = frontIndex === idx;
              return (
                <button
                  key={card.id}
                  type="button"
                  onClick={() => focusCard(idx)}
                  className={`text-left px-2.5 py-2 rounded-xl transition-colors ${
                    active
                      ? "bg-white text-slate-950 shadow-2xs border border-slate-200/90"
                      : "text-slate-600 hover:bg-white/60 hover:text-slate-950 border border-transparent"
                  }`}
                >
                  <div className="h-1 w-full rounded-full bg-slate-200 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-colors ${
                        active ? "bg-slate-950 w-full" : "bg-transparent w-0"
                      }`}
                    />
                  </div>
                  <div className="text-[11px] font-semibold truncate mt-1.5">
                    {card.shortLabel}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* RIGHT RAIL — Crisp Editorial Sign In / Create Account (Always side-by-side at >= 768px) */}
        <div
          data-testid="auth-form-panel"
          className="md:col-span-6 lg:col-span-5 bg-white px-6 sm:px-10 lg:px-14 py-8 sm:py-10 flex flex-col justify-between gap-6"
        >
          <div className="max-w-md w-full mx-auto my-auto space-y-6">
            {/* Sign In / Create Account Segmented Control */}
            <div className="flex items-center justify-between gap-3">
              <div
                className="inline-flex items-center p-1 rounded-xl bg-slate-100 border border-slate-200/80"
                role="tablist"
                aria-label="Account mode"
              >
                {(
                  [
                    { id: "signin", label: "Sign In" },
                    { id: "signup", label: "Create Account" },
                  ] as const
                ).map((tab) => {
                  const selected = mode === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      role="tab"
                      aria-selected={selected}
                      onClick={() => {
                        setMode(tab.id);
                        setError("");
                      }}
                      className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                        selected
                          ? "bg-white text-slate-950 shadow-2xs"
                          : "text-slate-600 hover:text-slate-950"
                      }`}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>
              <span className="inline-flex items-center gap-1 text-[11px] font-mono text-slate-400">
                <Lock size={11} className="text-teal-700" />
                Cloud ready
              </span>
            </div>

            {/* Editorial Headline */}
            <div className="space-y-2">
              <h1 className="text-3xl sm:text-4xl font-semibold text-slate-950 tracking-tight leading-[1.08] text-balance">
                {mode === "signin" ? (
                  <>
                    Pick up your{" "}
                    <em className="editorial-serif font-normal">wallet.</em>
                  </>
                ) : (
                  <>
                    Craft your{" "}
                    <em className="editorial-serif font-normal">money pass.</em>
                  </>
                )}
              </h1>
              <p className="text-sm text-slate-600 leading-relaxed">
                {mode === "signin"
                  ? "Sign in to draw your Titanium Pass from the wallet and flip straight into your dashboard."
                  : "Enter your allowance once—your metallic cards update live in the wallet on the left."}
              </p>
            </div>

            {/* Google Cloud Sync Button */}
            <button
              type="button"
              disabled={googleBusy || stage !== "idle"}
              onClick={handleGoogleSignIn}
              className="w-full inline-flex items-center justify-center gap-2.5 px-4 py-2.5 rounded-xl bg-white text-slate-900 border border-slate-300 hover:border-slate-950 text-xs font-semibold transition-colors whitespace-nowrap disabled:opacity-50"
            >
              <GoogleMark className="h-4 w-4 shrink-0" />
              <span>
                {googleBusy
                  ? "Connecting Google..."
                  : mode === "signin"
                    ? "Continue with Google"
                    : "Create account with Google"}
              </span>
            </button>

            <div className="flex items-center gap-3 text-[11px] text-slate-400">
              <span className="h-px flex-1 bg-slate-200" />
              <span>or continue with your pass</span>
              <span className="h-px flex-1 bg-slate-200" />
            </div>

            {/* Validated Form */}
            <form onSubmit={handleSubmit} className="space-y-4" noValidate>
              {mode === "signin" ? (
                <>
                  <label className="block space-y-1.5">
                    <span className="text-xs font-medium text-slate-700">Email address</span>
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => {
                        setEmail(e.target.value);
                        setError("");
                      }}
                      placeholder="ayushman@college.edu"
                      className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-950 focus:border-slate-950 focus:outline-none"
                    />
                  </label>
                  <label className="block space-y-1.5">
                    <span className="text-xs font-medium text-slate-700">Name on card</span>
                    <input
                      type="text"
                      value={name}
                      onChange={(e) => {
                        setName(e.target.value);
                        setError("");
                      }}
                      placeholder="Ayushman Gupta"
                      className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-950 focus:border-slate-950 focus:outline-none"
                    />
                  </label>
                </>
              ) : (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <label className="block space-y-1.5">
                      <span className="text-xs font-medium text-slate-700">Your name</span>
                      <input
                        type="text"
                        value={name}
                        onChange={(e) => {
                          setName(e.target.value);
                          setError("");
                        }}
                        placeholder="Ayushman Gupta"
                        className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-950 focus:border-slate-950 focus:outline-none"
                      />
                    </label>
                    <label className="block space-y-1.5">
                      <span className="text-xs font-medium text-slate-700">Campus / semester</span>
                      <input
                        type="text"
                        value={campus}
                        onChange={(e) => setCampus(e.target.value)}
                        placeholder="Delhi · Semester 6"
                        className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-950 focus:border-slate-950 focus:outline-none"
                      />
                    </label>
                  </div>

                  <label className="block space-y-1.5">
                    <span className="text-xs font-medium text-slate-700">Email (optional)</span>
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => {
                        setEmail(e.target.value);
                        setError("");
                      }}
                      placeholder="ayushman@college.edu"
                      className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-950 focus:border-slate-950 focus:outline-none"
                    />
                  </label>

                  <label className="block space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-slate-700">Monthly allowance / stipend</span>
                      <span className="font-mono font-semibold text-teal-700 tabular-nums">
                        {formatINR(monthlyPool)}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={5000}
                      max={60000}
                      step={1000}
                      value={Math.min(60000, Math.max(5000, monthlyPool))}
                      onChange={(e) => {
                        setMonthlyPool(Number(e.target.value));
                        setError("");
                      }}
                      aria-label="Monthly allowance slider"
                      className="w-full accent-slate-950 cursor-pointer"
                    />
                  </label>
                </>
              )}

              {error && (
                <p className="text-xs font-medium text-red-600" role="alert">
                  {error}
                </p>
              )}

              <button
                type="submit"
                disabled={stage !== "idle"}
                className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-slate-950 text-white text-sm font-semibold hover:bg-slate-800 transition-colors whitespace-nowrap disabled:opacity-60"
              >
                <span>
                  {stage !== "idle"
                    ? "Drawing your card…"
                    : mode === "signin"
                      ? "Sign in & draw card"
                      : "Create wallet & enter"}
                </span>
                <ArrowRight size={15} />
              </button>
            </form>

            <p className="text-[11px] text-slate-500 flex items-center gap-2 pt-2">
              <ShieldCheck size={14} className="text-teal-700 shrink-0" />
              <span>Private ledger · No bank passwords ever requested.</span>
            </p>
          </div>
        </div>
      </section>

      {/* VOILA — Drawn Card Flips in 3D & Unfolds Directly Into the Dashboard Preview */}
      {stage === "unfolding" && (
        <div
          role="status"
          aria-live="polite"
          className="wallet-portal-unfold fixed inset-0 z-50 bg-[#f6f8f7]/96 backdrop-blur-md flex items-center justify-center p-6"
        >
          <div className="wallet-portal-card w-full max-w-2xl rounded-3xl border border-slate-200 bg-white p-7 sm:p-9 shadow-2xl space-y-6">
            <div className="flex items-center justify-between gap-4 border-b border-slate-100 pb-5">
              <div>
                <div className="text-xs font-medium text-teal-700">
                  Card drawn · Opening workspace
                </div>
                <h2 className="text-2xl font-semibold text-slate-950 tracking-tight mt-0.5">
                  {drawnUserLabel || primaryCard.title}’s money,{" "}
                  <em className="editorial-serif font-normal">in one view.</em>
                </h2>
              </div>
              <span className="h-10 w-10 rounded-full bg-slate-950 text-teal-300 flex items-center justify-center shrink-0">
                <Check size={18} strokeWidth={2.5} />
              </span>
            </div>

            {/* Live Unfolding KPI Strip mirroring the Dashboard */}
            <div className="grid grid-cols-3 gap-3">
              <div className="rounded-2xl bg-slate-950 text-white p-4">
                <div className="text-[11px] text-slate-400">Monthly pool</div>
                <div className="font-mono text-lg font-semibold tabular-nums mt-1">
                  {primaryCard.metricValue}
                </div>
              </div>
              <div className="rounded-2xl bg-slate-50 border border-slate-200 p-4">
                <div className="text-[11px] text-slate-500">Safe daily pace</div>
                <div className="font-mono text-lg font-semibold text-teal-700 tabular-nums mt-1">
                  {primaryCard.secondaryValue}
                </div>
              </div>
              <div className="rounded-2xl bg-slate-50 border border-slate-200 p-4">
                <div className="text-[11px] text-slate-500">Monthly guardrails</div>
                <div className="font-mono text-lg font-semibold text-slate-950 mt-1">
                  5 caps ready
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
