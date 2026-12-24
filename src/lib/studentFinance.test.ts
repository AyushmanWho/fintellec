import test from "node:test";
import assert from "node:assert/strict";
import {
  DEFAULT_SESSION,
  HERO_COIN_MOMENTS,
  HERO_HOOK_TRUTHS,
  MONTH_POOL_TOTAL,
  computeMonthCategoryShares,
  computeMonthDaySnapshot,
  computeMonthlySummary,
  evaluateChoiceImpact,
  formatINR,
  formatOrdinalDay,
  getActiveStoryChapter,
  getDaysUntilReset,
  getNextAutoMonthStep,
  getNextHeroHookIndex,
} from "./studentFinance";

test("getDaysUntilReset calculates remaining days accurately within and across months", () => {
  // Nov 29 -> Dec 1 = 2 days
  assert.equal(getDaysUntilReset(1, new Date(2026, 10, 29)), 2);
  // Nov 10 -> Nov 15 = 5 days
  assert.equal(getDaysUntilReset(15, new Date(2026, 10, 10)), 5);
  // Same day as resetDay rolls to next month (Dec 1 -> Jan 1 = 31 days)
  assert.equal(getDaysUntilReset(1, new Date(2026, 11, 1)), 31);
  // Clamps out-of-range reset days safely
  assert.equal(getDaysUntilReset(40, new Date(2026, 10, 20)), 8);
});

test("computeMonthlySummary computes totals, breathing room, and daily safe spend", () => {
  const summary = computeMonthlySummary(
    {
      monthlyPool: 25000,
      resetDay: 15,
      expenses: DEFAULT_SESSION.expenses,
    },
    new Date(2026, 10, 5), // 10 days until Nov 15
  );

  assert.equal(summary.totals.living, 6800);
  assert.equal(summary.totals.learning, 4200);
  assert.equal(summary.totals.fun, 3400);
  assert.equal(summary.totals.cushion, 3000);
  assert.equal(summary.totals.total, 17400);
  assert.equal(summary.breathingRoom, 7600);
  assert.equal(summary.daysLeft, 10);
  assert.equal(summary.dailySafeSpend, 760);
  assert.equal(summary.percentages.living, 27);
});

test("evaluateChoiceImpact computes now, split, and wait consequences", () => {
  const nowImpact = evaluateChoiceImpact({
    title: "Concert tickets",
    cost: 6000,
    pace: "now",
    breathingRoom: 7600,
    daysLeft: 8,
    affectedGoal: "Semester trip",
  });
  assert.equal(nowImpact.outflowThisMonth, 6000);
  assert.equal(nowImpact.remainingAfterChoice, 1600);
  assert.equal(nowImpact.dailyAfterChoice, 200);
  assert.equal(nowImpact.weeksDelay, 2);

  const splitImpact = evaluateChoiceImpact({
    title: "Concert tickets",
    cost: 6000,
    pace: "split",
    breathingRoom: 7600,
    daysLeft: 8,
    affectedGoal: "Semester trip",
  });
  assert.equal(splitImpact.outflowThisMonth, 2000);
  assert.equal(splitImpact.remainingAfterChoice, 5600);
  assert.equal(splitImpact.dailyAfterChoice, 700);

  const waitImpact = evaluateChoiceImpact({
    title: "Concert tickets",
    cost: 6000,
    pace: "wait",
    breathingRoom: 7600,
    daysLeft: 8,
    affectedGoal: "Semester trip",
  });
  assert.equal(waitImpact.outflowThisMonth, 0);
  assert.equal(waitImpact.remainingAfterChoice, 7600);
});

test("getActiveStoryChapter maps homepage scroll progress cleanly across all 6 chapters", () => {
  assert.equal(getActiveStoryChapter(0).index, "01");
  assert.equal(getActiveStoryChapter(0.2).index, "02");
  assert.equal(getActiveStoryChapter(0.4).index, "03");
  assert.equal(getActiveStoryChapter(0.6).index, "04");
  assert.equal(getActiveStoryChapter(0.8).index, "05");
  assert.equal(getActiveStoryChapter(0.96).index, "06");
});

