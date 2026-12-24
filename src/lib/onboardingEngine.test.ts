import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  MONEY_MODE_OPTIONS,
  ONBOARDING_SLIDES,
  REVEAL_QUICK_EXPENSES,
  computeBigRevealInsight,
  validateOnboardingStepOne,
} from "./onboardingEngine.ts";

describe("onboardingEngine", () => {
  it("defines all 4 intro story slides in sequence with 25% -> 100% ring progress", () => {
    assert.equal(ONBOARDING_SLIDES.length, 4);
    assert.deepEqual(
      ONBOARDING_SLIDES.map((s) => s.progressFraction),
      [0.25, 0.5, 0.75, 1],
    );
    assert.equal(ONBOARDING_SLIDES[0].textPlacement, "bottom");
    assert.equal(ONBOARDING_SLIDES[1].textPlacement, "top");
    assert.equal(ONBOARDING_SLIDES[2].textPlacement, "bottom");
    assert.equal(ONBOARDING_SLIDES[3].textPlacement, "top");
    assert.equal(ONBOARDING_SLIDES[3].fillCta, true);
    assert.ok(ONBOARDING_SLIDES[1].subtitle.includes("FIN"));
  });

  it("provides valid profession Money Mode options matching Firestore rules", () => {
    assert.deepEqual(
      MONEY_MODE_OPTIONS.map((m) => m.profession),
      ["Student", "Sole Proprietor", "Business", "Other"],
    );
    for (const option of MONEY_MODE_OPTIONS) {
      assert.ok(option.defaultPool >= 1000);
      assert.ok(option.defaultCampus.length > 0);
    }
  });

  it("computes realistic big reveal habit impact and daily pace adjustment", () => {
    const insight = computeBigRevealInsight(18000, 320, "Late-night takeout");
    assert.equal(insight.remainingPool, 17680);
    assert.equal(insight.safeDailyBefore, 600);
    assert.equal(insight.repeat15DayProjection, 4800);
    assert.equal(insight.repeat30DaySharePct, 27);
    assert.ok(insight.finSummary.includes("Late-night takeout"));
  });

  it("clamps remaining balance safely at zero if expense exceeds monthly pool", () => {
    const insight = computeBigRevealInsight(5000, 7500, "Camera rental");
    assert.equal(insight.remainingPool, 0);
    assert.equal(insight.safeDailyAfter, 0);
    assert.equal(insight.shareOfMonthlyPct, 100);
  });

  it("validates onboarding step 1 details accurately", () => {
    assert.ok(validateOnboardingStepOne({ fullName: "A", email: "", mobile: "" }) !== null);
    assert.ok(
      validateOnboardingStepOne({ fullName: "Ayushman", email: "bad-email", mobile: "" }) !== null,
    );
    assert.ok(
      validateOnboardingStepOne({ fullName: "Ayushman", email: "a@b.com", mobile: "123" }) !== null,
    );
    assert.equal(
      validateOnboardingStepOne({
        fullName: "Ayushman Gupta",
        email: "ayushman@college.edu",
        mobile: "9876543210",
      }),
      null,
    );
    assert.ok(REVEAL_QUICK_EXPENSES.length >= 4);
  });
});
