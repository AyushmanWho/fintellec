export interface CardRolodexTransform {
  x: number;
  y: number;
  scale: number;
  rotateX: number;
  rotateY: number;
  rotateZ: number;
  opacity: number;
  brightness: number;
  zIndex: number;
  frontness: number; // 0 (deepest in pocket) -> 1 (elevated front card)
}

export interface WalletCardModel {
  id: "pass" | "savings" | "budget" | "growth";
  eyebrow: string;
  shortLabel: string;
  title: string;
  lastFour: string;
  metricLabel: string;
  metricValue: string;
  secondaryLabel: string;
  secondaryValue: string;
  footerNote: string;
  theme: "titanium" | "emerald" | "gold" | "pearl";
  chipFinish: "gold" | "silver";
  lightInk: boolean;
}

/**
 * Computes tight, physical 3D Rolodex / vertical-wheel kinematics so cards revolve
 * cleanly inside the sculpted leather wallet width instead of drifting sideways.
 * - angle = 0: Frontmost card elevated cleanly out of the leather pocket lip.
 * - angle = PI/2: Rising & arching gracefully back over the deck.
 * - angle = PI: Tucked deepest in the rear wallet slot.
 * - angle = 3*PI/2: Stepping smoothly upward toward the front slot.
 */
export function computeCardOrbitTransform(
  cardIndex: number,
  totalCards: number,
  phaseRad: number,
): CardRolodexTransform {
  const safeTotal = Math.max(1, totalCards);
  const angle = phaseRad + (cardIndex * Math.PI * 2) / safeTotal;

  const sinA = Math.sin(angle);
  const cosA = Math.cos(angle);
  const frontness = (cosA + 1) / 2; // 0..1

  // Tight horizontal micro-fan (±34px) so cards stay authentically nested in the wallet
  const x = Math.round(sinA * 34 * 10) / 10 || 0;
  // Front card sits proudest at -48px; transitioning cards arc cleanly up (-74px on rise) and nest to +22px in back
  const arcLift = Math.max(0, sinA) * 26;
  const y = Math.round((24 - frontness * 72 - arcLift) * 10) / 10 || 0;
  const scale = Math.round((0.84 + frontness * 0.16) * 1000) / 1000;
  const rotateX = Math.round((-sinA * 10) * 10) / 10 || 0;
  const rotateY = Math.round((-sinA * 14) * 10) / 10 || 0;
  const rotateZ = Math.round((sinA * 4.5) * 10) / 10 || 0;
  // Keep cards solid opaque; subtle depth shading gives physical metallic thickness
  const opacity = Math.round((0.94 + frontness * 0.06) * 1000) / 1000;
  const brightness = Math.round((0.76 + frontness * 0.24) * 1000) / 1000;
  const zIndex = Math.round(12 + frontness * 28);

  return {
    x,
    y,
    scale,
    rotateX,
    rotateY,
    rotateZ,
    opacity,
    brightness,
    zIndex,
    frontness: Math.round(frontness * 1000) / 1000,
  };
}

export function getFrontCardIndex(totalCards: number, phaseRad: number): number {
  let bestIdx = 0;
  let bestFront = -1;
  for (let i = 0; i < totalCards; i++) {
    const t = computeCardOrbitTransform(i, totalCards, phaseRad);
    if (t.frontness > bestFront) {
      bestFront = t.frontness;
      bestIdx = i;
    }
  }
  return bestIdx;
}

