export const HERO_HEADLINE = {
  line1: "Every rupee has",
  line2Prefix: "a ",
  line2Emphasis: "place to go.",
} as const;

export const HERO_SCENE_READY_EVENT = "fintellec:hero-scene-ready";
export const HERO_TYPE_COMPLETE_EVENT = "fintellec:hero-type-complete";

export const HERO_INTRO_TIMELINE = {
  coinsDurationMs: 1840,
  typeStartMs: 360,
  charStepMs: 42,
  lineBreakPauseMs: 130,
  navbarStartMs: 1740,
  restStartMs: 1940,
  cursorHoldAfterTypeMs: 750,
} as const;

export interface TypewriterFrame {
  line1: string;
  line2Prefix: string;
  line2Emphasis: string;
  hasStartedLine2: boolean;
  isTyping: boolean;
  done: boolean;
  showCursor: boolean;
  cursorBlink: boolean;
}

export interface CoinIntroPose {
  position: [number, number, number];
  rotation: [number, number, number];
  scale: number;
  progress: number;
  settleEndSec: number;
}

export function shouldSkipHeroIntro(reducedMotion: boolean, search = ""): boolean {
  if (reducedMotion) return true;
  if (!search) return false;
  try {
    const params = new URLSearchParams(search);
    return params.get("autostart") === "1";
  } catch {
    return false;
  }
}

export function getTypewriterEndMs(): number {
  const line1Len = HERO_HEADLINE.line1.length;
  const line2Len = HERO_HEADLINE.line2Prefix.length + HERO_HEADLINE.line2Emphasis.length;
  return (
    HERO_INTRO_TIMELINE.typeStartMs +
    line1Len * HERO_INTRO_TIMELINE.charStepMs +
    HERO_INTRO_TIMELINE.lineBreakPauseMs +
    line2Len * HERO_INTRO_TIMELINE.charStepMs
  );
}

export function getTypewriterFrame(elapsedMs: number, skip = false): TypewriterFrame {
  const { line1, line2Prefix, line2Emphasis } = HERO_HEADLINE;
  const line1Len = line1.length;
  const line2PrefixLen = line2Prefix.length;
  const line2TotalLen = line2PrefixLen + line2Emphasis.length;

  if (skip) {
    return {
      line1,
      line2Prefix,
      line2Emphasis,
      hasStartedLine2: true,
      isTyping: false,
      done: true,
      showCursor: false,
      cursorBlink: false,
    };
  }

  const startMs = HERO_INTRO_TIMELINE.typeStartMs;
  const stepMs = HERO_INTRO_TIMELINE.charStepMs;
  const pauseMs = HERO_INTRO_TIMELINE.lineBreakPauseMs;
  const line1DurationMs = line1Len * stepMs;
  const line2StartMs = startMs + line1DurationMs + pauseMs;
  const endMs = line2StartMs + line2TotalLen * stepMs;

  if (elapsedMs < startMs) {
    return {
      line1: "",
      line2Prefix: "",
      line2Emphasis: "",
      hasStartedLine2: false,
      isTyping: false,
      done: false,
      showCursor: elapsedMs >= 120,
      cursorBlink: true,
    };
  }

  if (elapsedMs < startMs + line1DurationMs) {
    const count = Math.min(line1Len, Math.floor((elapsedMs - startMs) / stepMs) + 1);
    return {
      line1: line1.slice(0, count),
      line2Prefix: "",
      line2Emphasis: "",
      hasStartedLine2: false,
      isTyping: true,
      done: false,
      showCursor: true,
      cursorBlink: false,
    };
  }

  if (elapsedMs < line2StartMs) {
    return {
      line1,
      line2Prefix: "",
      line2Emphasis: "",
      hasStartedLine2: false,
      isTyping: true,
      done: false,
      showCursor: true,
      cursorBlink: false,
    };
  }

  if (elapsedMs < endMs) {
    const line2Count = Math.min(line2TotalLen, Math.floor((elapsedMs - line2StartMs) / stepMs) + 1);
    const prefixCount = Math.min(line2PrefixLen, line2Count);
    const emphasisCount = Math.max(0, line2Count - line2PrefixLen);
    return {
      line1,
      line2Prefix: line2Prefix.slice(0, prefixCount),
      line2Emphasis: line2Emphasis.slice(0, emphasisCount),
      hasStartedLine2: true,
      isTyping: true,
      done: false,
      showCursor: true,
      cursorBlink: false,
    };
  }

  const showCursor = elapsedMs < endMs + HERO_INTRO_TIMELINE.cursorHoldAfterTypeMs;
  return {
    line1,
    line2Prefix,
    line2Emphasis,
    hasStartedLine2: true,
    isTyping: false,
    done: true,
    showCursor,
    cursorBlink: true,
  };
}

