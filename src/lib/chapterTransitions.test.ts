import test from "node:test";
import assert from "node:assert/strict";
import {
  STORY_CHAPTER_TRANSITIONS,
  computeOutgoingRecessionFrame,
  computeSheetTransitionFrame,
} from "./chapterTransitions";

test("STORY_CHAPTER_TRANSITIONS covers all 5 homepage chapters in order", () => {
  assert.equal(STORY_CHAPTER_TRANSITIONS.length, 5);
  assert.deepEqual(
    STORY_CHAPTER_TRANSITIONS.map((c) => c.id),
    ["student-life", "the-choice", "your-plans", "why-fintellec", "your-direction"],
  );
  assert.equal(STORY_CHAPTER_TRANSITIONS[3].theme, "dark");
  assert.equal(STORY_CHAPTER_TRANSITIONS[4].nextId, null);
});

test("computeSheetTransitionFrame smoothly unfolds from inset curved sheet to full-bleed", () => {
  const start = computeSheetTransitionFrame(0);
  const mid = computeSheetTransitionFrame(0.5);
  const end = computeSheetTransitionFrame(1);

  assert.equal(start.scaleX, 0.88);
  assert.equal(start.radiusPx, 56);
  assert.equal(start.crestScaleX, 0);
  assert.equal(start.shadowOpacity, 1);

  assert.ok(mid.scaleX > start.scaleX && mid.scaleX < end.scaleX);
  assert.ok(mid.radiusPx < start.radiusPx && mid.radiusPx > 0);
  assert.ok(mid.crestScaleX > 0.8);

  assert.equal(end.scaleX, 1);
  assert.equal(end.radiusPx, 0);
  assert.equal(end.crestScaleX, 1);
  assert.equal(end.shadowOpacity, 0);
});

test("computeOutgoingRecessionFrame smoothly recedes outgoing chapter into depth", () => {
  const start = computeOutgoingRecessionFrame(0);
  const mid = computeOutgoingRecessionFrame(0.5);
  const end = computeOutgoingRecessionFrame(1);

  assert.deepEqual(start, { scale: 1, translateY: 0, opacity: 1 });
  assert.ok(mid.scale < 1 && mid.scale > end.scale);
  assert.ok(mid.translateY < 0 && mid.translateY > end.translateY);
  assert.ok(end.scale < 0.96 && end.opacity < 0.35);
});
