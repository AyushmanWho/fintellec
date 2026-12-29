import React, { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate } from "react-router";
import { ArrowRight, Check, CreditCard, Lock, Mail, Mouse, ShieldCheck, Wifi } from "lucide-react";
import { loadDashboardState, saveDashboardState } from "../../lib/dashboardEngine";
import { loadUserDashboardFromCloud, signInWithGoogle } from "../../lib/firebase";
import { validateAuthSubmission } from "../../lib/loginPreviewMath";
import { formatINR, loadSession, saveSession, type StudentSession } from "../../lib/studentFinance";
import {
  buildWalletDeck,
  computeDeckCardPhysics,
  computeElasticPocketDrag,
  stepSpring1D,
  type SpringState1D,
  type WalletCardModel,
} from "../../lib/walletCarouselMath";

// Layer 1 (full empty leather cardholder) and Layer 3 (front curved-lip pocket overlay).
// Swap these constants to "./wallet-back.png" and "./wallet-front.png" if placing PNGs directly in public/.
const WALLET_BACK_IMAGE = "/assets/aistudio/wallet-back_89cbc026.png";
const WALLET_FRONT_IMAGE = "/assets/aistudio/wallet-front_4dad7e90.png";

type AuthMode = "signin" | "signup";
type RevealStage = "idle" | "drawing" | "unfolding";

const CARD_SECURITY_CODES: Record<WalletCardModel["id"], string> = {
  pass: "407",
  savings: "842",
  budget: "319",
  growth: "964",
};

const CARD_FINISHES: Record<WalletCardModel["theme"], string> = {
  titanium:
    "linear-gradient(138deg, #43464e 0%, #272a30 46%, #131519 100%)",
  emerald:
    "linear-gradient(138deg, #1b6b56 0%, #0d4b3b 50%, #062b21 100%)",
  gold:
    "linear-gradient(138deg, #efddb3 0%, #d7b46a 52%, #b58c3c 100%)",
  pearl:
    "linear-gradient(138deg, #1b252c 0%, #10171d 54%, #080d11 100%)",
};

const CARD_BORDERS: Record<WalletCardModel["theme"], string> = {
  titanium: "border-white/20",
  emerald: "border-emerald-200/28",
  gold: "border-amber-950/15",
  pearl: "border-teal-300/22",
};

/**
 * Generates an offscreen HTML5 <canvas> brushed metallic surface grain texture
 * with horizontal anisotropic hairlines + subtle micro-speckle anodization.
 */
function generateBrushedMetalDataUrl(variant: "cool" | "warm"): string {
  if (typeof document === "undefined") return "";
  const width = 320;
  const height = 200;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return "";

  ctx.clearRect(0, 0, width, height);

  // Deterministic pseudo-random generator so SSR/renders stay consistent
  let seed = variant === "warm" ? 4177 : 9133;
  const nextRand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  // Horizontal fine brushed metallic hairlines
  for (let i = 0; i < 950; i++) {
    const x = nextRand() * width;
    const y = nextRand() * height;
    const len = 18 + nextRand() * 145;
    const bright = nextRand() > 0.48;
    const alpha = 0.025 + nextRand() * 0.075;
    ctx.strokeStyle = bright
      ? `rgba(255, 255, 255, ${alpha.toFixed(3)})`
      : `rgba(8, 12, 16, ${(alpha * 0.85).toFixed(3)})`;
    ctx.lineWidth = nextRand() > 0.72 ? 1 : 0.65;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(Math.min(width, x + len), y);
    ctx.stroke();
  }

  // Micro anodized grain pixels for natural light diffusion
  for (let i = 0; i < 1800; i++) {
    const x = Math.floor(nextRand() * width);
    const y = Math.floor(nextRand() * height);
    const alpha = 0.02 + nextRand() * 0.045;
    ctx.fillStyle =
      nextRand() > 0.5
        ? `rgba(255,255,255,${alpha.toFixed(3)})`
        : `rgba(0,0,0,${alpha.toFixed(3)})`;
    ctx.fillRect(x, y, 1, 1);
  }

  return canvas.toDataURL("image/png");
}

