import test from "node:test";
import assert from "node:assert/strict";
import {
  computeRunwayPreview,
  computeHookProjection,
  validateAuthSubmission,
  HOOK_PRESETS,
} from "./loginPreviewMath";

test("computeRunwayPreview calculates safe daily pace, verdict tiers, and 6 runway points", () => {
  const calm = computeRunwayPreview(20000, 30, 800);
  assert.equal(calm.plannedSavings, 6000);
  assert.equal(calm.spendBudget, 14000);
  assert.equal(calm.safeDailyPace, 467);
  assert.equal(calm.verdict, "Comfortable");
  assert.equal(calm.points.length, 6);
  assert.equal(calm.points[0].day, 1);
  assert.equal(calm.points[5].day, 30);

  const tight = computeRunwayPreview(20000, 30, 3500);
  assert.equal(tight.verdict, "Tight");

  const over = computeRunwayPreview(20000, 30, 7000);
  assert.equal(over.verdict, "Over target");
});

test("computeHookProjection computes monthly save, daily pace, and 3-year compounded SIP", () => {
  const proj = computeHookProjection(30000, 30);
  assert.equal(proj.monthlySave, 9000);
  assert.equal(proj.safeDailyPace, 700);
  assert.equal(proj.oneYearCash, 108000);
  assert.equal(proj.threeYearInvested, 324000);
  assert.ok(proj.threeYearSipValue > proj.threeYearInvested);
  assert.equal(proj.threeYearGain, proj.threeYearSipValue - proj.threeYearInvested);
  assert.equal(HOOK_PRESETS.length, 3);
});

test("validateAuthSubmission enforces required fields and email format", () => {
  assert.ok(
    validateAuthSubmission({ mode: "signin", name: "", email: "", monthlyPool: 20000 }) !== null,
  );
  assert.ok(
    validateAuthSubmission({ mode: "signin", name: "", email: "not-an-email", monthlyPool: 20000 }) !== null,
  );
  assert.equal(
    validateAuthSubmission({ mode: "signin", name: "", email: "ayushman@college.edu", monthlyPool: 20000 }),
    null,
  );
  assert.ok(
    validateAuthSubmission({ mode: "signup", name: "A", email: "", monthlyPool: 20000 }) !== null,
  );
  assert.ok(
    validateAuthSubmission({ mode: "signup", name: "Ayushman", email: "", monthlyPool: 500 }) !== null,
  );
  assert.equal(
    validateAuthSubmission({ mode: "signup", name: "Ayushman", email: "ayushman@college.edu", monthlyPool: 18000 }),
    null,
  );
});
