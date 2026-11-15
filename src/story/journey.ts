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