export function buildWalletDeck(params: {
  name: string;
  campus: string;
  monthlyPool: number;
}): WalletCardModel[] {
  const cleanName = params.name.trim() || "Ayushman Gupta";
  const cleanCampus = params.campus.trim() || "Delhi · Semester 6";
  const pool = Math.max(1000, Math.round(Number.isFinite(params.monthlyPool) ? params.monthlyPool : 18000));
  const safeDaily = Math.round((pool * 0.68) / 30);
  const ringFenced = Math.round(pool * 0.32);
  const months = 36;
  const r = 0.12 / 12;
  const sip3Yr = Math.round(ringFenced * (((Math.pow(1 + r, months) - 1) / r) * (1 + r)));

  const inr = (v: number) => `₹${v.toLocaleString("en-IN")}`;

  return [
    {
      id: "pass",
      eyebrow: "TITANIUM PASS",
      shortLabel: "Titanium",
      title: cleanName,
      lastFour: "4821",
      metricLabel: "Monthly budget",
      metricValue: inr(pool),
      secondaryLabel: "Safe per day",
      secondaryValue: `${inr(safeDaily)}/d`,
      footerNote: cleanCampus,
      theme: "titanium",
      chipFinish: "gold",
      lightInk: true,
    },
    {
      id: "savings",
      eyebrow: "MONTHLY SAVINGS",
      shortLabel: "Savings",
      title: "Protected Savings",
      lastFour: "9042",
      metricLabel: "Protected",
      metricValue: inr(ringFenced),
      secondaryLabel: "Saved",
      secondaryValue: "32% saved",
      footerNote: "Saved automatically",
      theme: "emerald",
      chipFinish: "silver",
      lightInk: true,
    },
    {
      id: "budget",
      eyebrow: "CATEGORY BUDGETS",
      shortLabel: "Budgets",
      title: "5 Monthly Budgets",
      lastFour: "3170",
      metricLabel: "Status",
      metricValue: "Healthy",
      secondaryLabel: "Spend check",
      secondaryValue: "Ready",
      footerNote: "Food · Travel · Study",
      theme: "gold",
      chipFinish: "gold",
      lightInk: false,
    },
    {
      id: "growth",
      eyebrow: "SAVINGS GROWTH",
      shortLabel: "Growth",
      title: "3-Year Growth",
      lastFour: "7719",
      metricLabel: "Projected value",
      metricValue: inr(sip3Yr),
      secondaryLabel: "Index SIP",
      secondaryValue: "12% p.a.",
      footerNote: "Long-term savings",
      theme: "pearl",
      chipFinish: "silver",
      lightInk: true,
    },
  ];
}

export interface SpringState1D {
  value: number;
  velocity: number;
}

/**
 * Frame-rate-independent damped harmonic oscillator (sub-stepped at <= 8ms)
 * so card motion responds realistically to stiffness and damping without overshoot spikes.
 */
export function stepSpring1D(
  state: SpringState1D,
  target: number,
  dtSeconds: number,
  stiffness = 260,
  damping = 26,
): SpringState1D {
  const safeDt = Math.max(0, Math.min(0.05, dtSeconds));
  if (safeDt === 0) return { ...state };

  const subSteps = Math.max(1, Math.ceil(safeDt / 0.008));
  const h = safeDt / subSteps;
  let value = state.value;
  let velocity = state.velocity;

  for (let s = 0; s < subSteps; s++) {
    const accel = stiffness * (target - value) - damping * velocity;
    velocity += accel * h;
    value += velocity * h;
  }

  if (Math.abs(target - value) < 0.0005 && Math.abs(velocity) < 0.002) {
    return { value: target, velocity: 0 };
  }

  return { value, velocity };
}

export interface ElasticDragResult {
  x: number;
  y: number;
  rotateZ: number;
  shouldAdvance: boolean;
  direction: 1 | -1;
}

/**
 * Realistic leather pocket drag physics:
 * - Pulling UP draws the card smoothly out of the sleeve.
 * - Pushing DOWN compresses gently against the stitched leather bottom seam.
 */
export function computeElasticPocketDrag(
  rawDx: number,
  rawDy: number,
  vxPxPerSec = 0,
  vyPxPerSec = 0,
): ElasticDragResult {
  const clampedDx = Math.max(-140, Math.min(140, rawDx));
  const x = clampedDx * 0.65;

  let y: number;
  if (rawDy >= 0) {
    // Firm bottom-seam resistance when pushed down into stitched leather
    y = rawDy / (1 + rawDy / 16);
  } else {
    const up = -rawDy;
    const smoothUp = up <= 76 ? up : 76 + (up - 76) * 0.42;
    y = -Math.min(148, smoothUp);
  }

  const rotateZ = Math.max(-9, Math.min(9, clampedDx * 0.045));
  const pulledUpEnough = rawDy <= -52 || vyPxPerSec <= -280;
  const swipedSidewaysEnough = Math.abs(rawDx) >= 72 || Math.abs(vxPxPerSec) >= 380;
  const shouldAdvance = pulledUpEnough || swipedSidewaysEnough;
  const direction: 1 | -1 =
    swipedSidewaysEnough && (rawDx < 0 || vxPxPerSec < -380) ? 1 : pulledUpEnough ? 1 : -1;

  return {
    x: Math.round(x * 10) / 10,
    y: Math.round(y * 10) / 10,
    rotateZ: Math.round(rotateZ * 10) / 10,
    shouldAdvance,
    direction,
  };
}

export interface PocketCardPhysicsPose {
  x: number;
  y: number;
  scale: number;
  rotateX: number;
  rotateY: number;
  rotateZ: number;
  brightness: number;
  zIndex: number;
  isFront: boolean;
}

