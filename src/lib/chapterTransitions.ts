export interface StoryChapterTransitionMeta {
  id: string;
  number: string;
  label: string;
  nextId: string | null;
  nextLabel: string | null;
  theme: "light" | "dark";
}

export const STORY_CHAPTER_TRANSITIONS: readonly StoryChapterTransitionMeta[] = [
  {
    id: "student-life",
    number: "01",
    label: "The monthly reality",
    nextId: "the-choice",
    nextLabel: "The 5-second pause",
    theme: "light",
  },
  {
    id: "the-choice",
    number: "02",
    label: "The 5-second pause",
    nextId: "your-plans",
    nextLabel: "Your three vaults",
    theme: "light",
  },
  {
    id: "your-plans",
    number: "03",
    label: "Your three vaults",
    nextId: "why-fintellec",
    nextLabel: "Why we built it",
    theme: "light",
  },
  {
    id: "why-fintellec",
    number: "04",
    label: "Why we built it",
    nextId: "your-direction",
    nextLabel: "Your next move",
    theme: "dark",
  },
  {
    id: "your-direction",
    number: "05",
    label: "Your next move",
    nextId: null,
    nextLabel: null,
    theme: "light",
  },
] as const;

export interface SheetTransitionFrame {
  scaleX: number;
  radiusPx: number;
  crestScaleX: number;
  shadowOpacity: number;
}

export interface OutgoingRecessionFrame {
  scale: number;
  translateY: number;
  opacity: number;
}

function clamp01(value: number): number {
  return Math.max(0, Math.min(1, value));
}

function easeOutQuint(t: number): number {
  const c = clamp01(t);
  return 1 - Math.pow(1 - c, 5);
}

/**
 * Computes the Slice-inspired curved folio sheet expansion as an incoming
 * chapter rises from the bottom of the viewport and locks edge-to-edge.
 */
export function computeSheetTransitionFrame(progress: number): SheetTransitionFrame {
  const p = clamp01(progress);
  const eased = easeOutQuint(p);
  const crestEased = easeOutQuint(clamp01(p * 1.25));

  return {
    scaleX: p >= 1 ? 1 : 0.88 + 0.12 * eased,
    radiusPx: p >= 1 ? 0 : Math.round((1 - eased) * 56 * 100) / 100,
    crestScaleX: crestEased,
    shadowOpacity: p >= 1 ? 0 : Math.round((1 - eased) * 1000) / 1000,
  };
}

/**
 * Computes the subtle depth recession of an outgoing chapter as the next
 * chapter sheet rises over it.
 */
export function computeOutgoingRecessionFrame(progress: number): OutgoingRecessionFrame {
  const p = clamp01(progress);
  const eased = p * p * (3 - 2 * p);

  return {
    scale: p <= 0 ? 1 : 1 - 0.045 * eased,
    translateY: p <= 0 ? 0 : -34 * eased,
    opacity: p <= 0 ? 1 : 1 - 0.72 * eased,
  };
}

/**
 * Smoothly glides the viewport to a target chapter section using a silky
 * quintic in-out curve (or jumps cleanly when reduced motion is preferred).
 */
export function glideToChapter(targetId: string, reducedMotion: boolean): void {
  if (typeof window === "undefined" || typeof document === "undefined") return;
  const target = document.getElementById(targetId);
  if (!target) return;

  const destinationY = Math.max(
    0,
    Math.min(
      document.documentElement.scrollHeight - window.innerHeight,
      target.getBoundingClientRect().top + window.scrollY,
    ),
  );

  if (reducedMotion) {
    window.scrollTo({ top: destinationY, behavior: "instant" });
    return;
  }

  const startY = window.scrollY;
  const deltaY = destinationY - startY;
  if (Math.abs(deltaY) < 4) return;

  const durationMs = Math.min(1150, Math.max(760, Math.abs(deltaY) * 0.75));
  const startTime = performance.now();

  const easeInOutQuart = (t: number) =>
    t < 0.5 ? 8 * t * t * t * t : 1 - Math.pow(-2 * t + 2, 4) / 2;

  let cancelled = false;
  const cancelOnUserInput = () => {
    cancelled = true;
    window.removeEventListener("wheel", cancelOnUserInput);
    window.removeEventListener("touchstart", cancelOnUserInput);
    window.removeEventListener("keydown", cancelOnUserInput);
  };
  window.addEventListener("wheel", cancelOnUserInput, { passive: true, once: true });
  window.addEventListener("touchstart", cancelOnUserInput, { passive: true, once: true });
  window.addEventListener("keydown", cancelOnUserInput, { passive: true, once: true });

  const step = (now: number) => {
    if (cancelled) return;
    const rawT = clamp01((now - startTime) / durationMs);
    const eased = easeInOutQuart(rawT);
    window.scrollTo({ top: startY + deltaY * eased, behavior: "instant" });
    if (rawT < 1) {
      window.requestAnimationFrame(step);
    } else {
      cancelOnUserInput();
    }
  };

  window.requestAnimationFrame(step);
}
