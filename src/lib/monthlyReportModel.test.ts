import test from "node:test";
import assert from "node:assert/strict";
import { buildExecutiveMonthlyReportModel, formatShortRupee } from "./monthlyReportModel";
import { createInitialDashboardState } from "./dashboardEngine";

test("formatShortRupee formats small, k, and L amounts cleanly", () => {
  assert.equal(formatShortRupee(0), "₹0");
  assert.equal(formatShortRupee(750), "₹750");
  assert.equal(formatShortRupee(2400), "₹2.4k");
  assert.equal(formatShortRupee(12000), "₹12k");
  assert.equal(formatShortRupee(145000), "₹1.5L");
});

test("buildExecutiveMonthlyReportModel builds 12-month Jan-Dec bars, category percentages, and peak weekday", () => {
  const base = createInitialDashboardState(new Date("2026-05-20T12:00:00"));
  const custom = {
    ...base,
    profile: { ...base.profile, displayName: "Daksh Mishra" },
    budgets: [
      { id: "travelling", name: "Travelling", icon: "bus", limit: 4000 },
      { id: "studying", name: "Studying", icon: "book", limit: 4300 },
      { id: "food", name: "Food", icon: "utensils", limit: 3500 },
      { id: "entertainment", name: "Entertainment", icon: "film", limit: 2500 },
    ],
    expenses: [
      {
        id: "r1",
        title: "Metro pass",
        categoryId: "travelling",
        amount: 1000,
        paymentMode: "UPI" as const,
        date: "2026-05-15", // Friday
        notes: "",
      },
      {
        id: "r2",
        title: "Lab course pack",
        categoryId: "studying",
        amount: 700,
        paymentMode: "Wallet" as const,
        date: "2026-05-15",
        notes: "",
      },
      {
        id: "r3",
        title: "Canteen meals",
        categoryId: "food",
        amount: 500,
        paymentMode: "UPI" as const,
        date: "2026-05-12",
        notes: "",
      },
      {
        id: "r4",
        title: "Movie night",
        categoryId: "entertainment",
        amount: 200,
        paymentMode: "UPI" as const,
        date: "2026-05-10",
        notes: "",
      },
    ],
  };

  const model = buildExecutiveMonthlyReportModel({
    state: custom,
    year: 2026,
    now: new Date("2026-12-10T14:39:00"),
  });

  assert.equal(model.preparedFor, "Daksh Mishra");
  assert.equal(model.scopeLabel, "ALL CATEGORIES");
  assert.equal(model.totalSpent, 2400);
  assert.equal(model.totalBudget, 14300);
  assert.equal(model.budgetRemaining, 11900);
  assert.equal(model.budgetUsedPct, 16.8);
  assert.equal(model.budgetRemainingPct, 83.2);
  assert.equal(model.months.length, 12);
  assert.equal(model.months[4].label, "May");
  assert.equal(model.months[4].spend, 2400);
  assert.equal(model.months[4].shortLabel, "₹2.4k");
  assert.equal(model.months[0].spend, 0);
  assert.equal(model.categorySlices[0].name, "Travelling");
  assert.equal(model.categorySlices[0].pct, 41.7);
  assert.equal(model.peakWeekday?.day, "Friday");
  assert.match(model.insightText, /41\.7%/);
});

test("buildExecutiveMonthlyReportModel scopes totals and handles empty state cleanly", () => {
  const base = createInitialDashboardState(new Date("2026-05-20T12:00:00"));
  const emptyState = { ...base, expenses: [] };
  const model = buildExecutiveMonthlyReportModel({
    state: emptyState,
    year: 2026,
    now: new Date("2026-12-10T14:39:00"),
  });

  assert.equal(model.totalSpent, 0);
  assert.equal(model.categorySlices.length, 0);
  assert.equal(model.peakWeekday, null);
  assert.equal(model.budgetUsedPct, 0);
  assert.match(model.insightText, /No recorded expenses/);
});
