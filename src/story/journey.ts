export function clamp01(value: number) {
  return Math.max(0, Math.min(1, value));
}

export function smoothstep(start: number, end: number, value: number) {
  const t = clamp01((value - start) / Math.max(0.0001, end - start));
  return t * t * (3 - 2 * t);
}

/** Chapter 0 is the assembled hero; chapter 5 is the completed landing. */
export function chapterAtScroll(scrollY: number, stops: readonly number[]) {
  if (!stops.length || scrollY <= stops[0]) return 0;
  for (let index = 0; index < stops.length - 1; index += 1) {
    if (scrollY <= stops[index + 1]) {
      return (
        index + clamp01((scrollY - stops[index]) / Math.max(1, stops[index + 1] - stops[index]))
      );
    }
  }
  return stops.length - 1;
}

export function environmentVisibility(chapter: number, center: number) {
  return (
    smoothstep(center - 0.62, center - 0.18, chapter) *
    (1 - smoothstep(center + 0.2, center + 0.72, chapter))
  );
}

/** Three complete turns, driven only by scroll; upright before the final landing. */
export function coinRollAtChapter(chapter: number) {
  const progress = smoothstep(0, 4.75, chapter);
  return progress === 0 ? 0 : -Math.PI * 6 * progress;
}

export type StationCenterIndex = 1 | 2 | 3 | 4 | 5;

export type StationMetrics = {
  visibility: number;
  entryGate: number;
  chamberPulse: number;
  exitGate: number;
  passProgress: number;
};

/**
 * Computes deterministic mechanical state for a chapter station as the coin:
 * 1. Approaches & enters the top slot (chapter in [center - 0.42, center - 0.04])
 * 2. Resides inside the chamber (chapter in [center - 0.24, center + 0.24])
 * 3. Exits through the bottom chute (chapter in [center + 0.04, center + 0.42])
 */
export function stationMetrics(chapter: number, center: number): StationMetrics {
  // Stations stay in existence at full scale waiting in their section; visibility is always 1.
  const visibility = 1;
  const entryGate =
    smoothstep(center - 0.36, center - 0.2, chapter) *
    (1 - smoothstep(center - 0.14, center - 0.02, chapter));
  const chamberPulse =
    center === 5
      ? smoothstep(4.66, 5.0, chapter)
      : smoothstep(center - 0.24, center - 0.05, chapter) *
        (1 - smoothstep(center + 0.05, center + 0.24, chapter));
  const exitGate =
    center === 5
      ? 0
      : smoothstep(center + 0.02, center + 0.14, chapter) *
        (1 - smoothstep(center + 0.2, center + 0.36, chapter));
  const passProgress = clamp01((chapter - (center - 0.34)) / 0.68);

  return {
    visibility,
    entryGate,
    chamberPulse,
    exitGate,
    passProgress,
  };
}

/**
 * Canonical uniform world scale for each chapter's 3D visual element across desktop,
 * tablet, and mobile viewports. Shared by StoryEnvironment and coin physics paths.
 */
export function stationScale(
  center: StationCenterIndex,
  mobile: boolean,
  tablet: boolean,
): number {
  switch (center) {
    case 1:
      return mobile ? 0.78 : tablet ? 0.9 : 1.24;
    case 2:
      return mobile ? 0.74 : tablet ? 0.88 : 1.22;
    case 3:
      return mobile ? 0.76 : tablet ? 0.9 : 1.24;
    case 4:
      return mobile ? 0.76 : tablet ? 1.08 : 1.54;
    case 5:
      return mobile ? 0.74 : tablet ? 0.9 : 1.08;
  }
}

/**
 * Strict 9:16 geometry specifications for Chapter 4's 3D smartphone (matching the 720x1280 video).
 * ExtrudeGeometry expands X/Y outer bounds by 2 * bevel, so inner widths/heights subtract 2 * bevel
 * so the final rendered silhouette and screen both maintain exact 9:16 (0.5625) aspect ratio.
 */
export const CHAPTER4_PHONE_9_16_SPECS = {
  screen: { width: 1.4175, height: 2.52, radius: 0.055, offsetY: -0.016 },
  bezel: { innerWidth: 1.493, innerHeight: 2.662, radius: 0.135, depth: 0.014, bevel: 0.005 },
  frame: { innerWidth: 1.512, innerHeight: 2.702, radius: 0.145, depth: 0.06, bevel: 0.009 },
  sideRailX: 0.771,
} as const;

