import assert from "node:assert/strict";
import test from "node:test";
import {
  chapterAtScroll,
  clamp01,
  coinChamberScale,
  coinRollAtChapter,
  environmentVisibility,
  smoothstep,
  stationAnchor,
  stationMetrics,
  stationScrollWorldY,
} from "./journey.ts";
import {
  BUSINESS_PRESETS,
  formatRupees,
  purchaseImpact,
  STUDENT_PRESETS,
} from "../world/WorldState.tsx";

test("progress clamps at the hero and final landing", () => {
  const stops = [120, 1000, 2100, 3200, 4300, 5400];
  assert.equal(chapterAtScroll(-30, stops), 0);
  assert.equal(chapterAtScroll(120, stops), 0);
  assert.equal(chapterAtScroll(5400, stops), 5);
  assert.equal(chapterAtScroll(20000, stops), 5);
});

test("each actual chapter boundary produces its exact scene pose", () => {
  const stops = [96, 800, 1850, 3200, 4410, 5570];
  stops.forEach((stop, index) => assert.equal(chapterAtScroll(stop, stops), index));
});

test("reverse scrolling produces exactly the same progress, with no elapsed-time input", () => {
  const stops = [100, 900, 2000, 3100, 4200, 5300];
  const samples = Array.from({ length: 101 }, (_, index) => index * 55);
  const forward = samples.map((scroll) => chapterAtScroll(scroll, stops));
  const reversed = [...samples]
    .reverse()
    .map((scroll) => chapterAtScroll(scroll, stops))
    .reverse();
  assert.deepEqual(forward, reversed);
});

test("chapter environments are completed static states at their centers and absent elsewhere", () => {
  for (const center of [1, 2, 3, 4]) {
    assert.equal(environmentVisibility(center, center), 1);
    assert.equal(environmentVisibility(0, center), 0);
    assert.equal(environmentVisibility(5, center), 0);
  }
});

test("stations stay in existence waiting at their page scroll coordinates while gates sequence around each chapter", () => {
  for (const center of [1, 2, 3, 4] as const) {
    const atEntry = stationMetrics(center - 0.17, center);
    const atCenter = stationMetrics(center, center);
    const atExit = stationMetrics(center + 0.17, center);

    assert.equal(atEntry.visibility, 1);
    assert.equal(atCenter.visibility, 1);
    assert.equal(atExit.visibility, 1);
    assert.ok(atEntry.entryGate > 0.7, `entryGate should open before chapter ${center}`);
    assert.equal(atCenter.chamberPulse, 1);
    assert.equal(atCenter.entryGate, 0);
    assert.equal(atCenter.exitGate, 0);
    assert.ok(atExit.exitGate > 0.7, `exitGate should open after chapter ${center}`);

    const anchorY = stationAnchor(center, false, false)[1];
    assert.equal(stationScrollWorldY(center, center, false, false), anchorY);
    assert.ok(stationScrollWorldY(center, center - 0.5, false, false) < anchorY);
    assert.ok(stationScrollWorldY(center, center + 0.5, false, false) > anchorY);
  }
  assert.ok(coinChamberScale(1, 1) < coinChamberScale(0.2, 1));
  assert.equal(stationAnchor(5, false, false)[0], 0);
});

test("easing and degenerate measurements remain bounded", () => {
  assert.equal(smoothstep(0, 1, 0), 0);
  assert.equal(smoothstep(0, 1, 1), 1);
  assert.equal(smoothstep(0, 1, 0.5), 0.5);
  assert.equal(clamp01(2), 1);
  assert.equal(clamp01(-1), 0);
  assert.equal(chapterAtScroll(1000, []), 0);
  assert.ok(Number.isFinite(chapterAtScroll(10, [0, 0, 100])));
});

test("coin rolls through three complete turns and lands upright", () => {
  assert.equal(coinRollAtChapter(0), 0);
  assert.equal(coinRollAtChapter(5), -Math.PI * 6);
  assert.equal(coinRollAtChapter(4.75), coinRollAtChapter(5));
  assert.ok(Math.abs(Math.sin(coinRollAtChapter(5))) < 1e-12);
  assert.ok(Math.abs(coinRollAtChapter(2) - coinRollAtChapter(1)) > Math.PI);
});

test("coin roll reverses exactly and is unchanged at the same scroll position", () => {
  const forward = [0, 0.4, 1.5, 2.8, 4.4, 5].map(coinRollAtChapter);
  const reverse = [5, 4.4, 2.8, 1.5, 0.4, 0].map(coinRollAtChapter).reverse();
  assert.deepEqual(forward, reverse);
  assert.equal(coinRollAtChapter(-1), 0);
  assert.equal(coinRollAtChapter(6), coinRollAtChapter(5));
});

test("financial presets and purchase impact calculations remain deterministic", () => {
  assert.equal(STUDENT_PRESETS.length, 4);
  assert.equal(BUSINESS_PRESETS.length, 3);
  assert.equal(purchaseImpact(0, 60000, "upfront", 6, 0), 60000);
  assert.equal(purchaseImpact(0, 60000, "emi", 6, 0), 10000);
  assert.equal(purchaseImpact(5, 60000, "emi", 6, 0), 60000);
  assert.equal(purchaseImpact(1, 60000, "upfront", 6, 2), 0);
  assert.ok(formatRupees(68000).includes("68,000"));
});
