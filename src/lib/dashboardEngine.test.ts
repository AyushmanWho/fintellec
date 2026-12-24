import test from "node:test";
import assert from "node:assert/strict";
import {
  buildDemoDashboardState,
  computeAchievementsAndCompletion,
  computeAnalytics,
  computeCashflow12Months,
  computeCategoryBreakdown,
  computeCategoryPieSlices,
  computeFinancialIQ,
  computeLast7DaysPulse,
  computeMonthlyReport,
  computeOverviewMetrics,
  computePaymentModeBreakdown,
  computeSIPProjection,
  computeWalletMixSlices,
  createInitialDashboardState,
  formatMoneyDisplay,
  hashWalletPin,
  searchDashboard,
  verifyWalletPin,
} from "./dashboardEngine";
import { easeOutCubic, interpolateNumber } from "../components/dashboard/DashboardMotion";

const FIXED_NOW = new Date(2026, 11, 7); // Dec 7, 2026

test("computeOverviewMetrics computes income, monthly expense, balance, budget health, and safe daily pace", () => {
  const state = createInitialDashboardState(FIXED_NOW);
  const metrics = computeOverviewMetrics(state, FIXED_NOW);
  assert.equal(metrics.totalIncome, 21500);
  assert.equal(metrics.monthlyExpense, 5610); // Dec expenses only (Nov 30 is prior month)
  assert.equal(metrics.totalBalance, 15890);
  assert.equal(metrics.totalBudgetLimit, 13500);
  assert.equal(metrics.budgetHealthLabel, "Healthy");
  assert.ok(metrics.daysLeft >= 1 && metrics.dailySafeSpend > 0);
});

test("computeCategoryBreakdown flags Healthy, Watch, and Over accurately", () => {
  const state = createInitialDashboardState(FIXED_NOW);
  state.expenses.push({
    id: "over-food",
    title: "Big hostel feast",
    categoryId: "food",
    amount: 2000,
    paymentMode: "UPI",
    date: "2026-12-06",
    notes: "Team dinner",
  });
  const rows = computeCategoryBreakdown(state.budgets, state.expenses, "2026-12");
  const food = rows.find((r) => r.budget.id === "food");
  assert.ok(food);
  assert.equal(food.status, "Over");
  assert.ok(food.spent > food.budget.limit);
  assert.equal(food.left, 0);
});

test("computeFinancialIQ produces bounded 0-100 score and 5 pillars", () => {
  const state = createInitialDashboardState(FIXED_NOW);
  const iq = computeFinancialIQ(state, FIXED_NOW);
  assert.ok(iq.score >= 0 && iq.score <= 100);
  assert.ok(["Low", "Moderate", "Elevated"].includes(iq.riskLevel));
  assert.ok(iq.pillars.spendingDiscipline >= 0 && iq.pillars.spendingDiscipline <= 100);
  assert.ok(iq.pillars.goalMomentum >= 0 && iq.pillars.goalMomentum <= 100);
  assert.ok(iq.suggestions.length >= 1);
});

test("computeSIPProjection matches standard monthly compounded SIP math", () => {
  const res = computeSIPProjection({
    lumpsum: 0,
    monthlySip: 2000,
    annualReturnPct: 12,
    years: 5,
  });
  assert.equal(res.months, 60);
  assert.equal(res.invested, 120000);
  // ₹2,000/mo @ 12% for 5Y (compounded monthly, start-of-month SIP) ≈ ₹1,64,973
  assert.ok(Math.abs(res.finalValue - 164973) < 25);
  assert.equal(res.yearlyCurve.length, 5);
  assert.ok(res.multiplier >= 1.35 && res.multiplier <= 1.4);
});

test("computeCashflow12Months returns 12 sequential monthly points ending at current month", () => {
  const state = createInitialDashboardState(FIXED_NOW);
  const series = computeCashflow12Months(state.expenses, 21500, FIXED_NOW);
  assert.equal(series.length, 12);
  assert.equal(series[11].label, "DEC");
  assert.equal(series[11].monthKey, "2026-12");
  assert.equal(series[11].spend, 5610);
});

test("computeAnalytics slices by window and category and builds 7-day heatmap", () => {
  const base = createInitialDashboardState(FIXED_NOW);
  const demo = buildDemoDashboardState(base, FIXED_NOW);
  const monthlyAll = computeAnalytics(demo, "monthly", "all", FIXED_NOW);
  const foodOnly = computeAnalytics(demo, "monthly", "food", FIXED_NOW);

  assert.equal(monthlyAll.dayOfWeek.length, 7);
  assert.ok(monthlyAll.totalSpent > foodOnly.totalSpent);
  assert.ok(foodOnly.totalSpent > 0);
  assert.equal(monthlyAll.series.length, 12);
});