test("formatINR and formatOrdinalDay format rupee values and ordinal reset days", () => {
  assert.equal(formatINR(18000), "₹18,000");
  assert.equal(formatINR(-200), "₹0");
  assert.equal(formatOrdinalDay(1), "1st");
  assert.equal(formatOrdinalDay(5), "5th");
  assert.equal(formatOrdinalDay(22), "22nd");
});

test("HERO_COIN_MOMENTS covers all 11 hero arch coins with positive rupee amounts", () => {
  assert.equal(HERO_COIN_MOMENTS.length, 11);
  HERO_COIN_MOMENTS.forEach((moment, idx) => {
    assert.equal(moment.index, idx);
    assert.ok(moment.amount > 0);
    assert.ok(moment.label.length > 0);
  });
});

test("computeMonthDaySnapshot depletes the ₹18,000 student pool accurately from Day 1 to Day 30", () => {
  const day1 = computeMonthDaySnapshot(1);
  assert.equal(day1.pool, MONTH_POOL_TOTAL);
  assert.equal(day1.remaining, 18000);
  assert.equal(day1.daysRemaining, 30);
  assert.equal(day1.dailyPace, 600);
  assert.equal(day1.statusTone, "calm");
  assert.equal(day1.latestEvent, null);

  const day17 = computeMonthDaySnapshot(17);
  assert.equal(day17.remaining, 4950);
  assert.equal(day17.latestEvent?.title, "College fest & concert pass");
  assert.equal(day17.statusTone, "tight");

  const day25 = computeMonthDaySnapshot(25);
  assert.equal(day25.remaining, 1140);
  assert.equal(day25.daysRemaining, 6);
  assert.equal(day25.dailyPace, 190);
  assert.equal(day25.statusTone, "squeeze");

  const day30 = computeMonthDaySnapshot(30);
  assert.equal(day30.remaining, 420);
  assert.equal(day30.daysRemaining, 1);
  assert.equal(day30.statusTone, "squeeze");
});

test("HERO_HOOK_TRUTHS cycles cleanly across all student opening truths", () => {
  assert.equal(HERO_HOOK_TRUTHS.length, 3);
  assert.equal(getNextHeroHookIndex(0), 1);
  assert.equal(getNextHeroHookIndex(1), 2);
  assert.equal(getNextHeroHookIndex(2), 0);
});

test("computeMonthCategoryShares sums triggered events accurately by category across the month", () => {
  const day1Shares = computeMonthCategoryShares(computeMonthDaySnapshot(1));
  assert.equal(day1Shares.length, 4);
  assert.ok(day1Shares.every((s) => s.amount === 0 && s.pctOfPool === 0));

  const day17Shares = computeMonthCategoryShares(computeMonthDaySnapshot(17));
  const byId17 = Object.fromEntries(day17Shares.map((s) => [s.id, s]));
  assert.equal(byId17.living.amount, 6200);
  assert.equal(byId17.learning.amount, 2800);
  assert.equal(byId17.fun.amount, 4050);
  assert.equal(byId17.explore.amount, 0);

  const day30Shares = computeMonthCategoryShares(computeMonthDaySnapshot(30));
  const totalSpent = day30Shares.reduce((sum, s) => sum + s.amount, 0);
  assert.equal(totalSpent, 17580);
});

test("getNextAutoMonthStep advances Day 1 -> Day 30 smoothly and loops back to Day 1", () => {
  const step1 = getNextAutoMonthStep(1);
  assert.equal(step1.nextDay, 2);
  assert.equal(step1.restartsCycle, false);

  const eventDay = getNextAutoMonthStep(9);
  const calmDay = getNextAutoMonthStep(10);
  assert.equal(eventDay.nextDay, 10);
  assert.ok(eventDay.delayMs > calmDay.delayMs, "event day pauses slightly longer to highlight the receipt entry");

  const wrap = getNextAutoMonthStep(30);
  assert.equal(wrap.nextDay, 1);
  assert.equal(wrap.restartsCycle, true);
  assert.ok(wrap.delayMs >= 1500);
});

