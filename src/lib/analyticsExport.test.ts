import test from "node:test";
import assert from "node:assert/strict";
import {
  buildAnalyticsCsv,
  buildMonthlyReportHtml,
  computeCenteredScrollIndex,
} from "./analyticsExport";
import {
  computeAnalytics,
  computeCategoryBreakdown,
  computeMonthlyReport,
  createInitialDashboardState,
} from "./dashboardEngine";

test("computeCenteredScrollIndex selects the item centered in front of the user as container scrolls", () => {
  const items = [
    { id: "a", top: 60, height: 64 },
    { id: "b", top: 128, height: 64 },
    { id: "c", top: 196, height: 64 },
    { id: "d", top: 264, height: 64 },
    { id: "e", top: 332, height: 64 },
  ];

  // Top edge picks index 0
  assert.equal(
    computeCenteredScrollIndex({ scrollTop: 0, viewportHeight: 240, scrollHeight: 460, items }),
    0,
  );

  // Scrolled so item 'c' (center 228) aligns near viewport center (110 + 120 = 230)
  assert.equal(
    computeCenteredScrollIndex({ scrollTop: 110, viewportHeight: 240, scrollHeight: 460, items }),
    2,
  );

  // Scrolled to bottom selects last item
  assert.equal(
    computeCenteredScrollIndex({ scrollTop: 220, viewportHeight: 240, scrollHeight: 460, items }),
    4,
  );
});

test("buildAnalyticsCsv formats summary, category rows, and transactions safely", () => {
  const state = createInitialDashboardState();
  const analytics = computeAnalytics(state, "monthly", "all");
  const monthPrefix = state.expenses[0]?.date.slice(0, 7) ?? "2026-12";
  const categories = computeCategoryBreakdown(state.budgets, state.expenses, monthPrefix);
  const csv = buildAnalyticsCsv({
    title: "Dec 2026",
    windowLabel: "monthly",
    categoryLabel: "All categories",
    analytics,
    expenses: state.expenses,
    categories,
  });

  assert.match(csv, /Fintellec Analytics Export,Dec 2026/);
  assert.match(csv, /Total Spent \(INR\)/);
  assert.match(csv, /Date,Item,Category,Payment Mode,Amount \(INR\),Notes/);
  assert.ok(csv.includes(state.expenses[0].title));
});

test("buildMonthlyReportHtml outputs self-contained printable report with INR totals", () => {
  const state = createInitialDashboardState();
  const report = computeMonthlyReport(state);
  const html = buildMonthlyReportHtml({
    state,
    report,
    recommendations: ["Keep food below cap.", "Move ₹1,500 to SIP."],
  });

  assert.match(html, /<!doctype html>/i);
  assert.match(html, /Fintellec/);
  assert.match(html, /Monthly Category Comparison/);
  assert.match(html, /01\./);
});
