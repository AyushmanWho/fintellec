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
        return [0.15, 2.45, 1.0];
      case 2:
        return [-0.15, 2.45, 1.15];
      case 3:
        return [0.15, 2.45, 0.95];
      case 4:
        return [-0.15, 2.45, 0.9];
      case 5:
        return [0, 2.55, 0.7];
    }
  }
  const xScale = tablet ? 0.55 : 1;
  switch (center) {
    case 1:
      return [3.55 * xScale, 0.35, 1.5];
    case 2:
      return [-3.45 * xScale, -0.1, 1.9];
    case 3:
      return [3.5 * xScale, 0.35, 1.2];
    case 4:
      return [-3.3 * xScale, 0.05, 1.3];
    case 5:
      return [0, 2.12, 0.8];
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
 * Returns the coin's scale multiplier so it fits cleanly inside each station's
 * top slot, interior chamber, and bottom chute without clipping the housing walls.
 */
export function coinChamberScale(chapter: number, baseScale: number): number {
  let dip = 0;
  for (const center of [1, 2, 3, 4] as const) {
    const inside =
      smoothstep(center - 0.36, center - 0.14, chapter) *
      (1 - smoothstep(center + 0.14, center + 0.36, chapter));
    dip = Math.max(dip, inside);
  }
  const piggyBankInsert = smoothstep(4.56, 4.9, chapter);
  return baseScale * (1 - Math.max(dip * 0.24, piggyBankInsert * 0.42));
}

/**
 * Shared reactive state between StudentStoryWorld UI controls and StoryEnvironment 3D stations.
 */
export type StoryInteractiveState = {
  activeDraws: [boolean, boolean, boolean, boolean];
  utilizationPct: number;
  selectedPath: "A" | "B";
  priorityIndex: number;
};

const storyState: StoryInteractiveState = {
  activeDraws: [true, true, false, true],
  utilizationPct: 77,
  selectedPath: "B",
  priorityIndex: 0,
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