test("computeMonthlyReport produces 6-month comparison and 3 recommendations", () => {
  const state = createInitialDashboardState(FIXED_NOW);
  const report = computeMonthlyReport(state, FIXED_NOW);
  assert.equal(report.monthTitle, "December 2026");
  assert.equal(report.sixMonthComparison.length, 6);
  assert.equal(report.recommendations.length, 3);
});

test("computeAchievementsAndCompletion unlocks Fortress when PIN is set and Goal Getter when goal reached", () => {
  const state = createInitialDashboardState(FIXED_NOW);
  const before = computeAchievementsAndCompletion(state, FIXED_NOW);
  assert.equal(before.achievements.find((a) => a.id === "fortress")?.earned, false);

  state.wallet.pinHash = hashWalletPin("2580");
  state.goals[0].saved = state.goals[0].target;
  const after = computeAchievementsAndCompletion(state, FIXED_NOW);
  assert.equal(after.achievements.find((a) => a.id === "fortress")?.earned, true);
  assert.equal(after.achievements.find((a) => a.id === "goal-getter")?.earned, true);
  assert.equal(after.completionPct, 100);
});

test("wallet PIN hashing, verification, privacy masking, and quick search work cleanly", () => {
  const hash = hashWalletPin("1234");
  assert.ok(hash.startsWith("pin_"));
  assert.equal(verifyWalletPin("1234", hash), true);
  assert.equal(verifyWalletPin("9999", hash), false);
  assert.equal(hashWalletPin("abc"), "");

  assert.equal(formatMoneyDisplay(12500, false), "₹12,500");
  assert.equal(formatMoneyDisplay(12500, true), "₹••••");

  const state = createInitialDashboardState(FIXED_NOW);
  const hits = searchDashboard(state, "macbook");
  assert.ok(hits.some((h) => h.kind === "goal" && h.title.includes("MacBook")));
});

test("buildDemoDashboardState does not mutate base user state", () => {
  const base = createInitialDashboardState(FIXED_NOW);
  const baseCount = base.expenses.length;
  const demo = buildDemoDashboardState(base, FIXED_NOW);
  assert.equal(base.expenses.length, baseCount);
  assert.ok(demo.expenses.length >= 20);
  assert.notEqual(demo.expenses, base.expenses);
});

test("one-glance pie slices, wallet mix, payment mode breakdown, and 7-day pulse compute accurately", () => {
  const state = createInitialDashboardState(FIXED_NOW);
  const rows = computeCategoryBreakdown(state.budgets, state.expenses, "2026-12");

  const catSlices = computeCategoryPieSlices(rows);
  assert.ok(catSlices.length >= 3);
  assert.equal(catSlices[0].label, "Food"); // largest spend ₹2,150
  assert.ok(catSlices.every((s) => s.amount > 0 && s.pct > 0));

  const walletSlices = computeWalletMixSlices(state.wallet);
  assert.equal(walletSlices.length, 4);
  const walletSum = walletSlices.reduce((sum, s) => sum + s.amount, 0);
  assert.equal(
    walletSum,
    state.wallet.available + state.wallet.savings + state.wallet.investment + state.wallet.goalsReserve,
  );

  const modes = computePaymentModeBreakdown(state.expenses, FIXED_NOW);
  assert.ok(modes.length >= 2);
  assert.equal(modes[0].mode, "UPI"); // ₹2,150 + ₹1,120 = ₹3,270

  const pulse = computeLast7DaysPulse(state.expenses, FIXED_NOW);
  assert.equal(pulse.length, 7);
  assert.equal(pulse[6].iso, "2026-12-07");
  assert.equal(pulse[6].isToday, true);
  assert.equal(pulse[4].iso, "2026-12-05");
  assert.equal(pulse[4].amount, 2150);
});

test("easeOutCubic and interpolateNumber produce monotonic bounded ease-out curves", () => {
  assert.equal(easeOutCubic(-0.5), 0);
  assert.equal(easeOutCubic(0), 0);
  assert.equal(easeOutCubic(1), 1);
  assert.equal(easeOutCubic(1.5), 1);
  assert.ok(easeOutCubic(0.5) > 0.8 && easeOutCubic(0.5) < 0.95);

  assert.equal(interpolateNumber(1000, 5000, 0), 1000);
  assert.equal(interpolateNumber(1000, 5000, 1), 5000);
  const mid = interpolateNumber(1000, 5000, 0.5);
  assert.ok(mid > 3000 && mid < 5000);
});

