import assert from "node:assert/strict";
import test from "node:test";
import {
  CHOICE_AUTO_BEATS,
  computeChoicePoolShare,
  getChoiceBeatAtIndex,
} from "./choiceAutoLoop.ts";

test("CHOICE_AUTO_BEATS covers squeeze, paced calm, tight trip, and safe concert automatically", () => {
  assert.equal(CHOICE_AUTO_BEATS.length, 4);

  const first = CHOICE_AUTO_BEATS[0];
  const second = CHOICE_AUTO_BEATS[1];

  assert.equal(first.id, "headphones-now");
  assert.equal(first.tone, "squeeze");
  assert.equal(first.selectedPath, "A");
  assert.ok(first.coinBias < 0, "impulse beat pulls Hero Coin toward THIS BUY");
  assert.equal(first.dailyAfterChoice, 7);

  assert.equal(second.id, "headphones-split");
  assert.equal(second.tone, "calm");
  assert.equal(second.selectedPath, "B");
  assert.ok(second.coinBias > 0, "paced beat shifts Hero Coin toward GOALS");
  assert.equal(second.outflowThisMonth, 2833);
  assert.equal(second.remainingAfterChoice, 5767);
  assert.equal(second.dailyAfterChoice, 412);
});

test("getChoiceBeatAtIndex wraps cleanly for negative and large indices", () => {
  assert.equal(getChoiceBeatAtIndex(0).id, CHOICE_AUTO_BEATS[0].id);
  assert.equal(getChoiceBeatAtIndex(4).id, CHOICE_AUTO_BEATS[0].id);
  assert.equal(getChoiceBeatAtIndex(-1).id, CHOICE_AUTO_BEATS[3].id);
});

test("computeChoicePoolShare partitions breathing room cleanly within 0..100%", () => {
  const heavy = computeChoicePoolShare(8500);
  assert.equal(heavy.buyPct, 99);
  assert.equal(heavy.reservePct, 1);

  const paced = computeChoicePoolShare(2833);
  assert.equal(paced.buyPct, 33);
  assert.equal(paced.reservePct, 67);
  assert.equal(paced.buyPct + paced.reservePct, 100);
});
