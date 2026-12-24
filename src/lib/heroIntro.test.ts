import test from "node:test";
import assert from "node:assert/strict";
import {
  HERO_HEADLINE,
  HERO_INTRO_TIMELINE,
  computeArchHandoffOffsets,
  computeCoinArchIntroPose,
  computeCoinIdleFloat,
  getTypewriterEndMs,
  getTypewriterFrame,
  shouldSkipHeroIntro,
} from "./heroIntro";

test("getTypewriterFrame progresses smoothly from blank through line 1 and italic line 2", () => {
  const beforeStart = getTypewriterFrame(150, false);
  assert.equal(beforeStart.line1, "");
  assert.equal(beforeStart.showCursor, true);
  assert.equal(beforeStart.done, false);

  const midLine1 = getTypewriterFrame(
    HERO_INTRO_TIMELINE.typeStartMs + 5 * HERO_INTRO_TIMELINE.charStepMs,
    false,
  );
  assert.equal(midLine1.line1, HERO_HEADLINE.line1.slice(0, 6));
  assert.equal(midLine1.hasStartedLine2, false);
  assert.equal(midLine1.isTyping, true);

  const endMs = getTypewriterEndMs();
  const midEmphasis = getTypewriterFrame(endMs - 140, false);
  assert.equal(midEmphasis.line1, HERO_HEADLINE.line1);
  assert.equal(midEmphasis.line2Prefix, HERO_HEADLINE.line2Prefix);
  assert.ok(
    midEmphasis.line2Emphasis.length > 0 &&
      midEmphasis.line2Emphasis.length < HERO_HEADLINE.line2Emphasis.length,
  );

  const justDone = getTypewriterFrame(endMs + 40, false);
  assert.equal(justDone.done, true);
  assert.equal(justDone.line1, HERO_HEADLINE.line1);
  assert.equal(justDone.line2Prefix, HERO_HEADLINE.line2Prefix);
  assert.equal(justDone.line2Emphasis, HERO_HEADLINE.line2Emphasis);
  assert.equal(justDone.showCursor, true);
  assert.equal(justDone.cursorBlink, true);

  const settled = getTypewriterFrame(
    endMs + HERO_INTRO_TIMELINE.cursorHoldAfterTypeMs + 50,
    false,
  );
  assert.equal(settled.done, true);
  assert.equal(settled.showCursor, false);

  const skipped = getTypewriterFrame(0, true);
  assert.equal(skipped.done, true);
  assert.equal(skipped.line2Emphasis, HERO_HEADLINE.line2Emphasis);
  assert.equal(skipped.showCursor, false);
});