/**
 * C2-continuous silky glide curve: starts gently with zero launch jerk,
 * builds fluid momentum through the middle, then feathers smoothly into rest
 * with an extended magnetic deceleration tail.
 */
function easeUltraSmoothGlide(t: number): number {
  if (t <= 0) return 0;
  if (t >= 1) return 1;
  // Smoothstep-warped quintic ease-out: zero derivative at both t=0 and t=1,
  // with long, velvety deceleration across the final 65% of motion.
  const smoothStart = t * t * (3 - 2 * t);
  const quinticOut = 1 - Math.pow(1 - t, 5);
  // Blend quickly from smooth launch into long quintic deceleration
  const blend = Math.min(1, t * 2.4);
  const smoothBlend = blend * blend * (3 - 2 * blend);
  return smoothStart * (1 - smoothBlend) + quinticOut * smoothBlend;
}

function smootherstep(t: number): number {
  if (t <= 0) return 0;
  if (t >= 1) return 1;
  return t * t * t * (t * (t * 6 - 15) + 10);
}

function lerp(a: number, b: number, t: number): number {
  if (t <= 0) return a;
  if (t >= 1) return b;
  return a + (b - a) * t;
}

function quadBezier(p0: number, p1: number, p2: number, t: number): number {
  if (t <= 0) return p0;
  if (t >= 1) return p2;
  const inv = 1 - t;
  return inv * inv * p0 + 2 * inv * t * p1 + t * t * p2;
}

export interface ArchHandoffOffset {
  offsetX: number;
  offsetY: number;
  offsetZ: number;
  rotYOffset: number;
  rotZOffset: number;
  scaleMultiplier: number;
}

/**
 * Computes the graceful "baton handoff" when scrolling down from the Hero arch:
 * flanking coins gently angle edge-on, fan outward, and recede into depth while
 * the center protagonist coin surges slightly forward toward the viewer before
 * dropping into the first mechanical chamber.
 */
export function computeArchHandoffOffsets(
  index: number,
  centerIndex: number,
  scrollChapter: number,
): ArchHandoffOffset {
  const progress = Math.max(0, Math.min(1, scrollChapter / 0.58));
  if (progress <= 0) {
    return {
      offsetX: 0,
      offsetY: 0,
      offsetZ: 0,
      rotYOffset: 0,
      rotZOffset: 0,
      scaleMultiplier: 1,
    };
  }

  const eased = smootherstep(progress);
  if (index === centerIndex) {
    const surge = Math.sin(eased * Math.PI);
    return {
      offsetX: 0,
      offsetY: surge * 0.08,
      offsetZ: surge * 0.72,
      rotYOffset: surge * 0.18,
      rotZOffset: 0,
      scaleMultiplier: 1 + surge * 0.05,
    };
  }

  const isLeft = index < centerIndex;
  const sideSign = isLeft ? -1 : 1;
  const distNorm = Math.abs(index - centerIndex) / Math.max(1, centerIndex);

  return {
    offsetX: sideSign * (0.35 + distNorm * 0.85) * eased,
    offsetY: -0.22 * (0.4 + distNorm * 0.6) * eased,
    offsetZ: -(0.75 + distNorm * 0.9) * eased,
    rotYOffset: sideSign * (0.58 + distNorm * 0.36) * eased,
    rotZOffset: sideSign * 0.14 * eased,
    scaleMultiplier: lerp(1, 0.74 - distNorm * 0.08, eased),
  };
}

/**
 * Zero-pop continuous idle float offset that ramps in seamlessly after a coin
 * finishes its opening glide, eliminating any discontinuity on arrival.
 */
export function computeCoinIdleFloat(
  elapsedSec: number,
  settleEndSec: number,
  index: number,
): number {
  const after = elapsedSec - settleEndSec;
  if (after <= 0) return 0;
  const envelope = smootherstep(Math.min(1, after / 0.85));
  return Math.sin(after * 1.05 + index * 0.45) * 0.026 * envelope;
}