/**
 * Returns the world-space center [x, y, z] of each chapter's 3D station
 * when its chapter is centered in the viewport (chapter === center).
 */
export function stationAnchor(
  center: StationCenterIndex,
  mobile: boolean,
  tablet: boolean,
): [number, number, number] {
  if (mobile) {
    switch (center) {
      case 1:
        return [0.06, 1.92, 1.0];
      case 2:
        return [-0.08, 2.4, 1.15];
      case 3:
        return [0.08, 2.4, 0.95];
      case 4:
        return [-0.06, 1.88, 0.9];
      case 5:
        return [0, 2.38, 0.75];
    }
  }
  const xScale = tablet ? 0.55 : 1;
  switch (center) {
    case 1:
      return [2.88 * xScale, 0.05, 1.45];
    case 2:
      return [-3.15 * xScale, -0.05, 1.65];
    case 3:
      return [3.2 * xScale, 0.14, 1.35];
    case 4:
      return [-3.15 * xScale, 0.04, 1.4];
    case 5:
      return [0, 2.02, 0.9];
  }
}

/**
 * Computes the live world-space Y position of a station so that the station
 * stays stationary on the page inside its section (scrolling naturally with the page)
 * and waiting for the coin to arrive from the top and leave out the bottom.
 */
export function stationScrollWorldY(
  center: StationCenterIndex,
  chapter: number,
  mobile: boolean,
  tablet: boolean,
  scrollY?: number,
  stops?: readonly number[],
  viewportHeight?: number,
): number {
  const [, ay, az] = stationAnchor(center, mobile, tablet);
  const cameraZ = 12.5;
  const fovRad = (38 * Math.PI) / 180;
  const viewportWorldHeight = 2 * (cameraZ - az) * Math.tan(fovRad / 2);

  if (
    typeof scrollY === "number" &&
    stops &&
    stops.length > center &&
    typeof viewportHeight === "number" &&
    viewportHeight > 0
  ) {
    const stopY = stops[center];
    return ay + ((scrollY - stopY) / viewportHeight) * viewportWorldHeight;
  }

  const chapterSpanFactor = mobile ? 0.92 : 0.98;
  return ay + (chapter - center) * viewportWorldHeight * chapterSpanFactor;
}

/**
 * Keeps the Hero Rupee Coin a consistent, rigid physical metal object across all stations
 * (Chapters 1–5) instead of shrinking/growing wildly inside each chamber.
 * Station slots, rings, chutes, and doorways are sized to fit this rigid coin cleanly.
 */
export function coinChamberScale(_chapter: number, baseScale: number): number {
  return baseScale;
}

/**
 * Returns the rigid coin scale for Chapters 1..5 in world units so every station's
 * slot width, ring aperture, and doorway clearance matches one physical coin diameter.
 */
export function rigidJourneyCoinScale(mobile: boolean, tablet: boolean): number {
  return mobile ? 0.4 : tablet ? 0.48 : 0.54;
}

/**
 * Computes physically believable local [dx, dy, dz] offsets for the Hero Rupee Coin
 * as it enters, rests inside, and EXITS each 3D station without clipping through solid bases:
 * - Ch1 (Shopping Cart Pool Gate): drops into the open-front MONTHLY POOL gate beside the cart
 *   between twin architectural piers, powers the cart rail gauge, then rolls forward out the open chute.
 * - Ch2 (Balance Scale): enters behind top beam/dial into the open brass aperture ring,
 *   then rolls forward down the open central brass chute between the twin stone piers.
 * - Ch3 (Bank Safe): drops straight down through the wide top brass deposit slot into the
 *   lit open vault chamber, then exits forward out through the OPEN front vault doorway.
 * - Ch4 (Standalone 3D iPhone): descends into view above the top bezel, glides cleanly behind
 *   the solid iPhone chassis (-Z) without blocking the video, and emerges out beneath the phone.
 */

