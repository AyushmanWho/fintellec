import assert from "node:assert/strict";
import test from "node:test";
import {
  CHAPTER4_PHONE_9_16_SPECS,
  chapterAtScroll,
  clamp01,
  coinChamberScale,
  coinRollAtChapter,
  computeBalanceTiltFromCost,
  computeLightAtmosphere,
  computeStationCoinOffset,
  computeTerracottaImpact,
  computeVaultRingOffsets,
  environmentVisibility,
  rigidJourneyCoinScale,
  smoothstep,
  stationAnchor,
  stationMetrics,
  stationScale,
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
  // Rigid physical coin maintains identical diameter across Chapters 1..5
  const rigid = rigidJourneyCoinScale(false, false);
  for (const ch of [1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5]) {
    assert.equal(coinChamberScale(ch, rigid), rigid);
  }
  // Chapter 1 exits forward down the brass/mint return chute clearing the twin piers
  const [, , ch1DockZ] = computeStationCoinOffset(1, 1.0, false, false);
  const [, , ch1ExitZ] = computeStationCoinOffset(1, 1.34, false, false);
  assert.ok(ch1ExitZ > ch1DockZ + 0.55, `Ch1 exit z should clear piers forward, got ${ch1ExitZ}`);
  // Chapter 2 exits forward down the brass chute ramp clearing the plinth base
  const [, , ch2ExitZ] = computeStationCoinOffset(2, 2.34, false, false);
  assert.ok(ch2ExitZ > 0.72, `Ch2 exit z should clear plinth rim, got ${ch2ExitZ}`);
  // Chapter 3 exits forward out through the open vault doorway clearing the threshold lip
  const [, , ch3ExitZ] = computeStationCoinOffset(3, 3.34, false, false);
  assert.ok(ch3ExitZ > 0.85, `Ch3 exit z should clear vault doorway, got ${ch3ExitZ}`);
  // Chapter 4 passes cleanly behind the centered 3D iPhone without touching glass or blocking the video
  const [ch4DockX, , ch4DockZ] = computeStationCoinOffset(4, 4.0, false, false);
  const [, ch4ExitY, ch4ExitZ] = computeStationCoinOffset(4, 4.34, false, false);
  assert.equal(ch4DockX, 0);
  assert.ok(ch4DockZ < -0.25, `Ch4 coin should pass cleanly behind iPhone, got z=${ch4DockZ}`);
  assert.ok(ch4ExitZ < -0.25 && ch4ExitY < -1.4, `Ch4 coin should emerge cleanly below phone, got y=${ch4ExitY}`);
  assert.equal(stationAnchor(5, false, false)[0], 0);
  for (const ch of [1, 2, 3, 4, 5] as const) {
    assert.ok(stationScale(ch, false, false) >= 1.05, `Station ${ch} desktop scale should be substantial`);
  }
  assert.ok(stationScale(4, false, false) >= 1.4, "Ch4 iPhone should render prominently on desktop");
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

test("station mechanical reactions and sheet-synced lighting behave predictably", () => {
  const lightTilt = computeBalanceTiltFromCost(1500, "B");
  const heavyTilt = computeBalanceTiltFromCost(14000, "B");
  assert.ok(Math.abs(heavyTilt) > Math.abs(lightTilt));
  assert.equal(computeBalanceTiltFromCost(8500, "A"), -computeBalanceTiltFromCost(8500, "B"));

  const [outerEarly, , innerEarly] = computeVaultRingOffsets(0.24);
  const [, , innerMid] = computeVaultRingOffsets(0.56);
  assert.ok(outerEarly > innerEarly, "outer ring begins unlocking before inner ring");
  assert.ok(innerMid > innerEarly, "inner ring unlocks sequentially after outer ring");

  const gullakBefore = computeTerracottaImpact(4.2);
  const gullakMid = computeTerracottaImpact(4.85);
  assert.equal(gullakBefore.bounceY, 0);
  assert.ok(gullakMid.bounceY < 0 && gullakMid.rimBoost > 0);

  const heroAtmo = computeLightAtmosphere(0);
  const obsidianAtmo = computeLightAtmosphere(4.0);
  const finaleAtmo = computeLightAtmosphere(5.0);
  assert.equal(heroAtmo.obsidianRimIntensity, 0);
  assert.ok(obsidianAtmo.obsidianRimIntensity > 10, "obsidian chapter activates cool mint rim");
  assert.equal(obsidianAtmo.sweepHex, "#bfece2");
  assert.ok(finaleAtmo.terracottaGlowIntensity > 10);
});

test("Chapter 4 3D smartphone screen, bezel, and outer chassis strictly maintain 9:16 proportions", () => {
  const { screen, bezel, frame, sideRailX } = CHAPTER4_PHONE_9_16_SPECS;
  const targetRatio = 9 / 16;

  const screenRatio = screen.width / screen.height;
  const bezelOuterW = bezel.innerWidth + bezel.bevel * 2;
  const bezelOuterH = bezel.innerHeight + bezel.bevel * 2;
  const frameOuterW = frame.innerWidth + frame.bevel * 2;
  const frameOuterH = frame.innerHeight + frame.bevel * 2;

  assert.ok(Math.abs(screenRatio - targetRatio) < 1e-6, `Screen ratio ${screenRatio} must equal 9:16`);
  assert.ok(
    Math.abs(bezelOuterW / bezelOuterH - targetRatio) < 1e-6,
    `Bezel outer ratio ${bezelOuterW / bezelOuterH} must equal 9:16`,
  );
  assert.ok(
    Math.abs(frameOuterW / frameOuterH - targetRatio) < 1e-6,
    `Frame outer ratio ${frameOuterW / frameOuterH} must equal 9:16`,
  );
  assert.ok(frameOuterW > bezelOuterW && bezelOuterW > screen.width);
  assert.ok(frameOuterH > bezelOuterH && bezelOuterH > screen.height);
  assert.ok(sideRailX > frameOuterW / 2 && sideRailX < frameOuterW / 2 + 0.02);

  const screenTop = screen.offsetY + screen.height / 2;
  const screenBottom = screen.offsetY - screen.height / 2;
  assert.ok(bezelOuterH / 2 - screenTop >= 0.08, "Top bezel band clears 9:16 video cleanly");
  assert.ok(screenBottom - -bezelOuterH / 2 >= 0.05, "Bottom bezel band clears 9:16 video cleanly");
});

