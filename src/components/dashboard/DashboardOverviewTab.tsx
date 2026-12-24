import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowRight,
  ChevronDown,
  ChevronUp,
  Plus,
  SlidersHorizontal,
  Trash2,
} from "lucide-react";
import { RESET_DAY_OPTIONS, formatOrdinalDay } from "../../lib/studentFinance";
import { computeCenteredScrollIndex } from "../../lib/analyticsExport";
import {
  computeCategoryPieSlices,
  computeLast7DaysPulse,
  computeWalletMixSlices,
  formatMoneyDisplay,
  type CashflowMonthPoint,
  type CategorySpendRow,
  type DashboardState,
  type DashboardTab,
  type FinancialIQResult,
  type OverviewMetrics,
} from "../../lib/dashboardEngine";
import {
  BudgetHealthRing,
  CashflowChart,
  InteractivePieChart,
  MicroSparkline,
  PillarMiniSignature,
} from "./DashboardCharts";
import { DashboardGlyph } from "./DashboardIcons";
import { AnimatedInt, AnimatedMoney } from "./DashboardMotion";
import { FinHoverPeek } from "../ai/FinAmbient";

export function DashboardOverviewTab({
  state,
  overview,
  categories,
  cashflow12,
  iq,
  isDemoMode,
  onToggleDemo,
  onOpenIQ,
  onOpenAddExpense,
  onDeleteExpense,
  onUpdateAllowance,
  onNavigateTab,
}: {
  state: DashboardState;
  overview: OverviewMetrics;
  categories: CategorySpendRow[];
  cashflow12: CashflowMonthPoint[];
  iq: FinancialIQResult;
  earnedBadgesCount: number;
  totalBadgesCount: number;
  isDemoMode: boolean;
  coachState: { tag: string; headline: string; tips: string[]; loading: boolean; error: string };
  onToggleDemo: () => void;
  onOpenIQ: () => void;
  onOpenAddExpense: () => void;
  onDeleteExpense: (id: string) => void;
  onUpdateAllowance: (patch: { monthlyPool?: number; extraIncome?: number; resetDay?: number }) => void;
  onGenerateCoach: () => void;
  onNavigateTab: (tab: DashboardTab) => void;
}) {
  const hide = state.profile.hideBalance;
  const [showPoolEditor, setShowPoolEditor] = useState(false);
  const [pieView, setPieView] = useState<"spend" | "wallet">("spend");

  // Scroll-focus state for Recent Activity
  const activityViewportRef = useRef<HTMLDivElement | null>(null);
  const activityRowRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const scrollRafRef = useRef<number | null>(null);
  const [focusedActivityId, setFocusedActivityId] = useState<string | null>(
    state.expenses[0]?.id ?? null,
  );

  // Keep focusedActivityId valid whenever expenses list changes
  useEffect(() => {
    if (state.expenses.length === 0) {
      setFocusedActivityId(null);
      return;
    }
    if (!focusedActivityId || !state.expenses.some((e) => e.id === focusedActivityId)) {
      setFocusedActivityId(state.expenses[0].id);
    }
  }, [state.expenses, focusedActivityId]);

  const updateScrollFocus = useCallback(() => {
    const viewport = activityViewportRef.current;
    if (!viewport || state.expenses.length === 0) return;

    const metrics = state.expenses
      .map((exp) => {
        const el = activityRowRefs.current[exp.id];
        if (!el) return null;
        return {
          id: exp.id,
          top: el.offsetTop,
          height: el.offsetHeight,
        };
      })
      .filter((m): m is { id: string; top: number; height: number } => m !== null);

    const bestIdx = computeCenteredScrollIndex({
      scrollTop: viewport.scrollTop,
      viewportHeight: viewport.clientHeight,
      scrollHeight: viewport.scrollHeight,
      items: metrics,
    });

    if (bestIdx >= 0 && metrics[bestIdx]) {
      setFocusedActivityId(metrics[bestIdx].id);
    }
  }, [state.expenses]);

  const handleActivityScroll = useCallback(() => {
    if (scrollRafRef.current !== null) {
      window.cancelAnimationFrame(scrollRafRef.current);
    }
    scrollRafRef.current = window.requestAnimationFrame(() => {
      scrollRafRef.current = null;
      updateScrollFocus();
    });
  }, [updateScrollFocus]);

  useEffect(() => {
    return () => {
      if (scrollRafRef.current !== null) {
        window.cancelAnimationFrame(scrollRafRef.current);
      }
    };
  }, []);

  const focusActivityAt = useCallback(
    (idx: number) => {
      const clamped = Math.max(0, Math.min(state.expenses.length - 1, idx));
      const target = state.expenses[clamped];
      if (!target) return;
      setFocusedActivityId(target.id);
      const row = activityRowRefs.current[target.id];
      const viewport = activityViewportRef.current;
      if (row && viewport) {
        const targetTop = Math.max(
          0,
          row.offsetTop - (viewport.clientHeight / 2 - row.offsetHeight / 2),
        );
        viewport.scrollTo({ top: targetTop, behavior: "smooth" });
      }
    },
    [state.expenses],
  );

  // Derived visual data
  const spendPieSlices = useMemo(() => computeCategoryPieSlices(categories), [categories]);
  const walletPieSlices = useMemo(() => computeWalletMixSlices(state.wallet), [state.wallet]);
  const pulse7Days = useMemo(() => computeLast7DaysPulse(state.expenses), [state.expenses]);

  const iqPillarValues = [
    iq.pillars.spendingDiscipline,
    iq.pillars.savingsConsistency,
    iq.pillars.budgetHealth,
    iq.pillars.spendingStability,
    iq.pillars.goalMomentum,
  ];
  const remainingPct = Math.max(
    0,
    Math.min(100, Math.round((overview.totalBalance / Math.max(1, overview.totalIncome)) * 100)),
  );
  const savingsBarPct = Math.max(0, Math.min(100, overview.savingsRatePct));

  const topSlice = (pieView === "spend" ? spendPieSlices : walletPieSlices)[0];
  const avgDailyLast7 = Math.round(
    pulse7Days.reduce((sum, p) => sum + p.amount, 0) / Math.max(1, pulse7Days.length),
  );
  const paceRatioPct = Math.max(
    8,
    Math.min(100, Math.round((avgDailyLast7 / Math.max(1, overview.dailySafeSpend)) * 100)),
  );
  const avgTxnAmount =
    state.expenses.length > 0
      ? Math.round(
          state.expenses.reduce((sum, e) => sum + e.amount, 0) / state.expenses.length,
        )
      : 0;
  const focusedIdx = Math.max(
    0,
    state.expenses.findIndex((e) => e.id === focusedActivityId),
  );

  return (
    <div className="space-y-6">
      {/* Slim Non-Destructive Sample Data Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-5 py-3">
        <div className="text-xs sm:text-sm text-slate-700">
          {isDemoMode ? (
            <>
              <strong className="font-semibold text-teal-800">Sample data active</strong>
              <span className="mx-2 text-slate-300">·</span>
              <span>
                Previewing 6 weeks of transactions across all sections. Your real ledger stays untouched.
              </span>
            </>
          ) : (
            <>
              <strong className="font-semibold text-slate-900">Preview with sample data</strong>
              <span className="mx-2 text-slate-300">·</span>
              <span>Test 6 weeks of realistic activity across charts and reports anytime.</span>
            </>
          )}
        </div>
        <button
          type="button"
          onClick={onToggleDemo}
          className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
            isDemoMode
              ? "bg-slate-950 text-white hover:bg-slate-800"
              : "border border-slate-300 text-slate-800 hover:border-slate-950"
          }`}
        >
          {isDemoMode ? "Exit sample data" : "Try with demo data"}
        </button>
      </div>

      {/* Band 1: The Verdict Row (4-Column Core KPIs — Every Number Earns Its Place) */}
      <section
        aria-label="Key monthly metrics"
        className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-slate-200 rounded-2xl border border-slate-200 bg-white overflow-visible"
      >
        {/* Cell 1: Focal Matte-Obsidian Balance Anchor */}
        <FinHoverPeek
          targetId="kpi-balance"
          targetTitle="Total balance"
          className="h-full"
        >
          <div className="h-full p-5 bg-[#0d1110] text-white flex flex-col justify-between gap-3 rounded-t-2xl sm:rounded-tr-none sm:rounded-tl-2xl lg:rounded-l-2xl">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-slate-300">Total balance</span>
              <span className="text-[11px] font-semibold text-teal-400 tabular-nums">
                <AnimatedInt value={remainingPct} suffix="% left" />
              </span>
            </div>
            <div className="text-2xl font-bold text-white tabular-nums tracking-tight" style={{ fontFamily: "var(--font-display)" }}>
              <AnimatedMoney value={overview.totalBalance} hideBalance={hide} />
            </div>
            <div className="space-y-1.5">
              <div className="h-1.5 w-full rounded-full bg-white/15 overflow-hidden">
                <div
                  className="h-full rounded-full bg-teal-400 transition-[width] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]"
                  style={{ width: `${remainingPct}%` }}
                />
              </div>
              <div className="text-xs text-slate-300 tabular-nums">
                Safe pace <AnimatedMoney value={overview.dailySafeSpend} hideBalance={hide} />/day ·{" "}
                {overview.daysLeft}d left
              </div>
            </div>
          </div>
        </FinHoverPeek>

        {/* Cell 2: Monthly Expense + 7-Day Spend Sparkline */}
        <FinHoverPeek targetId="kpi-expense" targetTitle="Monthly expense" className="h-full">
          <div className="h-full p-5 flex flex-col justify-between gap-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-slate-500">Monthly expense</span>
              <span className="text-[11px] text-slate-400 tabular-nums">7d pulse</span>
            </div>
            <div className="flex items-end justify-between gap-3">
              <div className="text-2xl font-bold text-slate-950 tabular-nums tracking-tight" style={{ fontFamily: "var(--font-display)" }}>
                <AnimatedMoney value={overview.monthlyExpense} hideBalance={hide} />
              </div>
              <MicroSparkline points={pulse7Days} />
            </div>
            <div className="text-xs text-slate-500 tabular-nums">
              <AnimatedInt value={overview.expenseOfIncomePct} suffix="%" className="font-semibold text-slate-700" /> of{" "}
              <AnimatedMoney value={overview.totalIncome} hideBalance={hide} /> income
            </div>
          </div>
        </FinHoverPeek>

        {/* Cell 3: Savings + Ratio Track */}
        <FinHoverPeek targetId="kpi-savings" targetTitle="Savings" className="h-full">
          <div className="h-full p-5 flex flex-col justify-between gap-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-slate-500">Savings</span>
              <button
                type="button"
                onClick={() => setShowPoolEditor((v) => !v)}
                aria-expanded={showPoolEditor}
                aria-label="Adjust allowance and extra income"
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-teal-700 hover:text-teal-900 whitespace-nowrap"
              >
                <SlidersHorizontal size={11} />
                Edit pool
              </button>
            </div>
            <div className="text-2xl font-bold text-teal-700 tabular-nums tracking-tight" style={{ fontFamily: "var(--font-display)" }}>
              <AnimatedMoney value={overview.savings} hideBalance={hide} />
            </div>
            <div className="space-y-1.5">
              <div className="relative h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
                <div
                  className="h-full rounded-full bg-teal-600 transition-[width] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]"
                  style={{ width: `${savingsBarPct}%` }}
                />
              </div>
              <div className="text-xs text-slate-500">
                <AnimatedInt
                  value={overview.savingsRatePct}
                  suffix="%"
                  className="font-semibold text-slate-700 tabular-nums mr-1"
                />
                vs allowance + extra income
              </div>
            </div>
          </div>
        </FinHoverPeek>

        {/* Cell 4: Financial IQ + 5-Pillar Micro Bar Signature */}
        <FinHoverPeek targetId="kpi-iq" targetTitle="Financial IQ" className="h-full">
          <button
            type="button"
            onClick={onOpenIQ}
            className="h-full w-full p-5 flex flex-col justify-between gap-3 text-left hover:bg-slate-50/80 transition-colors rounded-b-2xl sm:rounded-bl-none sm:rounded-br-2xl lg:rounded-r-2xl"
          >
            <div className="flex items-center justify-between gap-2 w-full">
              <span className="text-xs font-medium text-slate-500">Financial IQ</span>
              <span className="text-xs font-semibold text-teal-700 inline-flex items-center gap-1 whitespace-nowrap">
                Breakdown <ArrowRight size={11} />
              </span>
            </div>
            <div className="flex items-end justify-between gap-3 w-full">
              <div className="flex items-baseline gap-1 tabular-nums" style={{ fontFamily: "var(--font-display)" }}>
                <span className="text-2xl font-bold text-slate-950">
                  <AnimatedInt value={iq.score} />
                </span>
                <span className="text-sm text-slate-400 font-medium">/100</span>
              </div>
              <PillarMiniSignature values={iqPillarValues} />
            </div>
            <div className="text-xs text-slate-500">
              {iq.riskLevel} risk · 5-pillar score
            </div>
          </button>
        </FinHoverPeek>
      </section>

      {/* Inline Allowance, Extra Income & Reset Day Controls */}
      {showPoolEditor && (
        <section
          aria-label="Allowance and extra income controls"
          className="rounded-2xl border border-slate-200 bg-white p-5 grid grid-cols-1 sm:grid-cols-3 gap-4"
        >
          <label className="block space-y-1">
            <span className="text-xs font-medium text-slate-600">Monthly allowance / stipend (₹)</span>
            <input
              type="number"
              min={1000}
              step={500}
              value={state.profile.monthlyPool}
              onChange={(e) => {
                const v = Number(e.target.value);
                if (Number.isFinite(v) && v >= 1000) onUpdateAllowance({ monthlyPool: Math.round(v) });
              }}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-semibold tabular-nums text-slate-900 focus:border-slate-900 focus:outline-none"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-xs font-medium text-slate-600">Extra income this month (₹)</span>
            <input
              type="number"
              min={0}
              step={250}
              value={state.profile.extraIncome}
              onChange={(e) => {
                const v = Number(e.target.value);
                if (Number.isFinite(v) && v >= 0) onUpdateAllowance({ extraIncome: Math.round(v) });
              }}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-semibold tabular-nums text-slate-900 focus:border-slate-900 focus:outline-none"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-xs font-medium text-slate-600">Allowance reset day</span>
            <select
              value={state.profile.resetDay}
              onChange={(e) => onUpdateAllowance({ resetDay: Number(e.target.value) })}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900 bg-white focus:border-slate-900 focus:outline-none"
            >
              {RESET_DAY_OPTIONS.map((d) => (
                <option key={d} value={d}>
                  {formatOrdinalDay(d)} of every month
                </option>
              ))}
            </select>
          </label>
        </section>
      )}

      {/* Band 2: Cashflow & Budget Health Ceiling (Purposeful 8/4 Split) */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch" aria-label="Cashflow and budget health">
        <FinHoverPeek
          targetId="chart-cashflow"
          targetTitle="Monthly spend vs. savings"
          className="lg:col-span-8 h-full"
        >
          <article className="h-full rounded-2xl border border-slate-200 bg-white p-6 flex flex-col justify-between gap-4">
            <div className="flex flex-wrap items-end justify-between gap-2">
              <div>
                <p className="text-xs font-medium text-slate-500">Cashflow trend</p>
                <h2 className="text-lg font-semibold text-slate-950 tracking-tight">
                  Monthly spend vs. savings
                </h2>
              </div>
              <button
                type="button"
                onClick={() => onNavigateTab("analytics")}
                className="text-xs font-semibold text-teal-700 hover:text-teal-900 inline-flex items-center gap-1 whitespace-nowrap"
              >
                Analytics &amp; reports <ArrowRight size={11} />
              </button>
            </div>
            <CashflowChart data={cashflow12} hideBalance={hide} />
          </article>
        </FinHoverPeek>

        <FinHoverPeek
          targetId="card-budget-health"
          targetTitle="Budget health ceiling"
          className="lg:col-span-4 h-full"
        >
          <article className="h-full rounded-2xl border border-slate-200 bg-white p-6 flex flex-col justify-between gap-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-xs font-medium text-slate-500">Budget health</p>
                <h2 className="text-lg font-semibold text-slate-950 tracking-tight">
                  Monthly ceiling
                </h2>
              </div>
              <span className="text-[11px] font-medium text-slate-500 tabular-nums">
                {categories.length} caps
              </span>
            </div>

            <BudgetHealthRing
              usedPct={overview.budgetUsedPct}
              label={overview.budgetHealthLabel}
              spent={overview.monthlyExpense}
              limit={overview.totalBudgetLimit}
              hideBalance={hide}
            />

            <div className="space-y-2 pt-3 border-t border-slate-100">
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-500">7d daily avg vs safe pace</span>
                <span className="font-semibold text-slate-900 tabular-nums">
                  <AnimatedMoney value={avgDailyLast7} hideBalance={hide} durationMs={320} /> /{" "}
                  <AnimatedMoney value={overview.dailySafeSpend} hideBalance={hide} durationMs={320} />
                </span>
              </div>
              <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
                <div
                  className={`h-full rounded-full transition-[width] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                    avgDailyLast7 > overview.dailySafeSpend ? "bg-amber-600" : "bg-teal-600"
                  }`}
                  style={{ width: `${paceRatioPct}%` }}
                />
              </div>
              <div className="flex items-center justify-between pt-1">
                <button
                  type="button"
                  onClick={() => onNavigateTab("wallet")}
                  className="text-xs font-semibold text-slate-700 hover:text-slate-950 inline-flex items-center gap-1 whitespace-nowrap"
                >
                  Category budgets <ArrowRight size={11} />
                </button>
                <button
                  type="button"
                  onClick={() => onNavigateTab("finances")}
                  className="text-xs font-semibold text-teal-700 hover:text-teal-900 inline-flex items-center gap-1 whitespace-nowrap"
                >
                  Choice check <ArrowRight size={11} />
                </button>
              </div>
            </div>
          </article>
        </FinHoverPeek>
      </section>

      {/* Band 3: Rupee Split (6 cols) + Scroll-Focus Recent Activity Ledger (6 cols) */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch" aria-label="Breakdown and recent activity">
        <FinHoverPeek
          targetId="card-pie-breakdown"
          targetTitle={pieView === "spend" ? "Category spend pie" : "Wallet mix pie"}
          className="lg:col-span-6 h-full"
        >
          <article className="h-full rounded-2xl border border-slate-200 bg-white p-6 flex flex-col justify-between gap-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-xs font-medium text-slate-500">
                  One-glance breakdown
                  {topSlice ? (
                    <>
                      <span className="mx-1.5 text-slate-300">·</span>
                      <span className="text-slate-700">
                        Top: {topSlice.label} ({topSlice.pct}%)
                      </span>
                    </>
                  ) : null}
                </p>
                <h2 className="text-lg font-semibold text-slate-950 tracking-tight">
                  {pieView === "spend" ? "Where your rupees went" : "How your wallet is split"}
                </h2>
              </div>
              <div className="inline-flex items-center p-1 rounded-xl bg-slate-100 border border-slate-200/80">
                <button
                  type="button"
                  aria-pressed={pieView === "spend"}
                  onClick={() => setPieView("spend")}
                  className={`px-3 py-1 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                    pieView === "spend"
                      ? "bg-white text-slate-950 shadow-2xs"
                      : "text-slate-600 hover:text-slate-950"
                  }`}
                >
                  Category spend
                </button>
                <button
                  type="button"
                  aria-pressed={pieView === "wallet"}
                  onClick={() => setPieView("wallet")}
                  className={`px-3 py-1 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                    pieView === "wallet"
                      ? "bg-white text-slate-950 shadow-2xs"
                      : "text-slate-600 hover:text-slate-950"
                  }`}
                >
                  Wallet mix
                </button>
              </div>
            </div>

            <InteractivePieChart
              key={pieView}
              slices={pieView === "spend" ? spendPieSlices : walletPieSlices}
              totalLabel={pieView === "spend" ? "Monthly spend" : "Total wallet"}
              emptyMessage={
                pieView === "spend"
                  ? "Log an expense this month to populate your spending pie chart."
                  : "Add funds in Wallet to view your allocation pie chart."
              }
              hideBalance={hide}
            />
          </article>
        </FinHoverPeek>

        {/* Scroll-Focus Recent Activity Ledger: scrolling highlights ONLY the item in front of you */}
        <FinHoverPeek
          targetId="card-recent-activity"
          targetTitle="Recent activity ledger"
          className="lg:col-span-6 h-full"
        >
          <section
            className="h-full rounded-2xl border border-slate-200 bg-white flex flex-col overflow-hidden"
            aria-labelledby="recent-activity-heading"
          >
            <div className="px-6 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 id="recent-activity-heading" className="text-base font-semibold text-slate-950">
                  Recent activity
                </h2>
                <p className="text-xs text-slate-500 tabular-nums">
                  {state.expenses.length} {state.expenses.length === 1 ? "entry" : "entries"}
                  {avgTxnAmount > 0 ? ` · Avg ${formatMoneyDisplay(avgTxnAmount, hide)}/txn` : ""}
                  {state.expenses.length > 1 ? ` · Focus ${focusedIdx + 1}/${state.expenses.length}` : ""}
                </p>
              </div>

              <div className="flex items-center gap-1.5">
                {state.expenses.length > 1 && (
                  <div className="inline-flex items-center rounded-xl border border-slate-200 bg-slate-50 p-0.5 mr-1">
                    <button
                      type="button"
                      onClick={() => focusActivityAt(focusedIdx - 1)}
                      disabled={focusedIdx <= 0}
                      aria-label="Scroll to previous transaction"
                      className="p-1.5 rounded-lg text-slate-600 hover:bg-white hover:text-slate-950 disabled:opacity-35"
                    >
                      <ChevronUp size={13} />
                    </button>
                    <button
                      type="button"
                      onClick={() => focusActivityAt(focusedIdx + 1)}
                      disabled={focusedIdx >= state.expenses.length - 1}
                      aria-label="Scroll to next transaction"
                      className="p-1.5 rounded-lg text-slate-600 hover:bg-white hover:text-slate-950 disabled:opacity-35"
                    >
                      <ChevronDown size={13} />
                    </button>
                  </div>
                )}
                <button
                  type="button"
                  onClick={onOpenAddExpense}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-950 text-white text-xs font-semibold hover:bg-slate-800 whitespace-nowrap"
                >
                  <Plus size={13} /> Add
                </button>
              </div>
            </div>

            {state.expenses.length === 0 ? (
              <div className="flex-1 p-10 flex flex-col items-center justify-center text-center space-y-3">
                <p className="text-sm text-slate-600">
                  No expenses logged yet. Add your first expense to start tracking.
                </p>
                <button
                  type="button"
                  onClick={onOpenAddExpense}
                  className="px-4 py-2 rounded-xl bg-slate-950 text-white text-xs font-semibold"
                >
                  Log first expense
                </button>
              </div>
            ) : (
              <div className="relative flex-1 flex flex-col justify-between">
                {/* Scrollable Drum-Focus Viewport */}
                <div className="relative">
                  {/* Top & bottom subtle depth fade overlays */}
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-x-0 top-0 h-10 bg-gradient-to-b from-white via-white/75 to-transparent z-10"
                  />
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-x-0 bottom-0 h-10 bg-gradient-to-t from-white via-white/75 to-transparent z-10"
                  />

                  <div
                    ref={activityViewportRef}
                    onScroll={handleActivityScroll}
                    role="list"
                    aria-label="Recent transactions"
                    data-testid="recent-activity-list"
                    data-focused-activity-id={focusedActivityId ?? ""}
                    className="relative h-[276px] overflow-y-auto snap-y snap-mandatory px-4 py-[96px] space-y-2 scroll-smooth"
                  >
                    {state.expenses.map((exp, idx) => {
                      const cat = state.budgets.find((b) => b.id === exp.categoryId);
                      const isFocused = focusedActivityId === exp.id;

                      return (
                        <div
                          key={exp.id}
                          ref={(node) => {
                            activityRowRefs.current[exp.id] = node;
                          }}
                          role="listitem"
                          tabIndex={0}
                          data-activity-row={exp.id}
                          data-activity-state={isFocused ? "focused" : "receded"}
                          onClick={() => focusActivityAt(idx)}
                          onFocus={() => focusActivityAt(idx)}
                          onKeyDown={(e) => {
                            if (e.key === "ArrowDown") {
                              e.preventDefault();
                              focusActivityAt(idx + 1);
                            } else if (e.key === "ArrowUp") {
                              e.preventDefault();
                              focusActivityAt(idx - 1);
                            }
                          }}
                          className={`snap-center cursor-pointer rounded-2xl border px-4 py-3 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 transition-[transform,opacity,background-color,border-color,box-shadow] duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] motion-reduce:transform-none ${
                            isFocused
                              ? "relative z-20 bg-[#0d1110] text-white border-teal-400/50 scale-[1.015] opacity-100 shadow-[0_18px_36px_-14px_rgba(11,14,13,0.45)]"
                              : "bg-slate-50/70 text-slate-700 border-slate-200/70 opacity-45 scale-[0.985] hover:opacity-75"
                          }`}
                        >
                          <div className="min-w-0 flex items-center gap-3">
                            <span
                              className={`h-8 w-8 rounded-xl flex items-center justify-center shrink-0 transition-colors ${
                                isFocused
                                  ? "bg-teal-400/20 text-teal-300"
                                  : "bg-white text-slate-500 border border-slate-200/80"
                              }`}
                            >
                              <DashboardGlyph name={cat?.icon ?? "layers"} size={14} />
                            </span>
                            <div className="min-w-0">
                              <div
                                className={`text-sm font-semibold truncate ${
                                  isFocused ? "text-white" : "text-slate-900"
                                }`}
                              >
                                {exp.title}
                              </div>
                              <div
                                className={`text-[11px] flex items-center gap-1.5 truncate ${
                                  isFocused ? "text-slate-300" : "text-slate-500"
                                }`}
                              >
                                <span>{cat ? cat.name : exp.categoryId}</span>
                                <span aria-hidden="true">·</span>
                                <span>{exp.paymentMode}</span>
                                <span aria-hidden="true">·</span>
                                <span className="tabular-nums">{exp.date}</span>
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            <span
                              className={`text-sm font-bold tabular-nums whitespace-nowrap ${
                                isFocused ? "text-teal-300" : "text-slate-900"
                              }`}
                              style={{ fontFamily: "var(--font-display)" }}
                            >
                              {formatMoneyDisplay(exp.amount, hide)}
                            </span>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onDeleteExpense(exp.id);
                              }}
                              aria-label={`Delete ${exp.title}`}
                              className={`p-1.5 rounded-lg transition-colors ${
                                isFocused
                                  ? "text-slate-400 hover:text-red-300 hover:bg-white/10"
                                  : "text-slate-400 hover:text-red-600 hover:bg-red-50"
                              }`}
                            >
                              <Trash2 size={13} />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Clean Scroll Footer Hint */}
                <div className="px-6 py-2.5 border-t border-slate-100 bg-slate-50/50 flex items-center justify-between text-[11px] text-slate-500">
                  <span>Scroll list to highlight the transaction in front of you</span>
                  <button
                    type="button"
                    onClick={() => onNavigateTab("analytics")}
                    className="font-semibold text-teal-700 hover:text-teal-900 inline-flex items-center gap-1 whitespace-nowrap"
                  >
                    Inspect full trends <ArrowRight size={11} />
                  </button>
                </div>
              </div>
            )}
          </section>
        </FinHoverPeek>
      </section>
    </div>
  );
}