export function computeStationCoinOffset(
  center: 1 | 2 | 3 | 4,
  chapter: number,
  mobile: boolean,
  tablet: boolean,
): [number, number, number] {
  const entryStart = center - 0.36;
  const centerIn = center - 0.08;
  const centerOut = center + 0.08;
  const exitEnd = center + 0.36;
  const scale = stationScale(center, mobile, tablet);
  const s = scale / 0.92;
  const chuteOffset = 1.62 * s;

  if (center === 1) {
    // Standalone 3D Shopping Cart centered at [0, 0, 0].
    // Coin drops straight down into the open upper cart basket, rests inside as items trigger,
    // then glides smoothly forward & downward out in front of the chassis toward Chapter 2.
    const cartDockY = 0.24 * s;
    const chuteLipZ = 0.96 * s;

    if (chapter < centerIn) {
      const enterT = smoothstep(entryStart, centerIn, chapter);
      return [0, THREE_LERP(chuteOffset, cartDockY, enterT), 0.04 * s];
    }
    if (chapter > centerOut) {
      const exitT = smoothstep(centerOut, exitEnd, chapter);
      const slideForward = smoothstep(0.0, 0.56, exitT);
      const dropClear = smoothstep(0.24, 1.0, exitT);
      return [
        0,
        THREE_LERP(cartDockY, -chuteOffset, dropClear),
        THREE_LERP(0.04 * s, chuteLipZ, slideForward),
      ];
    }
    return [0, cartDockY, 0.04 * s];
  }

  if (center === 2) {
    // Ring plane sits behind beam/dial at local z = +0.20 (world z = sc[2] + 0.20*scale)
    const ringZ = 0.08 * s;
    const chuteLipZ = 0.92 * s;
    if (chapter < centerIn) {
      const enterT = smoothstep(entryStart, centerIn, chapter);
      return [0, THREE_LERP(chuteOffset, 0.04 * s, enterT), ringZ];
    }
    if (chapter > centerOut) {
      const exitT = smoothstep(centerOut, exitEnd, chapter);
      const slideForward = smoothstep(0.0, 0.58, exitT);
      const dropClear = smoothstep(0.18, 1.0, exitT);
      return [0, THREE_LERP(0.04 * s, -chuteOffset, dropClear), THREE_LERP(ringZ, chuteLipZ, slideForward)];
    }
    return [0, 0.04 * s, ringZ];
  }

  if (center === 3) {
    // Top deposit slot is centered at local z = 0; open front doorway clears plinth at z = +1.05
    const doorClearZ = 1.02 * s;
    if (chapter < centerIn) {
      const enterT = smoothstep(entryStart, centerIn, chapter);
      return [0, THREE_LERP(chuteOffset, 0.04 * s, enterT), 0];
    }
    if (chapter > centerOut) {
      const exitT = smoothstep(centerOut, exitEnd, chapter);
      const slideOutDoor = smoothstep(0.0, 0.56, exitT);
      const dropOutside = smoothstep(0.26, 1.0, exitT);
      return [0, THREE_LERP(0.04 * s, -chuteOffset, dropOutside), THREE_LERP(0, doorClearZ, slideOutDoor)];
    }
    return [0, 0.04 * s, 0];
  }

  // Chapter 4 (Standalone 3D iPhone): Hero Coin passes cleanly BEHIND the solid phone chassis (-Z)
  // so it visibly descends into the space behind the top edge, glides behind the iPhone without
  // clipping glass or blocking the looping video, and emerges out beneath the phone toward Chapter 5.
  const behindPhoneZ = -0.38 * scale;
  const entryTopY = 1.84 * scale;
  const exitBottomY = -1.84 * scale;

  if (chapter < centerIn) {
    const enterT = smoothstep(entryStart, centerIn, chapter);
    return [0, THREE_LERP(entryTopY, 0.04 * s, enterT), behindPhoneZ];
  }
  if (chapter > centerOut) {
    const exitT = smoothstep(centerOut, exitEnd, chapter);
    return [0, THREE_LERP(0.04 * s, exitBottomY, exitT), behindPhoneZ];
  }
  return [0, 0.04 * s, behindPhoneZ];
}

function THREE_LERP(a: number, b: number, t: number): number {
  return a + (b - a) * clamp01(t);
}

export function computeBalanceTiltFromCost(
  choiceCost: number,
  selectedPath: "A" | "B",
): number {
  const clampedCost = Math.max(1000, Math.min(15000, choiceCost));
  const weightNorm = (clampedCost - 1000) / 14000;
  const magnitude = 0.08 + weightNorm * 0.28;
  return selectedPath === "A" ? magnitude : -magnitude;
}

/**
 * Computes staggered mechanical tumbler unlock offsets for the 3 Vault Bank rings
 * as the coin enters, passes through, and exits Station 3.
 */
