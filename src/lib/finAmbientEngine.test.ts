import test from "node:test";
import assert from "node:assert/strict";
import {
  buildActionFinNudge,
  buildFinSmartActions,
  buildHoverFinNudge,
  buildLocalLedgerChatReply,
  buildPageFinNudge,
  resolveFinBarPresentation,
} from "./finAmbientEngine";
import {
  buildDemoDashboardState,
  computeCategoryBreakdown,
  computeFinancialIQ,
  computeOverviewMetrics,
  createInitialDashboardState,
  getMonthPrefix,
} from "./dashboardEngine";

const sampleState = buildDemoDashboardState(createInitialDashboardState());
const sampleOverview = computeOverviewMetrics(sampleState);
const sampleCats = computeCategoryBreakdown(sampleState.budgets, sampleState.expenses, getMonthPrefix());
const sampleIq = computeFinancialIQ(sampleState);

test("buildPageFinNudge returns contextual rupee insights for every dashboard tab", () => {
  const tabs = ["dashboard", "analytics", "reports", "wallet", "finances", "profile"] as const;
  for (const tab of tabs) {
    const nudge = buildPageFinNudge(tab, sampleState, sampleOverview, sampleCats, sampleIq);
    assert.ok(nudge.badge.startsWith("FIN"));
    assert.ok(nudge.headline.length > 10);
    assert.ok(nudge.suggestion.length > 10);
    assert.ok(nudge.askPrompt.length > 8);
  }
});

test("buildActionFinNudge reacts accurately to add_expense, contribute_goal, and wallet_move", () => {
  const spend = buildActionFinNudge(
    { type: "add_expense", label: "Late-night pizza", amount: 450, categoryName: "Food" },
    sampleState,
    sampleOverview,
    sampleCats,
  );
  assert.ok(spend.headline.includes("450"));
  assert.ok(spend.askPrompt.includes("450"));

  const goal = buildActionFinNudge(
    { type: "contribute_goal", label: "MacBook M4", amount: 1500 },
    sampleState,
    sampleOverview,
    sampleCats,
  );
  assert.ok(goal.badge.includes("GOAL"));
  assert.ok(goal.headline.includes("MacBook M4"));

  const wallet = buildActionFinNudge(
    { type: "wallet_move", label: "Available → Savings", amount: 2000 },
    sampleState,
    sampleOverview,
    sampleCats,
  );
  assert.ok(wallet.badge.includes("WALLET"));
  assert.ok(wallet.headline.includes("2,000"));
});

test("buildHoverFinNudge produces tailored micro-insights for hovered KPIs, charts, buckets, and goals", () => {
  const targets = [
    { targetId: "kpi-balance", targetTitle: "Total balance" },
    { targetId: "chart-cashflow", targetTitle: "Cashflow trend" },
    { targetId: "bucket-available", targetTitle: "Available Cash", extraValue: 8500 },
    { targetId: "goal-mac", targetTitle: "MacBook Vault", extraValue: 12000, extraLabel: "45% funded" },
  ];

  for (const t of targets) {
    const nudge = buildHoverFinNudge({
      ...t,
      state: sampleState,
      overview: sampleOverview,
      categories: sampleCats,
      iq: sampleIq,
    });
    assert.equal(nudge.id, t.targetId);
    assert.ok(nudge.badge.startsWith("FIN"));
    assert.ok(nudge.headline.length > 8);
    assert.ok(nudge.suggestion.length > 8);
  }
});

test("resolveFinBarPresentation defaults to FIN · Live Ledger and reacts to listening and hover", () => {
  const idle = resolveFinBarPresentation({ speaking: false, focused: false });
  assert.equal(idle.contextLabel, "FIN · Live Ledger");
  assert.equal(idle.isHighlighted, false);

  const focused = resolveFinBarPresentation({ speaking: true, focused: true });
  assert.equal(focused.contextLabel, "FIN · Listening");
  assert.equal(focused.isAnimated, true);

  const hovered = resolveFinBarPresentation({
    speaking: false,
    focused: false,
    hoveredTitle: "Food",
    hoveredPhase: "loading",
  });
  assert.equal(hovered.contextLabel, "FIN · Food");
  assert.equal(hovered.isHighlighted, true);
  assert.equal(hovered.isAnimated, true);
});

test("buildFinSmartActions produces 4 dynamic IQ, CASH, TREND, and CAPS cards", () => {
  const actions = buildFinSmartActions({
    iqScore: 89,
    idleCash: 6400,
    tightestCategoryName: "Food",
  });
  assert.equal(actions.length, 4);
  assert.deepEqual(
    actions.map((a) => a.tag),
    ["IQ", "CASH", "TREND", "CAPS"],
  );
  assert.ok(actions[0].title.includes("89 to 90"));
  assert.ok(actions[1].title.includes("6,400"));
  assert.ok(actions[3].title.includes("Food"));
});

test("buildLocalLedgerChatReply returns real ledger answers without API access", () => {
  const cashReply = buildLocalLedgerChatReply({
    question: "Suggest the smartest split for ₹4,000 idle cash",
    overview: sampleOverview,
    categories: sampleCats,
    iq: sampleIq,
    idleCash: 4000,
  });
  assert.ok(cashReply.reply.includes("4,000"));
  assert.equal(cashReply.suggestedAction?.type, "move_to_savings");
});