const POCKET_SLOT_REST: ReadonlyArray<{
  x: number;
  y: number;
  scale: number;
  rotateZ: number;
  brightness: number;
  zIndex: number;
}> = [
  // Slot 0: Active front-center inside Layer 2 (tilted -1.5deg, behind Layer 3 pocket z-30)
  { x: -2, y: 0, scale: 1.0, rotateZ: -1.5, brightness: 1.0, zIndex: 25 },
  // Slot 1: Fanned behind right (+2.5deg)
  { x: 24, y: -28, scale: 0.96, rotateZ: 2.5, brightness: 0.94, zIndex: 23 },
  // Slot 2: Fanned behind top-left (+5deg)
  { x: -18, y: -48, scale: 0.92, rotateZ: 5.0, brightness: 0.88, zIndex: 21 },
  // Slot 3: 4th card tucked deepest in stack
  { x: 6, y: -62, scale: 0.885, rotateZ: -2.0, brightness: 0.82, zIndex: 19 },
];

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/**
 * Computes physical card transforms inside the 4-slot stitched leather wallet:
 * Layer 2 cards occupy z-index 19..26 behind Layer 3 front pocket (z-index 30).
 * When swapping from `fromIndex` to `toIndex`, the promoted card lifts UP clear
 * above the pocket rim along a smooth bell arc before crossing z-order and
 * seating into Slot 0.
 */
export function computeDeckCardPhysics(params: {
  cardIndex: number;
  totalCards: number;
  fromIndex: number;
  toIndex: number;
  progress: number; // 0..1 spring progress from `fromIndex` to `toIndex`
  hoverOffset?: number; // 0..1 individual hover lift
  dragX?: number;
  dragY?: number;
  dragRotateZ?: number;
  tiltX?: number;
  tiltY?: number;
}): PocketCardPhysicsPose {
  const {
    cardIndex,
    totalCards,
    fromIndex,
    toIndex,
    progress,
    hoverOffset = 0,
    dragX = 0,
    dragY = 0,
    dragRotateZ = 0,
    tiltX = 0,
    tiltY = 0,
  } = params;

  const safeTotal = Math.max(1, totalCards);
  const u = Math.max(0, Math.min(1, progress));
  const fromSlot = (cardIndex - fromIndex + safeTotal) % safeTotal;
  const toSlot = (cardIndex - toIndex + safeTotal) % safeTotal;

  const poseA = POCKET_SLOT_REST[Math.min(fromSlot, POCKET_SLOT_REST.length - 1)];
  const poseB = POCKET_SLOT_REST[Math.min(toSlot, POCKET_SLOT_REST.length - 1)];

  const isPromotingToFront = cardIndex === toIndex && fromIndex !== toIndex;
  const isDemotingFromFront = cardIndex === fromIndex && fromIndex !== toIndex;

  // Bell curve lift above pocket rim so promoted card clears neighboring slots cleanly
  const arcBell = isPromotingToFront ? Math.sin(Math.PI * u) : 0;
  const extractLiftY = isPromotingToFront ? -92 * arcBell : isDemotingFromFront ? -16 * Math.sin(Math.PI * u) : 0;
  const extractRotateX = isPromotingToFront ? 6.5 * arcBell : 0;

  let zIndex: number;
  if (isPromotingToFront) {
    zIndex = u >= 0.36 ? 26 : poseA.zIndex + 1;
  } else if (isDemotingFromFront) {
    zIndex = u >= 0.36 ? Math.max(19, poseB.zIndex) : 24;
  } else {
    zIndex = Math.round(lerp(poseA.zIndex, poseB.zIndex, u));
  }

  const isSettledFront = cardIndex === toIndex;
  const interactiveDragX = isSettledFront ? dragX : dragX * 0.12;
  const interactiveDragY = isSettledFront ? dragY : dragY * 0.08;
  const interactiveRotateZ = isSettledFront ? dragRotateZ : 0;
  // Background cards slide markedly further out of pocket on hover; active card subtly lifts & tilts
  const hoverLiftY = hoverOffset * (isSettledFront ? -8 : -26);

  return {
    x: Math.round((lerp(poseA.x, poseB.x, u) + interactiveDragX) * 10) / 10 || 0,
    y: Math.round((lerp(poseA.y, poseB.y, u) + extractLiftY + hoverLiftY + interactiveDragY) * 10) / 10 || 0,
    scale: Math.round(lerp(poseA.scale, poseB.scale, u) * 1000) / 1000,
    rotateX: Math.round((extractRotateX + (isSettledFront ? tiltX : tiltX * 0.2)) * 10) / 10 || 0,
    rotateY: Math.round((isSettledFront ? tiltY : tiltY * 0.2) * 10) / 10 || 0,
    rotateZ: Math.round((lerp(poseA.rotateZ, poseB.rotateZ, u) + interactiveRotateZ) * 10) / 10 || 0,
    brightness: Math.round(lerp(poseA.brightness, poseB.brightness, u) * 1000) / 1000,
    zIndex,
    isFront: isSettledFront,
  };
}