export function computeVaultRingOffsets(passProgress: number): [number, number, number] {
  const unlock = (start: number) => {
    const windowP = clamp01((passProgress - start) / 0.34);
    return Math.sin(windowP * Math.PI);
  };
  return [unlock(0.08), unlock(0.24), unlock(0.4)];
}

/**
 * Computes the Terracotta Gullak weighted settlement impulse as the coin
 * drops into Station 5's top basalt intake slot.
 */
export function computeTerracottaImpact(chapter: number): {
  weightRockRad: number;
  bounceY: number;
  rimBoost: number;
} {
  const dropPhase = smoothstep(4.7, 5.0, chapter);
  if (dropPhase <= 0) {
    return { weightRockRad: 0, bounceY: 0, rimBoost: 0 };
  }
  const impulse = Math.sin(dropPhase * Math.PI);
  const settleOsc = Math.sin(dropPhase * Math.PI * 2.5) * (1 - dropPhase) * 0.025;
  return {
    weightRockRad: impulse * 0.036 + settleOsc,
    bounceY: -impulse * 0.095,
    rimBoost: impulse,
  };
}

function mixChannel(a: number, b: number, t: number): number {
  return Math.round(a + (b - a) * clamp01(t));
}

function rgbToHex(r: number, g: number, b: number): string {
  const toHex = (v: number) => Math.max(0, Math.min(255, v)).toString(16).padStart(2, "0");
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

/**
 * Cross-fades the 3D scene sweep & obsidian rim lights seamlessly with the
 * rising curved paper/obsidian/paper folio sheets.
 */
export function computeLightAtmosphere(chapter: number): {
  sweepHex: string;
  obsidianRimIntensity: number;
  terracottaGlowIntensity: number;
} {
  const darkEnter = smoothstep(3.25, 3.85, chapter);
  const darkExit = 1 - smoothstep(4.25, 4.78, chapter);
  const darkBlend = darkEnter * darkExit;
  const finaleBlend = smoothstep(4.45, 4.95, chapter);

  // Warm daylight stone (#f8f6f2 = 248, 246, 242) -> Cool moonlit mint-silver (#bfece2 = 191, 236, 226)
  // -> Warm terracotta daylight (#ffeedc = 255, 238, 220)
  const rWarm = mixChannel(248, 255, finaleBlend);
  const gWarm = mixChannel(246, 238, finaleBlend);
  const bWarm = mixChannel(242, 220, finaleBlend);

  const sweepHex = rgbToHex(
    mixChannel(rWarm, 191, darkBlend),
    mixChannel(gWarm, 236, darkBlend),
    mixChannel(bWarm, 226, darkBlend),
  );

  return {
    sweepHex,
    obsidianRimIntensity: Math.round(darkBlend * 180) / 10,
    terracottaGlowIntensity: Math.round(finaleBlend * 120) / 10,
  };
}

/**
 * Shared reactive state between StudentStoryWorld UI controls and StoryEnvironment 3D stations.
 */
export type StoryChoicePreset = "headphones" | "goa-split" | "concert" | "custom";

export type StoryInteractiveState = {
  activeDraws: [boolean, boolean, boolean, boolean];
  utilizationPct: number;
  selectedPath: "A" | "B";
  choiceCost: number;
  choicePreset: StoryChoicePreset;
  coinBias: number;
  choiceTone: "squeeze" | "tight" | "calm";
  priorityIndex: number;
  monthDay: number;
  poolChargeRatio: number;
  categoryShares: [number, number, number, number];
  latestCategoryIndex: number;
};

const storyState: StoryInteractiveState = {
  activeDraws: [true, true, false, true],
  utilizationPct: 0,
  selectedPath: "A",
  choiceCost: 8500,
  choicePreset: "headphones",
  coinBias: -0.92,
  choiceTone: "squeeze",
  priorityIndex: 0,
  monthDay: 1,
  poolChargeRatio: 1,
  categoryShares: [0, 0, 0, 0],
  latestCategoryIndex: -1,
};

const listeners = new Set<() => void>();

export function getStoryInteractiveState(): StoryInteractiveState {
  return storyState;
}

export function updateStoryInteractiveState(partial: Partial<StoryInteractiveState>) {
  Object.assign(storyState, partial);
  listeners.forEach((listener) => listener());
}

export function subscribeStoryInteractiveState(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
