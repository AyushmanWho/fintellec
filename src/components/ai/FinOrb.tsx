import { useEffect, useRef } from "react";

interface SphereParticle {
  x: number;
  y: number;
  z: number;
  phi: number;
  theta: number;
  isAccent: boolean;
  baseSize: number;
}

function createFibonacciParticles(count: number): SphereParticle[] {
  const particles: SphereParticle[] = [];
  const golden = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < count; i += 1) {
    const y = 1 - (i / Math.max(1, count - 1)) * 2;
    const r = Math.sqrt(Math.max(0, 1 - y * y));
    const theta = golden * i;
    particles.push({
      x: Math.cos(theta) * r,
      y,
      z: Math.sin(theta) * r,
      phi: Math.acos(Math.max(-1, Math.min(1, y))),
      theta,
      isAccent: i % 3 !== 0,
      baseSize: i % 6 === 0 ? 1.55 : 1.0,
    });
  }
  return particles;
}

/**
 * Minimalist bear-hooded character face emblem for FIN.
 */
export function FinLogo({
  size = 24,
  className = "",
  label = "FIN logo",
}: {
  size?: number;
  className?: string;
  label?: string;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      fill="none"
      role="img"
      aria-label={label}
      data-testid="fin-logo"
      className={`shrink-0 select-none ${className}`}
    >
      <circle cx="26" cy="24" r="13.5" fill="#0b0e0d" stroke="#0b0e0d" strokeWidth="6.5" />
      <circle cx="74" cy="24" r="13.5" fill="#0b0e0d" stroke="#0b0e0d" strokeWidth="6.5" />
      <rect
        x="16"
        y="20"
        width="68"
        height="64"
        rx="28"
        fill="#0b0e0d"
        stroke="#0b0e0d"
        strokeWidth="6.5"
      />
      <circle cx="26" cy="24" r="12.8" fill="#ffffff" />
      <circle cx="74" cy="24" r="12.8" fill="#ffffff" />
      <rect x="16" y="20" width="68" height="64" rx="28" fill="#ffffff" />
      <path
        d="M36 33.5C43 29.5 57 29.5 64 33.5"
        stroke="#0b0e0d"
        strokeWidth="4.4"
        strokeLinecap="round"
      />
      <rect
        x="27.5"
        y="37.5"
        width="45"
        height="37"
        rx="18.5"
        fill="#ffffff"
        stroke="#0b0e0d"
        strokeWidth="5"
      />
      <ellipse cx="41.5" cy="53.5" rx="3.3" ry="5.5" fill="#0b0e0d" />
      <ellipse cx="58.5" cy="53.5" rx="3.3" ry="5.5" fill="#0b0e0d" />
      <path
        d="M42.8 63.5C46 67.5 54 67.5 57.2 63.5"
        stroke="#0b0e0d"
        strokeWidth="4.6"
        strokeLinecap="round"
      />
    </svg>
  );
}

export type FinOrbMode = "idle" | "thinking" | "voice";