test("computeCoinArchIntroPose glides smoothly from off-stage sides into exact arch slots with zero launch snap", () => {
  const leftTargetPos = [-6.5, -1.45, -1.4] as const;
  const rightTargetPos = [6.3, -1.38, -1.3] as const;
  const centerTargetPos = [0, 1.07, 1.25] as const;
  const rot = [1.4, 0.1, 0.2] as const;

  const leftStart = computeCoinArchIntroPose(0, 5, leftTargetPos, rot, 1.05, 0, false);
  const rightStart = computeCoinArchIntroPose(10, 5, rightTargetPos, rot, 1.0, 0, false);
  const centerStart = computeCoinArchIntroPose(5, 5, centerTargetPos, rot, 1.2, 0, false);

  assert.ok(leftStart.position[0] < -16, "left coin should start off-stage to the left");
  assert.ok(rightStart.position[0] > 16, "right coin should start off-stage to the right");
  assert.equal(centerStart.position[0], 0, "center coin should enter along the center axis");
  assert.equal(centerStart.scale, 0, "center coin should stay hidden until its crown cue");
  assert.ok(centerStart.position[1] > centerTargetPos[1], "center coin should glide into the crown");

  // Verify inner coin (4) leads outer coin (0) cleanly so the ribbon never bunches
  const innerMid = computeCoinArchIntroPose(4, 5, [-1.55, 0.78, 0.85], rot, 1.18, 0.55, false);
  const outerMid = computeCoinArchIntroPose(0, 5, leftTargetPos, rot, 1.05, 0.55, false);
  assert.ok(
    innerMid.position[0] > outerMid.position[0],
    "inner coin should lead outer coin cleanly along the left ribbon without overtaking",
  );

  // Verify monotonic progress and gentle acceleration near launch (no sudden first-frame jump)
  let prevProgress = -1;
  for (let step = 0; step <= 40; step += 1) {
    const t = step * 0.05;
    const pose = computeCoinArchIntroPose(4, 5, [-1.55, 0.78, 0.85], rot, 1.18, t, false);
    assert.ok(pose.progress >= prevProgress, "glide progress must be monotonically non-decreasing");
    prevProgress = pose.progress;
  }
  const earlyPose = computeCoinArchIntroPose(4, 5, [-1.55, 0.78, 0.85], rot, 1.18, 0.08, false);
  assert.ok(earlyPose.progress < 0.05, "launch should accelerate gently without snapping");

  const leftSettled = computeCoinArchIntroPose(0, 5, leftTargetPos, rot, 1.05, 2.0, false);
  const rightSettled = computeCoinArchIntroPose(10, 5, rightTargetPos, rot, 1.0, 2.0, false);
  const centerSettled = computeCoinArchIntroPose(5, 5, centerTargetPos, rot, 1.2, 2.0, false);

  assert.deepEqual(leftSettled.position, [-6.5, -1.75, -1.4]);
  assert.deepEqual(rightSettled.position, [6.3, -1.68, -1.3]);
  assert.deepEqual(centerSettled.position, [0, 0.77, 1.25]);
  assert.equal(centerSettled.scale, 1.2);
});

test("computeCoinIdleFloat ramps smoothly from 0 at settle boundary with zero micro-pop", () => {
  assert.equal(computeCoinIdleFloat(1.38, 1.38, 0), 0);
  assert.equal(computeCoinIdleFloat(1.2, 1.38, 0), 0);
  const rightAfter = Math.abs(computeCoinIdleFloat(1.4, 1.38, 0));
  assert.ok(rightAfter < 0.001, "idle float must ramp in smoothly without jumping on settle");
  const steadyState = Math.abs(computeCoinIdleFloat(2.9, 1.38, 2));
  assert.ok(steadyState <= 0.026, "idle float stays subtle and bounded");
});

test("shouldSkipHeroIntro respects reducedMotion and autostart query param", () => {
  assert.equal(shouldSkipHeroIntro(true, ""), true);
  assert.equal(shouldSkipHeroIntro(false, "?autostart=1"), true);
  assert.equal(shouldSkipHeroIntro(false, "?foo=bar"), false);
  assert.equal(shouldSkipHeroIntro(false, ""), false);
});

test("computeArchHandoffOffsets stays identity at rest and fans wings outward symmetrically on scroll", () => {
  const rest = computeArchHandoffOffsets(2, 5, 0);
  assert.deepEqual(rest, {
    offsetX: 0,
    offsetY: 0,
    offsetZ: 0,
    rotYOffset: 0,
    rotZOffset: 0,
    scaleMultiplier: 1,
  });

  const leftWing = computeArchHandoffOffsets(2, 5, 0.35);
  const rightWing = computeArchHandoffOffsets(8, 5, 0.35);
  assert.equal(leftWing.offsetX, -rightWing.offsetX);
  assert.equal(leftWing.rotYOffset, -rightWing.rotYOffset);
  assert.ok(leftWing.offsetZ < 0 && leftWing.scaleMultiplier < 1);

  const centerMid = computeArchHandoffOffsets(5, 5, 0.29);
  assert.ok(centerMid.offsetZ > 0.5, "center coin surges toward viewer mid-handoff");
  assert.ok(centerMid.scaleMultiplier >= 1);
});