/**
 * Computes each coin's opening pose as two mirrored silk ribbons glide in from
 * the left and right wings (inner coins leading cleanly so coins never bunch or
 * overtake each other), crowned by the center coin blooming softly into the crest.
 */
export function computeCoinArchIntroPose(
  index: number,
  centerIndex: number,
  targetPos: readonly [number, number, number],
  targetRot: readonly [number, number, number],
  targetScale: number,
  elapsedSec: number,
  completed: boolean,
): CoinIntroPose {
  const [tx, rawTy, tz] = targetPos;
  const ty = rawTy - 0.3;
  const isCenter = index === centerIndex;

  if (isCenter) {
    const startSec = 0.56;
    const durationSec = 1.18;
    const settleEndSec = startSec + durationSec;

    if (completed) {
      return {
        position: [tx, ty, tz],
        rotation: [targetRot[0], targetRot[1], targetRot[2]],
        scale: targetScale,
        progress: 1,
        settleEndSec,
      };
    }

    const rawT = Math.max(0, Math.min(1, (elapsedSec - startSec) / durationSec));
    const eased = easeUltraSmoothGlide(rawT);
    // Start completely scaled down (0) before startSec so no static dot floats mid-air,
    // then bloom smoothly into full size as the coin settles into the crown.
    const scaleEased = smootherstep(Math.min(1, rawT * 1.45));

    const startX = 0;
    const startY = ty + 2.4;
    const startZ = tz - 4.2;
    const ctrlY = ty + 1.0;
    const ctrlZ = tz - 1.1;

    return {
      position: [
        lerp(startX, tx, eased),
        quadBezier(startY, ctrlY, ty, eased),
        quadBezier(startZ, ctrlZ, tz, eased),
      ],
      rotation: [
        targetRot[0] + (1 - eased) * 0.24,
        targetRot[1] + (1 - eased) * Math.PI * 0.44,
        targetRot[2] + (1 - eased) * -0.14,
      ],
      scale: targetScale * scaleEased,
      progress: eased,
      settleEndSec,
    };
  }

  const isLeft = index < centerIndex;
  const sideSign = isLeft ? -1 : 1;
  // Inner coins lead the ribbon so the stream flows cleanly into the arch with zero overtaking:
  // (4 & 6) lead first, then (3 & 7), (2 & 8), (1 & 9), and finally outer anchors (0 & 10).
  const distanceFromCenter = Math.abs(index - centerIndex) - 1; // 0 for (4,6) .. 4 for (0,10)
  const startSec = 0.04 + distanceFromCenter * 0.095;
  const durationSec = 1.32 - distanceFromCenter * 0.04;
  const settleEndSec = startSec + durationSec;

  if (completed) {
    return {
      position: [tx, ty, tz],
      rotation: [targetRot[0], targetRot[1], targetRot[2]],
      scale: targetScale,
      progress: 1,
      settleEndSec,
    };
  }

  const rawT = Math.max(0, Math.min(1, (elapsedSec - startSec) / durationSec));
  const eased = easeUltraSmoothGlide(rawT);
  const scaleEased = smootherstep(rawT);

  const startX = sideSign * (16.4 + distanceFromCenter * 0.55);
  const startY = ty - 1.05;
  const startZ = tz - 1.8;

  // Sweeping quadratic Bezier control point traces a laminar ribbon curve into each slot
  const ctrlX = lerp(startX, tx, 0.46);
  const ctrlY = Math.max(startY, ty) + 0.58;
  const ctrlZ = lerp(startZ, tz, 0.65) + 0.28;
  const bankTilt = Math.sin(eased * Math.PI) * sideSign * 0.13;

  return {
    position: [
      quadBezier(startX, ctrlX, tx, eased),
      quadBezier(startY, ctrlY, ty, eased),
      quadBezier(startZ, ctrlZ, tz, eased),
    ],
    rotation: [
      targetRot[0] + (1 - eased) * -0.16,
      targetRot[1] + (1 - eased) * sideSign * Math.PI * 0.52,
      targetRot[2] + (1 - eased) * sideSign * 0.22 + bankTilt,
    ],
    scale: targetScale * lerp(0.78, 1, scaleEased),
    progress: eased,
    settleEndSec,
  };
}