export function FinOrb({
  size = 36,
  speaking = false,
  mode,
  impulseTick = 0,
  audioLevel = 0,
  audioLevelGetter,
  className = "",
  variant = "emerald",
  label = "FIN talking animation",
}: {
  size?: number;
  speaking?: boolean;
  mode?: FinOrbMode;
  impulseTick?: number;
  audioLevel?: number;
  audioLevelGetter?: () => number;
  className?: string;
  variant?: "obsidian" | "emerald" | "bare";
  label?: string;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const modeRef = useRef<FinOrbMode>(mode ?? (speaking ? "thinking" : "idle"));
  const audioRef = useRef<number>(audioLevel);
  const audioGetterRef = useRef<(() => number) | undefined>(audioLevelGetter);
  const impulseRef = useRef<number>(0);
  const ripplePhaseRef = useRef<number>(0);
  const tiltTargetRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });

  useEffect(() => {
    audioGetterRef.current = audioLevelGetter;
  }, [audioLevelGetter]);

  useEffect(() => {
    modeRef.current = mode ?? (speaking ? "thinking" : "idle");
  }, [mode, speaking]);

  useEffect(() => {
    audioRef.current = audioLevel;
  }, [audioLevel]);

  useEffect(() => {
    if (impulseTick > 0) {
      impulseRef.current = 1.0;
      ripplePhaseRef.current = 0;
    }
  }, [impulseTick]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const onMove = (e: MouseEvent) => {
      const nx = (e.clientX / Math.max(1, window.innerWidth) - 0.5) * 2;
      const ny = (e.clientY / Math.max(1, window.innerHeight) - 0.5) * 2;
      tiltTargetRef.current = { x: ny * 0.55, y: nx * 0.55 };
    };
    window.addEventListener("mousemove", onMove, { passive: true });
    return () => window.removeEventListener("mousemove", onMove);
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const dpr = typeof window !== "undefined" ? Math.min(window.devicePixelRatio || 1, 2) : 1;
    canvas.width = size * dpr;
    canvas.height = size * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const particleCount = size >= 120 ? 180 : size >= 40 ? 130 : 96;
    const particles = createFibonacciParticles(particleCount);
    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let rotY = 0;
    let rotX = 0.25;
    let t = 0;
    let rafId = 0;
    let lastPaint = 0;

    const drawFrame = (now = 0) => {
      if (!prefersReduced) {
        rafId = window.requestAnimationFrame(drawFrame);
      }

      if (typeof document !== "undefined" && document.hidden) return;
      if (lastPaint !== 0 && now - lastPaint < 30) return;
      lastPaint = now;

      const half = size / 2;
      const activeMode = modeRef.current;
      const level = audioGetterRef.current ? audioGetterRef.current() : audioRef.current;

      ctx.clearRect(0, 0, size, size);

      if (!prefersReduced) {
        t += 0.028;
        impulseRef.current *= 0.88;
        ripplePhaseRef.current += 0.24;
      }

      let speedY = 0.015;
      let baseRadius = size * 0.41;

      if (activeMode === "thinking") {
        speedY = 0.055;
        baseRadius = size * (0.38 + Math.sin(t * 7) * 0.025);
      } else if (activeMode === "voice") {
        speedY = 0.026 + level * 0.045;
        baseRadius = size * (0.39 + level * 0.07);
      } else {
        speedY = 0.015 + impulseRef.current * 0.065;
        baseRadius = size * (0.41 + Math.sin(t * 2) * 0.012 + impulseRef.current * 0.02);
      }

      if (!prefersReduced) {
        rotY += speedY;
        rotX += (0.25 + tiltTargetRef.current.x - rotX) * 0.1;
      }

      const effectiveY = rotY + tiltTargetRef.current.y;
      const cosY = Math.cos(effectiveY);
      const sinY = Math.sin(effectiveY);
      const cosX = Math.cos(rotX);
      const sinX = Math.sin(rotX);
      const accentRGB = "20, 226, 168";

      const projected: Array<{
        sx: number;
        sy: number;
        z: number;
        alpha: number;
        dotSize: number;
        isAccent: boolean;
      }> = [];

      for (let i = 0; i < particles.length; i += 1) {
        const p = particles[i];
        let rMod = 1.0;

        if (impulseRef.current > 0.03) {
          rMod += Math.sin(p.phi * 5 - ripplePhaseRef.current) * 0.14 * impulseRef.current;
        }
        if (activeMode === "voice" && level > 0.02) {
          const harmonic = Math.sin(p.theta * 3 + t * 6) * Math.cos(p.phi * 4 - t * 4);
          rMod += harmonic * level * 0.13;
        }
        if (activeMode === "thinking") {
          rMod += Math.sin(p.theta * 2 + t * 9) * 0.06;
        }

        const px = p.x * rMod;
        const py = p.y * rMod;
        const pz = p.z * rMod;

        const x1 = px * cosY - pz * sinY;
        const z1 = pz * cosY + px * sinY;
        const y2 = py * cosX - z1 * sinX;
        const z2 = z1 * cosX + py * sinX;

        const scale = 1.65 / (2.45 - z2);
        projected.push({
          sx: half + x1 * baseRadius * scale,
          sy: half + y2 * baseRadius * scale,
          z: z2,
          alpha: Math.max(0.22, Math.min(1, (z2 + 1.15) / 2.0)),
          dotSize: p.baseSize * scale * (size >= 120 ? 1.32 : size >= 40 ? 0.92 : 0.85),
          isAccent: p.isAccent,
        });
      }

      projected.sort((a, b) => a.z - b.z);

      if (size >= 38) {
        ctx.lineWidth = 0.55;
        const step = size >= 120 ? 7 : 12;
        for (let i = 0; i < projected.length; i += step) {
          const a = projected[i];
          const b = projected[(i + 3) % projected.length];
          if (a.z > 0 && b.z > 0) {
            const dist = Math.hypot(a.sx - b.sx, a.sy - b.sy);
            if (dist < size * 0.24) {
              ctx.strokeStyle = `rgba(${accentRGB}, ${0.15 * a.alpha})`;
              ctx.beginPath();
              ctx.moveTo(a.sx, a.sy);
              ctx.lineTo(b.sx, b.sy);
              ctx.stroke();
            }
          }
        }
      }

      for (let i = 0; i < projected.length; i += 1) {
        const pt = projected[i];
        ctx.beginPath();
        ctx.arc(pt.sx, pt.sy, pt.dotSize, 0, Math.PI * 2);
        const boost = activeMode === "thinking" ? 0.18 : 0;
        if (pt.isAccent) {
          ctx.fillStyle = `rgba(${accentRGB}, ${Math.min(1, pt.alpha + boost)})`;
        } else {
          ctx.fillStyle = `rgba(255, 255, 255, ${Math.min(1, pt.alpha * 0.9)})`;
        }
        ctx.fill();
      }
    };

    drawFrame();

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [size]);

  const surfaceClass =
    variant === "bare"
      ? ""
      : variant === "emerald"
        ? "bg-[radial-gradient(circle_at_35%_30%,#0b2921_0%,#06120e_64%,#030605_100%)] border border-emerald-400/20 shadow-[0_6px_18px_-6px_rgba(20,226,168,0.28),inset_0_1px_1px_rgba(255,255,255,0.12)]"
        : "bg-[radial-gradient(circle_at_35%_28%,#142621_0%,#080d0b_64%,#050706_100%)] border border-white/15 shadow-[inset_0_1px_1px_rgba(255,255,255,0.14)]";

  const activeSpeaking = speaking || mode === "thinking" || mode === "voice";

  return (
    <span
      data-testid="fin-orb"
      data-fin-speaking={activeSpeaking ? "true" : "false"}
      role="img"
      aria-label={label}
      className={`relative inline-flex items-center justify-center rounded-full overflow-hidden shrink-0 select-none ${surfaceClass} ${className}`}
      style={{ width: size, height: size }}
    >
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className="block w-full h-full pointer-events-none"
        style={{ width: size, height: size }}
      />
    </span>
  );
}