function FintellecMark({ className = "h-5 w-5 shrink-0" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
      <rect x="3" y="3" width="8.5" height="8.5" rx="2.5" fill="#0d9488" />
      <rect x="12.5" y="3" width="8.5" height="8.5" rx="2.5" fill="#0d9488" fillOpacity="0.45" />
      <rect x="3" y="12.5" width="8.5" height="8.5" rx="2.5" fill="#0d9488" fillOpacity="0.45" />
      <rect x="12.5" y="12.5" width="8.5" height="8.5" rx="2.5" fill="#0f766e" />
    </svg>
  );
}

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
      ? ["#f7e5b4", "#d6b062", "#9f782b"]
      : ["#f8fafc", "#cbd5e1", "#94a3b8"];
  return (
    <svg viewBox="0 0 42 32" className="w-8 h-6 sm:w-9 sm:h-[27px] shrink-0 rounded-[5px]" aria-hidden="true">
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
        stroke="rgba(255,255,255,0.48)"
        strokeWidth="0.8"
      />
    </svg>
  );
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function WalletLoginPage() {
  const navigate = useNavigate();
  const [existing] = useState<StudentSession>(() => loadSession());
  const [mode, setMode] = useState<AuthMode>("signin");
  const [name, setName] = useState(existing.name || "Ayushman Gupta");
  const [email, setEmail] = useState("");
  const [campus, setCampus] = useState(existing.campus || "Delhi · Semester 6");
  const [monthlyPool, setMonthlyPool] = useState<number>(
    existing.signedIn && existing.monthlyPool ? existing.monthlyPool : 10000,
  );
  const [error, setError] = useState("");
  const [googleBusy, setGoogleBusy] = useState(false);

  // Default to index 1 (Savings Reserve) upfront -> 02 / 04
  const [frontIndex, setFrontIndex] = useState(1);
  const [flippedCardIndex, setFlippedCardIndex] = useState<number | null>(null);
  const [isDraggingUI, setIsDraggingUI] = useState(false);
  const [stage, setStage] = useState<RevealStage>("idle");
  const [drawnUserLabel, setDrawnUserLabel] = useState("");

  // Procedural offscreen <canvas> brushed-metal textures
  const coolBrushedGrain = useMemo(() => generateBrushedMetalDataUrl("cool"), []);
  const warmBrushedGrain = useMemo(() => generateBrushedMetalDataUrl("warm"), []);

  // 60fps damped spring physics state refs (zero React re-renders per animation frame)
  const swapRef = useRef<{
    fromIndex: number;
    toIndex: number;
    spring: SpringState1D;
  }>({
    fromIndex: 1,
    toIndex: 1,
    spring: { value: 1, velocity: 0 },
  });
  const hoverTargetsRef = useRef<number[]>([0, 0, 0, 0]);
  const hoverSpringsRef = useRef<SpringState1D[]>([
    { value: 0, velocity: 0 },
    { value: 0, velocity: 0 },
    { value: 0, velocity: 0 },
    { value: 0, velocity: 0 },
  ]);
  const flipSpringsRef = useRef<SpringState1D[]>([
    { value: 0, velocity: 0 },
    { value: 0, velocity: 0 },
    { value: 0, velocity: 0 },
    { value: 0, velocity: 0 },
  ]);
  const flippedCardRef = useRef<number | null>(null);
  const tiltTargetRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const tiltCurrentRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const dragSpringRef = useRef<{
    active: boolean;
    pointerId: number | null;
    cardIdx: number;
    startX: number;
    startY: number;
    lastX: number;
    lastY: number;
    lastTime: number;
    vx: number;
    vy: number;
    moved: boolean;
    rawDx: number;
    rawDy: number;
    x: SpringState1D;
    y: SpringState1D;
    rotZ: SpringState1D;
    targetX: number;
    targetY: number;
    targetRotZ: number;
  }>({
    active: false,
    pointerId: null,
    cardIdx: 1,
    startX: 0,
    startY: 0,
    lastX: 0,
    lastY: 0,
    lastTime: 0,
    vx: 0,
    vy: 0,
    moved: false,
    rawDx: 0,
    rawDy: 0,
    x: { value: 0, velocity: 0 },
    y: { value: 0, velocity: 0 },
    rotZ: { value: 0, velocity: 0 },
    targetX: 0,
    targetY: 0,
    targetRotZ: 0,
  });

  const stageRef = useRef<RevealStage>("idle");
  const cardElsRef = useRef<Array<HTMLButtonElement | null>>([]);
  const glareElsRef = useRef<Array<HTMLSpanElement | null>>([]);
  const backGlareElsRef = useRef<Array<HTMLSpanElement | null>>([]);
  const depthDimElsRef = useRef<Array<HTMLSpanElement | null>>([]);
  const shadowElRef = useRef<HTMLDivElement | null>(null);
  const walletBoxRef = useRef<HTMLDivElement | null>(null);
  const timersRef = useRef<number[]>([]);

  const deck = useMemo(
    () => buildWalletDeck({ name, campus, monthlyPool }),
    [name, campus, monthlyPool],
  );

  useEffect(() => {
    stageRef.current = stage;
  }, [stage]);

  useEffect(() => {
    flippedCardRef.current = flippedCardIndex;
  }, [flippedCardIndex]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && flippedCardRef.current !== null) {
        setFlippedCardIndex(null);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  useEffect(() => {
    return () => {
      for (const t of timersRef.current) window.clearTimeout(t);
    };
  }, []);

  // Physics loop: drives swap springs, hover peeks, cursor-tracked 3D tilt, elastic drag & 180-deg flip inspection
  useEffect(() => {
    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const applyFrame = () => {
      const currentStage = stageRef.current;
      const swap = swapRef.current;
      const activeIdx = swap.toIndex;

      if (currentStage === "drawing" || currentStage === "unfolding") {
        for (let i = 0; i < deck.length; i++) {
          const el = cardElsRef.current[i];
          if (!el) continue;
          if (i === activeIdx) {
            el.style.transform =
              "translate3d(0px, -168px, 0px) scale(1.07) rotateX(0deg) rotateY(0deg) rotateZ(0deg)";
            el.style.opacity = "1";
            el.style.zIndex = "65";
          } else {
            el.style.transform =
              "translate3d(0px, 64px, 0px) scale(0.86) rotateX(6deg) rotateY(0deg) rotateZ(0deg)";
            el.style.opacity = "0";
            el.style.zIndex = String(18 + i);
          }
          const dim = depthDimElsRef.current[i];
          if (dim) dim.style.opacity = "0";
        }
        return;
      }

      const d = dragSpringRef.current;
      const tilt = tiltCurrentRef.current;

      for (let i = 0; i < deck.length; i++) {
        const el = cardElsRef.current[i];
        if (!el) continue;

        const flipProgress = Math.max(0, Math.min(1, flipSpringsRef.current[i]?.value ?? 0));
        const pose = computeDeckCardPhysics({
          cardIndex: i,
          totalCards: deck.length,
          fromIndex: swap.fromIndex,
          toIndex: swap.toIndex,
          progress: swap.spring.value,
          hoverOffset: flipProgress > 0.05 ? 0 : (hoverSpringsRef.current[i]?.value ?? 0),
          dragX: d.x.value,
          dragY: d.y.value,
          dragRotateZ: d.rotZ.value,
          tiltX: tilt.x,
          tiltY: tilt.y,
        });

        // Two-stage lift & 180-deg 3D flip: rises cleanly clear above Layer 3 wallet-front before flipping
        const liftProgress = Math.min(1, flipProgress * 1.45);
        const easedLift = 1 - Math.pow(1 - liftProgress, 2.2);
        const easedFlip = flipProgress * flipProgress * (3 - 2 * flipProgress);

        const finalX = lerp(pose.x, 0, easedLift);
        const finalY = lerp(pose.y, -92, easedLift);
        const finalScale = lerp(pose.scale, 1.06, easedLift);
        const finalRotateX = pose.rotateX * (1 - flipProgress * 0.65);
        const finalRotateY = pose.rotateY + 180 * easedFlip;
        const finalRotateZ = lerp(pose.rotateZ, 0, easedLift);
        // Layer 2 sits cleanly at z-19..26 behind Layer 3 (z-30); lifted flipped card promotes to z-45 above Layer 3
        const finalZIndex = flipProgress > 0.24 ? 45 : pose.zIndex;

        // NOTE: Never apply CSS `filter` to `el` — it forces `transform-style: flat` and breaks 3D backface flipping.
        el.style.transform = `translate3d(${finalX.toFixed(2)}px, ${finalY.toFixed(2)}px, 0px) scale(${finalScale.toFixed(3)}) rotateX(${finalRotateX.toFixed(2)}deg) rotateY(${finalRotateY.toFixed(2)}deg) rotateZ(${finalRotateZ.toFixed(2)}deg)`;
        el.style.opacity = "1";
        el.style.zIndex = String(finalZIndex);

        const dim = depthDimElsRef.current[i];
        if (dim) {
          const depthDarken = Math.max(0, 1 - lerp(pose.brightness, 1, easedLift));
          dim.style.opacity = (depthDarken * 0.75).toFixed(3);
        }

        const gx = 50 + tilt.y * 4.5;
        const gy = 45 - tilt.x * 4.5;
        const activeTiltMoved = Math.abs(tilt.x) > 0.2 || Math.abs(tilt.y) > 0.2 || d.active;

        const glare = glareElsRef.current[i];
        if (glare) {
          glare.style.opacity = String(pose.isFront && activeTiltMoved ? 0.24 : 0.06);
          glare.style.background = `radial-gradient(circle at ${gx.toFixed(1)}% ${gy.toFixed(1)}%, rgba(255,255,255,0.58) 0%, rgba(255,255,255,0) 62%)`;
        }

        const backGlare = backGlareElsRef.current[i];
        if (backGlare) {
          const backGx = 100 - gx;
          backGlare.style.opacity = String(flipProgress > 0.5 && activeTiltMoved ? 0.2 : 0.06);
          backGlare.style.background = `radial-gradient(circle at ${backGx.toFixed(1)}% ${gy.toFixed(1)}%, rgba(255,255,255,0.45) 0%, rgba(255,255,255,0) 62%)`;
        }
      }

      if (shadowElRef.current) {
        const activeFlip = flipSpringsRef.current[activeIdx]?.value ?? 0;
        const pullLiftRatio = Math.max(0, Math.min(1, -d.y.value / 110)) + activeFlip * 0.35;
        const shadowScale = 1 - Math.min(0.24, pullLiftRatio * 0.14);
        const shadowOpacity = 0.22 - Math.min(0.1, pullLiftRatio * 0.07);
        shadowElRef.current.style.transform = `scale(${shadowScale.toFixed(3)})`;
        shadowElRef.current.style.opacity = shadowOpacity.toFixed(3);
      }
    };

    applyFrame();
    if (prefersReduced) {
      for (let i = 0; i < deck.length; i++) {
        flipSpringsRef.current[i] = { value: flippedCardRef.current === i ? 1 : 0, velocity: 0 };
      }
      applyFrame();
      return;
    }

    let rafId = 0;
    let lastTs = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - lastTs) / 1000);
      lastTs = now;

      if (stageRef.current === "idle") {
        // 1. Step deck card swap spring
        swapRef.current.spring = stepSpring1D(swapRef.current.spring, 1, dt, 230, 23);

        // 2. Step per-card hover peek & flip springs
        for (let i = 0; i < deck.length; i++) {
          hoverSpringsRef.current[i] = stepSpring1D(
            hoverSpringsRef.current[i],
            hoverTargetsRef.current[i],
            dt,
            340,
            25,
          );
          const flipTarget = flippedCardRef.current === i ? 1 : 0;
          flipSpringsRef.current[i] = stepSpring1D(
            flipSpringsRef.current[i],
            flipTarget,
            dt,
            220,
            23,
          );
        }

        // 3. Step elastic drag offset (1:1 during touch/drag, spring snap-back after release)
        const d = dragSpringRef.current;
        if (d.active) {
          d.x = { value: d.targetX, velocity: 0 };
          d.y = { value: d.targetY, velocity: 0 };
          d.rotZ = { value: d.targetRotZ, velocity: 0 };
        } else {
          d.x = stepSpring1D(d.x, 0, dt, 290, 24);
          d.y = stepSpring1D(d.y, 0, dt, 290, 24);
          d.rotZ = stepSpring1D(d.rotZ, 0, dt, 290, 24);
        }

        // 4. Damped pointer 3D tilt smoothing
        const tiltFollow = 1 - Math.exp(-dt * 12);
        tiltCurrentRef.current.x += (tiltTargetRef.current.x - tiltCurrentRef.current.x) * tiltFollow;
        tiltCurrentRef.current.y += (tiltTargetRef.current.y - tiltCurrentRef.current.y) * tiltFollow;
      }

      applyFrame();
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [deck.length]);

  const focusCard = (index: number) => {
    if (stageRef.current !== "idle") return;
    const clamped = ((index % deck.length) + deck.length) % deck.length;
    setFlippedCardIndex(null);
    if (clamped === swapRef.current.toIndex) return;
    swapRef.current = {
      fromIndex: swapRef.current.toIndex,
      toIndex: clamped,
      spring: { value: 0, velocity: 0.6 },
    };
    setFrontIndex(clamped);
  };

  const handleCardActivation = (idx: number) => {
    if (stageRef.current !== "idle") return;
    if (idx === swapRef.current.toIndex) {
      setFlippedCardIndex((prev) => (prev === idx ? null : idx));
      return;
    }
    focusCard(idx);
  };

  const handleWalletPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const d = dragSpringRef.current;
    if (d.active && d.pointerId === e.pointerId) {
      const now = performance.now();
      const dtMs = Math.max(8, now - d.lastTime);
      const rawDx = e.clientX - d.startX;
      const rawDy = e.clientY - d.startY;
      d.vx = ((e.clientX - d.lastX) / dtMs) * 1000;
      d.vy = ((e.clientY - d.lastY) / dtMs) * 1000;
      d.lastX = e.clientX;
      d.lastY = e.clientY;
      d.lastTime = now;
      d.rawDx = rawDx;
      d.rawDy = rawDy;
      if (Math.hypot(rawDx, rawDy) > 5) {
        d.moved = true;
      }

      const elastic = computeElasticPocketDrag(rawDx, rawDy, d.vx, d.vy);
      d.targetX = elastic.x;
      d.targetY = elastic.y;
      d.targetRotZ = elastic.rotateZ;
    }

    if (!walletBoxRef.current) return;
    const rect = walletBoxRef.current.getBoundingClientRect();
    const nx = ((e.clientX - rect.left) / Math.max(1, rect.width) - 0.5) * 2;
    const ny = ((e.clientY - rect.top) / Math.max(1, rect.height) - 0.5) * 2;
    tiltTargetRef.current = {
      x: Math.max(-7, Math.min(7, -ny * 6.5)),
      y: Math.max(-9, Math.min(9, nx * 8.5)),
    };
  };

  const handleCardPointerDown = (idx: number, e: React.PointerEvent<HTMLButtonElement>) => {
    if (stageRef.current !== "idle" || e.button !== 0) return;
    if (flippedCardRef.current === idx) {
      // Flipped inspection mode handles direct tap-to-close cleanly without pocket drag
      return;
    }
    e.currentTarget.setPointerCapture?.(e.pointerId);
    const d = dragSpringRef.current;
    d.active = true;
    d.pointerId = e.pointerId;
    d.cardIdx = idx;
    d.startX = e.clientX;
    d.startY = e.clientY;
    d.lastX = e.clientX;
    d.lastY = e.clientY;
    d.lastTime = performance.now();
    d.vx = 0;
    d.vy = 0;
    d.moved = false;
    d.rawDx = 0;
    d.rawDy = 0;
    d.targetX = 0;
    d.targetY = 0;
    d.targetRotZ = 0;
    setIsDraggingUI(true);
  };

  const finishCardDrag = (idx: number, e: React.PointerEvent<HTMLButtonElement>) => {
    if (flippedCardRef.current === idx && !dragSpringRef.current.active) {
      setFlippedCardIndex(null);
      return;
    }

    const d = dragSpringRef.current;
    if (!d.active || d.pointerId !== e.pointerId) return;
    if (e.currentTarget.hasPointerCapture?.(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }

    const wasMoved = d.moved;
    const elastic = computeElasticPocketDrag(d.rawDx, d.rawDy, d.vx, d.vy);
    d.active = false;
    d.pointerId = null;
    d.targetX = 0;
    d.targetY = 0;
    d.targetRotZ = 0;
    setIsDraggingUI(false);

    if (!wasMoved) {
      handleCardActivation(idx);
      return;
    }

    if (elastic.shouldAdvance) {
      focusCard(frontIndex + elastic.direction);
    }
  };

  const launchRevealToDestination = (
    displayName: string,
    targetPath: "/dashboard" | "/onboarding",
  ) => {
    setDrawnUserLabel(displayName);
    setFlippedCardIndex(null);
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

  const primaryCard = deck[frontIndex] ?? deck[0];

  return (
    <main id="main-content" className="min-h-[calc(100vh-84px)] bg-white flex flex-col">
      <section
        className="flex-1 grid grid-cols-1 md:grid-cols-12 items-stretch bg-white"
        aria-label="Fintellec interactive leather wallet sign-in"
      >
        {/* LEFT STAGE — Pure #FFFFFF White Backdrop + 3-Layer Hybrid Pebbled Leather Cardholder */}
        <div
          data-testid="wallet-stage"
          className="md:col-span-6 lg:col-span-7 relative bg-white flex flex-col justify-between px-6 sm:px-10 lg:px-14 py-7 sm:py-9 overflow-hidden border-b md:border-b-0 md:border-r border-slate-200/80"
        >
          {/* Quiet Top Header Row */}
          <div className="relative z-20 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs text-slate-600 min-w-0">
              <Link
                to="/"
                className="inline-flex items-center gap-2 font-semibold text-slate-900 hover:text-teal-700 transition-colors shrink-0"
              >
                <FintellecMark className="h-4.5 w-4.5" />
                <span>Fintellec</span>
              </Link>
              <span className="text-slate-300" aria-hidden="true">
                ·
              </span>
              <span className="text-slate-500">Wallet</span>
              <span className="text-slate-300" aria-hidden="true">
                ·
              </span>
              <span className="text-teal-700 font-semibold truncate">
                {stage === "idle" ? primaryCard.eyebrow : "Drawing your card"}
              </span>
            </div>

            <div className="inline-flex items-center gap-2 rounded-full border border-slate-200/90 bg-white px-2.5 py-1 shadow-2xs shrink-0">
              <span className="w-8 h-1 rounded-full bg-slate-200 overflow-hidden" aria-hidden="true">
                <span
                  className="block h-full rounded-full bg-slate-950 transition-[width] duration-300 ease-out"
                  style={{ width: `${((frontIndex + 1) / deck.length) * 100}%` }}
                />
              </span>
              <span className="font-mono text-[11px] font-medium text-slate-600 tabular-nums">
                0{frontIndex + 1} / 0{deck.length}
              </span>
            </div>
          </div>

          {/* 3-Layer Hybrid Wallet Stage: Fixed 1:1 Aspect Container Aligning All Three Layers */}
          <div
            ref={walletBoxRef}
            data-testid="wallet-sandwich-container"
            className="relative mx-auto my-auto mt-10 sm:mt-4 -mb-12 sm:-mb-20 w-[312px] sm:w-[440px] lg:w-[464px] aspect-square flex items-end justify-center select-none touch-pan-y"
            style={{ perspective: "1300px" }}
            onPointerMove={handleWalletPointerMove}
            onPointerLeave={() => {
              tiltTargetRef.current = { x: 0, y: 0 };
              hoverTargetsRef.current = [0, 0, 0, 0];
            }}
          >
            {/* Soft Grounded Elliptical Floor Shadow Beneath Leather Wallet */}
            <div
              ref={shadowElRef}
              aria-hidden="true"
              className={`pointer-events-none absolute bottom-[21.5%] inset-x-[15%] h-10 rounded-full blur-xl bg-stone-950/24 transition-opacity duration-500 ${
                stage !== "idle" ? "opacity-0" : ""
              }`}
              style={{ zIndex: 5 }}
            />

            {/* LAYER 1 (z-index: 10): Full Empty Pebbled Leather Cardholder Back Shell (clipped outside leather bounds) */}
            <div
              aria-hidden="true"
              className={`pointer-events-none absolute inset-0 select-none transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                stage !== "idle" ? "opacity-0 translate-y-14 scale-92" : "opacity-100"
              }`}
              style={{
                zIndex: 10,
                filter:
                  "drop-shadow(0 24px 34px rgba(15, 23, 42, 0.16)) drop-shadow(0 8px 14px rgba(15, 23, 42, 0.10))",
              }}
            >
              <img
                src={WALLET_BACK_IMAGE}
                alt=""
                draggable={false}
                className="w-full h-full object-contain"
                style={{ clipPath: "inset(23% 8.5% 23% 8.5%)" }}
              />
            </div>

            {/* LAYER 2 (z-index: 19..26 tucked inside pocket; z-45 only when lifted & 180-deg flipped) */}
            {deck.map((card, idx) => {
              const isDrawingPrimary = stage !== "idle" && idx === frontIndex;
              const isFlipped = flippedCardIndex === idx;
              const inkPrimary = card.lightInk ? "text-white" : "text-stone-950";
              const inkMuted = card.lightInk ? "text-white/70" : "text-stone-800/75";
              const dividerColor = card.lightInk ? "border-white/15" : "border-stone-900/15";
              const isGrowth = card.id === "growth";
              const grainUrl = card.theme === "gold" ? warmBrushedGrain : coolBrushedGrain;

              return (
                <button
                  key={card.id}
                  data-wallet-card={idx}
                  data-front={frontIndex === idx ? "true" : "false"}
                  data-flipped={isFlipped ? "true" : "false"}
                  ref={(el) => {
                    cardElsRef.current[idx] = el;
                  }}
                  type="button"
                  onMouseEnter={() => {
                    hoverTargetsRef.current[idx] = 1;
                  }}
                  onMouseLeave={() => {
                    hoverTargetsRef.current[idx] = 0;
                  }}
                  onPointerDown={(e) => handleCardPointerDown(idx, e)}
                  onPointerUp={(e) => finishCardDrag(idx, e)}
                  onPointerCancel={(e) => finishCardDrag(idx, e)}
                  onKeyDown={(e) => {
                    if (e.key === "ArrowRight" || e.key === "ArrowDown") {
                      e.preventDefault();
                      focusCard(frontIndex + 1);
                    } else if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
                      e.preventDefault();
                      focusCard(frontIndex - 1);
                    } else if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      handleCardActivation(idx);
                    }
                  }}
                  aria-pressed={isFlipped}
                  aria-label={`${card.eyebrow}: ${card.title}, ${card.metricValue}${isFlipped ? ", showing card back" : ""}`}
                  className={`absolute bottom-[47.5%] w-[62%] aspect-[1.586/1] rounded-[16px] sm:rounded-[18px] text-left will-change-transform focus-visible:outline-2 focus-visible:outline-teal-600 ${
                    isFlipped ? "cursor-pointer" : isDraggingUI ? "cursor-grabbing" : "cursor-grab"
                  } ${
                    stage !== "idle"
                      ? "transition-[transform,opacity] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]"
                      : ""
                  }`}
                  style={{
                    transformStyle: "preserve-3d",
                    touchAction: "pan-y",
                  }}
                >
                  {/* FRONT FACE — Photorealistic Brushed-Metal Canvas Grain & Interactive Metrics */}
                  <div
                    className={`absolute inset-0 rounded-[16px] sm:rounded-[18px] border px-4 sm:px-5 pt-3 sm:pt-3.5 pb-8 sm:pb-10 flex flex-col justify-between overflow-hidden ${CARD_BORDERS[card.theme]}`}
                    style={{
                      background: CARD_FINISHES[card.theme],
                      boxShadow:
                        "0 20px 36px -14px rgba(15, 23, 42, 0.36), inset 0 1px 0 rgba(255,255,255,0.42), inset 0 0 0 1px rgba(255,255,255,0.12)",
                      backfaceVisibility: "hidden",
                      WebkitBackfaceVisibility: "hidden",
                      transform: "rotateY(0deg) translateZ(1px)",
                    }}
                  >
                    {/* Procedural HTML5 <canvas> Brushed Metallic Grain Overlay */}
                    {grainUrl && (
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-0 mix-blend-overlay opacity-[0.44]"
                        style={{
                          backgroundImage: `url("${grainUrl}")`,
                          backgroundSize: "100% 100%",
                        }}
                      />
                    )}

                    {/* Subtle Obsidian + Mint Rim Sheen on Growth Vault */}
                    {isGrowth && (
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-0"
                        style={{
                          background:
                            "radial-gradient(circle at 86% 18%, rgba(45, 212, 191, 0.16) 0%, rgba(45, 212, 191, 0) 56%)",
                        }}
                      />
                    )}

                    {/* Dynamic Pointer-Tracked Specular Metallic Sheen */}
                    <span
                      ref={(el) => {
                        glareElsRef.current[idx] = el;
                      }}
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 transition-opacity duration-200"
                      style={{
                        opacity: 0.08,
                        background:
                          "linear-gradient(120deg, rgba(255,255,255,0.28) 0%, rgba(255,255,255,0) 55%)",
                      }}
                    />

                    {/* Subtle Ambient Slot Depth Dimming (replaces CSS filter so preserve-3d stays intact) */}
                    <span
                      ref={(el) => {
                        depthDimElsRef.current[idx] = el;
                      }}
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 bg-black"
                      style={{ opacity: 0 }}
                    />

                    {/* Specular light sweep when card draws out on Sign In */}
                    {isDrawingPrimary && (
                      <span
                        aria-hidden="true"
                        className="wallet-card-glint pointer-events-none absolute inset-y-0 w-24 bg-gradient-to-r from-transparent via-white/50 to-transparent"
                      />
                    )}

                    {/* Top Row: Brand / Tier + Contactless Waves */}
                    <div className="relative flex items-center justify-between gap-2">
                      <span
                        className={`text-[10px] sm:text-[11px] font-semibold tracking-[0.14em] uppercase ${
                          isGrowth ? "text-teal-300" : inkPrimary
                        }`}
                      >
                        {card.eyebrow}
                      </span>
                      <Wifi
                        size={14}
                        className={`rotate-90 ${isGrowth ? "text-teal-300/75" : inkMuted}`}
                        aria-hidden="true"
                      />
                    </div>

                    {/* Middle Row: Brushed EMV Chip + Masked Card Digits */}
                    <div className="relative flex items-center justify-between gap-3">
                      <EmvChip finish={card.chipFinish} />
                      <span
                        className={`font-mono text-[11px] sm:text-xs tracking-[0.18em] tabular-nums ${inkMuted}`}
                      >
                        •••• {card.lastFour}
                      </span>
                    </div>

                    {/* Bottom Row: Seated Strictly Above Layer 3 Pocket Rim */}
                    <div
                      className={`relative flex items-end justify-between border-t pt-2 ${dividerColor}`}
                    >
                      <div className="min-w-0 pr-2">
                        <div className={`text-[8px] sm:text-[9px] uppercase tracking-wider ${inkMuted}`}>
                          {card.footerNote}
                        </div>
                        <div
                          className={`text-xs sm:text-[13.5px] font-semibold tracking-tight truncate ${inkPrimary}`}
                        >
                          {card.title}
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <div className={`text-[8px] sm:text-[9px] uppercase tracking-wider ${inkMuted}`}>
                          {card.metricLabel}
                        </div>
                        <div
                          className={`inline-flex items-center justify-end gap-1.5 font-mono text-xs sm:text-[13.5px] font-semibold tabular-nums ${inkPrimary}`}
                        >
                          {card.id === "savings" && (
                            <span
                              className="h-1.5 w-1.5 rounded-full bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.95)] shrink-0"
                              aria-hidden="true"
                            />
                          )}
                          <span>{card.metricValue}</span>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* BACK FACE — Revealed on Smooth 180-Deg 3D Flip Above Wallet Pocket */}
                  <div
                    className={`absolute inset-0 rounded-[16px] sm:rounded-[18px] border flex flex-col justify-between overflow-hidden ${CARD_BORDERS[card.theme]}`}
                    style={{
                      background: CARD_FINISHES[card.theme],
                      boxShadow:
                        "0 26px 46px -14px rgba(15, 23, 42, 0.42), inset 0 1px 0 rgba(255,255,255,0.42), inset 0 0 0 1px rgba(255,255,255,0.12)",
                      backfaceVisibility: "hidden",
                      WebkitBackfaceVisibility: "hidden",
                      transform: "rotateY(180deg) translateZ(1px)",
                    }}
                  >
                    {grainUrl && (
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-0 mix-blend-overlay opacity-[0.44]"
                        style={{
                          backgroundImage: `url("${grainUrl}")`,
                          backgroundSize: "100% 100%",
                        }}
                      />
                    )}
                    <span
                      ref={(el) => {
                        backGlareElsRef.current[idx] = el;
                      }}
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 transition-opacity duration-200"
                      style={{ opacity: 0.08 }}
                    />

                    {/* Full-bleed Magnetic Stripe */}
                    <div className="relative pt-3.5 sm:pt-4">
                      <div className="h-6 sm:h-7 w-full bg-gradient-to-r from-[#0b0d10] via-[#1d2128] to-[#0b0d10] border-y border-white/10" />
                    </div>

                    {/* Signature Strip + CVV Security Panel */}
                    <div className="relative px-4 sm:px-5 flex items-center gap-2.5">
                      <div className="flex-1 h-7 rounded bg-white/92 border border-black/10 px-2.5 flex items-center justify-between">
                        <span className="editorial-serif text-xs text-slate-700 truncate">
                          {name.trim() || "Ayushman Gupta"}
                        </span>
                        <span className="font-mono text-[9px] text-slate-400 tracking-wider">
                          AUTH
                        </span>
                      </div>
                      <div className="h-7 px-2.5 rounded bg-slate-900/90 text-white border border-white/15 flex items-center gap-1.5 shrink-0">
                        <span className="text-[8px] uppercase tracking-wider text-white/60">
                          CVV
                        </span>
                        <span className="font-mono text-xs font-semibold tracking-widest tabular-nums">
                          {CARD_SECURITY_CODES[card.id]}
                        </span>
                      </div>
                    </div>

                    {/* Live Reserve Specs & Return Hint */}
                    <div
                      className={`relative mx-4 sm:mx-5 mb-3 sm:mb-3.5 pt-2 border-t flex items-end justify-between gap-2 ${dividerColor}`}
                    >
                      <div>
                        <div className={`text-[8px] sm:text-[9px] uppercase tracking-wider ${inkMuted}`}>
                          {card.secondaryLabel}
                        </div>
                        <div className={`font-mono text-xs font-semibold ${inkPrimary}`}>
                          {card.secondaryValue}
                        </div>
                      </div>
                      <div className="text-right">
                        <div className={`text-[8px] sm:text-[9px] uppercase tracking-wider ${inkMuted}`}>
                          Click to flip back
                        </div>
                        <div className={`font-mono text-xs font-semibold tabular-nums ${inkPrimary}`}>
                          {card.metricValue}
                        </div>
                      </div>
                    </div>
                  </div>
                </button>
              );
            })}

            {/* LAYER 3 (z-index: 30, pointer-events: none): Front Curved Pocket Cutout + Micro Hint */}
            <div
              aria-hidden="true"
              className={`pointer-events-none absolute inset-0 transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                stage !== "idle" ? "opacity-0 translate-y-14 scale-92" : "opacity-100"
              }`}
              style={{ zIndex: 30 }}
            >
              <div
                className="w-full h-full"
                style={{
                  // Follows curved pocket lip for realistic upper-seam tuck contact shadow
                  filter:
                    "drop-shadow(0 -5px 7px rgba(15, 10, 7, 0.34)) drop-shadow(0 16px 24px rgba(15, 10, 7, 0.18))",
                }}
              >
                <img
                  src={WALLET_FRONT_IMAGE}
                  alt=""
                  draggable={false}
                  className="w-full h-full object-contain select-none"
                  style={{ clipPath: "inset(40% 8.5% 23% 8.5%)" }}
                />
              </div>
              <div className="absolute inset-x-0 top-[66.4%] flex justify-center px-6">
                <span className="inline-flex items-center gap-1.5 text-[9.5px] sm:text-[10.5px] font-medium tracking-[0.015em] text-[#cbb69f]/90">
                  <Mouse size={11} strokeWidth={1.8} className="text-[#cbb69f]" />
                  <span>
                    {stage !== "idle"
                      ? "Drawing card…"
                      : flippedCardIndex !== null
                        ? "Click card to return to wallet"
                        : isDraggingUI
                          ? "Release to swap card"
                          : "Hover to inspect · Click any card"}
                  </span>
                </span>
              </div>
            </div>
          </div>

          {/* Bottom Clean Card Deck Selector Tabs */}
          <div className="relative z-20 grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-4 border-t border-slate-100">
            {deck.map((card, idx) => {
              const active = frontIndex === idx;
              return (
                <button
                  key={card.id}
                  type="button"
                  onClick={() => focusCard(idx)}
                  aria-pressed={active}
                  className={`flex items-center gap-2 px-3.5 py-2.5 rounded-xl border text-left text-xs font-semibold transition-all cursor-pointer ${
                    active
                      ? "bg-[#0b0e0d] text-white border-[#0b0e0d] shadow-sm"
                      : "bg-white text-slate-600 border-slate-200/90 hover:border-slate-400 hover:text-slate-950"
                  }`}
                >
                  {active && (
                    <span
                      className="h-1.5 w-1.5 rounded-full bg-emerald-400 shrink-0"
                      aria-hidden="true"
                    />
                  )}
                  <span className="truncate">{card.shortLabel}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* RIGHT RAIL — Crisp Editorial Sign In / Create Account */}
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
                      className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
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
                    <em className="editorial-serif italic font-normal">wallet.</em>
                  </>
                ) : (
                  <>
                    Craft your{" "}
                    <em className="editorial-serif italic font-normal">money pass.</em>
                  </>
                )}
              </h1>
              <p className="text-sm text-slate-600 leading-relaxed">
                {mode === "signin"
                  ? "Sign in to draw your Titanium Pass from the wallet and flip straight into your dashboard."
                  : "Enter your monthly budget once—your cards update live on the left."}
              </p>
            </div>

            {/* Google Cloud Sync Button */}
            <button
              type="button"
              disabled={googleBusy || stage !== "idle"}
              onClick={handleGoogleSignIn}
              className="w-full inline-flex items-center justify-center gap-2.5 px-4 py-2.5 rounded-xl bg-white text-slate-900 border border-slate-200 hover:border-slate-950 text-xs font-semibold transition-colors whitespace-nowrap disabled:opacity-50 cursor-pointer"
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
              <span>or sign in with email</span>
              <span className="h-px flex-1 bg-slate-200" />
            </div>

            {/* Validated Form */}
            <form onSubmit={handleSubmit} className="space-y-4" noValidate>
              {mode === "signin" ? (
                <>
                  <label className="block space-y-1.5">
                    <span className="text-xs font-medium text-slate-700">Email address</span>
                    <div className="relative flex items-center">
                      <Mail
                        size={15}
                        className="pointer-events-none absolute left-3.5 text-slate-400"
                        aria-hidden="true"
                      />
                      <input
                        type="email"
                        value={email}
                        onChange={(e) => {
                          setEmail(e.target.value);
                          setError("");
                        }}
                        placeholder="ayushman@college.edu"
                        className="w-full rounded-xl border border-slate-200 pl-10 pr-3.5 py-2.5 text-sm text-slate-950 placeholder:text-slate-400 focus:border-slate-950 focus:outline-none transition-colors"
                      />
                    </div>
                  </label>
                  <label className="block space-y-1.5">
                    <span className="text-xs font-medium text-slate-700">Name on card</span>
                    <div className="relative flex items-center">
                      <CreditCard
                        size={15}
                        className="pointer-events-none absolute left-3.5 text-slate-400"
                        aria-hidden="true"
                      />
                      <input
                        type="text"
                        value={name}
                        onChange={(e) => {
                          setName(e.target.value);
                          setError("");
                        }}
                        placeholder="Ayushman Gupta"
                        className="w-full rounded-xl border border-slate-200 pl-10 pr-3.5 py-2.5 text-sm text-slate-950 placeholder:text-slate-400 focus:border-slate-950 focus:outline-none transition-colors"
                      />
                    </div>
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
                className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-[#070b14] text-white text-sm font-semibold hover:bg-slate-800 transition-colors whitespace-nowrap disabled:opacity-60 cursor-pointer"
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

            <p className="text-[11px] text-slate-500 flex items-center gap-2 pt-1">
              <ShieldCheck size={14} className="text-teal-700 shrink-0" />
              <span>Private &amp; secure · We never ask for bank passwords.</span>
            </p>
          </div>
        </div>
      </section>

      {/* Drawn Card Unfolds Cleanly Into Dashboard Workspace */}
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

            <div className="grid grid-cols-3 gap-3">
              <div className="rounded-2xl bg-slate-950 text-white p-4">
                <div className="text-[11px] text-slate-400">Monthly budget</div>
                <div className="font-mono text-lg font-semibold tabular-nums mt-1">
                  {deck[0].metricValue}
                </div>
              </div>
              <div className="rounded-2xl bg-slate-50 border border-slate-200 p-4">
                <div className="text-[11px] text-slate-500">Safe per day</div>
                <div className="font-mono text-lg font-semibold text-teal-700 tabular-nums mt-1">
                  {deck[0].secondaryValue}
                </div>
              </div>
              <div className="rounded-2xl bg-slate-50 border border-slate-200 p-4">
                <div className="text-[11px] text-slate-500">Category budgets</div>
                <div className="font-mono text-lg font-semibold text-slate-950 mt-1">
                  5 budgets ready
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
