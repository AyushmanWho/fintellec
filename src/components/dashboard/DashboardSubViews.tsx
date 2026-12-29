import { useEffect, useMemo, useState } from "react";
import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowRight,
  Check,
  Download,
  Lock,
  LogIn,
  LogOut,
  Plus,
  RotateCcw,
  Shield,
  Trash2,
  TrendingUp,
} from "lucide-react";
import { FinLogo, FinOrb } from "../ai/FinOrb";
import { FinHoverPeek } from "../ai/FinAmbient";
import { formatINR, formatOrdinalDay, getDaysUntilReset, RESET_DAY_OPTIONS } from "../../lib/studentFinance";
import { buildAnalyticsCsv, buildMonthlyReportHtml } from "../../lib/analyticsExport";
import {
  AVATAR_STYLES,
  PROFESSIONS,
  SIP_DURATIONS,
  SIP_PROFILES,
  computeAnalytics,
  computeLast7DaysPulse,
  computeMonthlyReport,
  computePaymentModeBreakdown,
  computeSIPProjection,
  evaluateChoiceImpact,
  formatMoneyDisplay,
  type AchievementItem,
  type AnalyticsWindow,
  type AvatarStyle,
  type CategorySpendRow,
  type ChoicePace,
  type DashboardState,
  type FinancialIQResult,
  type OverviewMetrics,
  type Profession,
  type ProfileCompletionItem,
  type WalletBucket,
} from "../../lib/dashboardEngine";
import {
  AnalyticsTrendChart,
  CategoryMiniRing,
  CategoryShareDonut,
  PaymentModeBar,
  SipGrowthChart,
  SpentVsBudgetBars,
  WeeklyPulseBars,
} from "./DashboardCharts";
import { MonthlyReportSheet } from "./MonthlyReportSheet";
import { DashboardGlyph } from "./DashboardIcons";
import { AnimatedDecimal, AnimatedInt, AnimatedMoney } from "./DashboardMotion";

/* ============================================================================
   1. UNIFIED ANALYTICS & MONTHLY REPORT VIEW
   ============================================================================ */
export function AnalyticsView({
  state,
  initialMode = "analytics",
  aiInsight,
  aiLoading,
  aiError,
  onGenerateAI,
  aiReport,
  reportLoading,
  reportError,
  onGenerateReport,
}: {
  state: DashboardState;
  initialMode?: "analytics" | "report";
  aiInsight: { headline: string; tips: string[] } | null;
  aiLoading: boolean;
  aiError: string;
  onGenerateAI: (windowType: AnalyticsWindow, categoryId: string) => void;
  aiReport: { headline: string; tips: string[] } | null;
  reportLoading: boolean;
  reportError: string;
  onGenerateReport: () => void;
}) {
  const [sectionMode, setSectionMode] = useState<"analytics" | "report">(initialMode);
  const [windowType, setWindowType] = useState<AnalyticsWindow>("monthly");
  const [categoryId, setCategoryId] = useState<string>("all");
  const [exportNotice, setExportNotice] = useState<string>("");
  const hide = state.profile.hideBalance;

  useEffect(() => {
    setSectionMode(initialMode);
  }, [initialMode]);

  const data = computeAnalytics(state, windowType, categoryId);
  const report = computeMonthlyReport(state);
  const paymentModes = useMemo(() => computePaymentModeBreakdown(state.expenses), [state.expenses]);
  const pulse7Days = useMemo(() => computeLast7DaysPulse(state.expenses), [state.expenses]);

  const activeCatName =
    categoryId === "all"
      ? "All categories"
      : state.budgets.find((b) => b.id === categoryId)?.name ?? "Category";

  const busiestWeekday = data.dayOfWeek.reduce(
    (best, cur) => (cur.amount > best.amount ? cur : best),
    data.dayOfWeek[0] ?? { day: "—", amount: 0, intensity: 0 },
  );

  const recs = aiReport && aiReport.tips.length > 0 ? aiReport.tips : report.recommendations;

  const triggerBlobDownload = (filename: string, content: string, mimeType: string, notice: string) => {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    setExportNotice(notice);
    window.setTimeout(() => setExportNotice(""), 2600);
  };

  const handleDownloadCsv = () => {
    const filteredExpenses =
      categoryId === "all"
        ? state.expenses
        : state.expenses.filter((e) => e.categoryId === categoryId);
    const csv = buildAnalyticsCsv({
      title: `${report.monthTitle} · ${activeCatName}`,
      windowLabel: windowType,
      categoryLabel: activeCatName,
      analytics: data,
      expenses: filteredExpenses,
      categories: data.spentVsBudget,
    });
    const safeSlug = activeCatName.toLowerCase().replace(/[^a-z0-9]+/g, "-");
    triggerBlobDownload(
      `fintellec-${windowType}-${safeSlug}.csv`,
      csv,
      "text/csv;charset=utf-8",
      "CSV exported",
    );
  };

  const handleDownloadReport = () => {
    const aiSummaryText =
      aiReport && aiReport.headline
        ? `${aiReport.headline}${aiReport.tips[0] ? ` ${aiReport.tips[0]}` : ""}`
        : undefined;
    const html = buildMonthlyReportHtml({
      state,
      report,
      recommendations: recs,
      categoryId,
      aiInsightText: aiSummaryText,
    });
    const safeMonth = report.monthTitle.toLowerCase().replace(/[^a-z0-9]+/g, "-");
    triggerBlobDownload(
      `fintellec-report-${safeMonth}.html`,
      html,
      "text/html;charset=utf-8",
      "Monthly report downloaded",
    );
  };

  return (
    <div className="space-y-6">
      {/* Unified Header with Segmented Switch + Exports */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-slate-500">
            Spending summary · {report.monthTitle}
          </p>
          <h2 className="text-2xl font-semibold text-slate-950 tracking-tight">
            Analytics &amp; reports
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div
            className="inline-flex items-center gap-1 p-1 bg-white border border-slate-200 rounded-xl"
            role="tablist"
            aria-label="Analytics and report views"
          >
            <button
              type="button"
              role="tab"
              aria-selected={sectionMode === "analytics"}
              onClick={() => setSectionMode("analytics")}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                sectionMode === "analytics"
                  ? "bg-slate-950 text-white"
                  : "text-slate-600 hover:text-slate-950"
              }`}
            >
              Live Analytics
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={sectionMode === "report"}
              onClick={() => setSectionMode("report")}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                sectionMode === "report"
                  ? "bg-slate-950 text-white"
                  : "text-slate-600 hover:text-slate-950"
              }`}
            >
              Monthly Report
            </button>
          </div>

          {sectionMode === "analytics" ? (
            <>
              <div className="inline-flex items-center gap-1 p-1 bg-white border border-slate-200 rounded-xl">
                {(["daily", "weekly", "monthly", "yearly"] as const).map((w) => (
                  <button
                    key={w}
                    type="button"
                    onClick={() => setWindowType(w)}
                    aria-pressed={windowType === w}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold capitalize transition-colors whitespace-nowrap ${
                      windowType === w
                        ? "bg-slate-950 text-white"
                        : "text-slate-600 hover:text-slate-950"
                    }`}
                  >
                    {w}
                  </button>
                ))}
              </div>

              <div className="inline-flex items-center gap-1.5">
                <button
                  type="button"
                  data-testid="analytics-download-csv"
                  onClick={handleDownloadCsv}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-900 hover:border-slate-950 transition-colors whitespace-nowrap"
                >
                  <Download size={13} className="text-slate-600" />
                  <span>Export CSV</span>
                </button>
                <button
                  type="button"
                  data-testid="analytics-download-report"
                  onClick={handleDownloadReport}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-900 hover:border-teal-700 hover:text-teal-800 transition-colors whitespace-nowrap"
                >
                  <Download size={13} className="text-teal-700" />
                  <span>Monthly Report</span>
                </button>
              </div>
            </>
          ) : (
            <button
              type="button"
              onClick={onGenerateReport}
              disabled={reportLoading}
              aria-label="Generate FIN monthly report"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-950 text-white text-xs font-semibold hover:bg-slate-800 disabled:opacity-50 whitespace-nowrap"
            >
              {reportLoading ? (
                <FinOrb size={18} variant="bare" speaking label="FIN preparing" />
              ) : (
                <FinLogo size={18} label="FIN logo" />
              )}
              <span>{reportLoading ? "FIN preparing..." : "FIN Report"}</span>
            </button>
          )}

          {exportNotice && (
            <span
              role="status"
              data-testid="analytics-export-status"
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-teal-700 pl-1"
            >
              <Check size={12} /> {exportNotice}
            </span>
          )}
        </div>
      </div>

      {sectionMode === "analytics" ? (
        <div key="mode-analytics" className="space-y-6 dash-tab-enter">
          {/* Category Scope Bar (Lucide icons — zero emojis) */}
          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            <button
              type="button"
              onClick={() => setCategoryId("all")}
              aria-pressed={categoryId === "all"}
              className={`px-3.5 py-2 rounded-xl border text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                categoryId === "all"
                  ? "bg-slate-950 text-white border-slate-950"
                  : "bg-white text-slate-700 border-slate-200 hover:border-slate-400"
              }`}
            >
              All categories
            </button>
            {state.budgets.map((b) => (
              <button
                key={b.id}
                type="button"
                onClick={() => setCategoryId(b.id)}
                aria-pressed={categoryId === b.id}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                  categoryId === b.id
                    ? "bg-slate-950 text-white border-slate-950"
                    : "bg-white text-slate-700 border-slate-200 hover:border-slate-400"
                }`}
              >
                <DashboardGlyph
                  name={b.icon}
                  size={13}
                  className={categoryId === b.id ? "text-teal-300" : "text-slate-500"}
                />
                <span>{b.name}</span>
              </button>
            ))}
          </div>

          {/* Intentional 4-Stat Analytics Summary Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-slate-200 rounded-2xl border border-slate-200 bg-white overflow-hidden">
            <div className="p-5">
              <div className="text-[11px] font-medium text-slate-500">Total spent ({windowType})</div>
              <div className="font-mono text-2xl font-semibold text-slate-950 tabular-nums mt-1">
                <AnimatedMoney value={data.totalSpent} hideBalance={hide} durationMs={360} />
              </div>
              <div className="text-[11px] text-slate-500 mt-1 font-mono tabular-nums">
                {data.comparedToPreviousPct === null
                  ? "First period"
                  : `${data.comparedToPreviousPct > 0 ? "+" : ""}${data.comparedToPreviousPct}% vs previous period`}
              </div>
            </div>
            <div className="p-5">
              <div className="text-[11px] font-medium text-slate-500">Average spending</div>
              <div className="font-mono text-2xl font-semibold text-slate-950 tabular-nums mt-1">
                <AnimatedMoney value={data.averageSpend} hideBalance={hide} durationMs={360} />
              </div>
              <div className="text-[11px] text-slate-500 mt-1">
                Dashed line on chart
              </div>
            </div>
            <div className="p-5">
              <div className="text-[11px] font-medium text-slate-500">Budget left</div>
              <div className="font-mono text-2xl font-semibold text-teal-700 tabular-nums mt-1">
                <AnimatedMoney value={data.remainingBudget} hideBalance={hide} durationMs={360} />
              </div>
              <div className="text-[11px] text-slate-500 mt-1 font-mono tabular-nums">
                <AnimatedInt value={data.budgetUsagePct} suffix="% used" durationMs={360} />
              </div>
            </div>
            <div className="p-5">
              <div className="text-[11px] font-medium text-slate-500">Highest spend day</div>
              <div className="font-mono text-lg font-semibold text-slate-950 tabular-nums mt-1.5 truncate">
                {hide ? "₹••••" : data.highestSpendingDay}
              </div>
              <div className="text-[11px] text-slate-500 mt-1">
                Biggest spending day
              </div>
            </div>
          </div>

          {/* Trend & Category Share Charts */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
            <FinHoverPeek
              targetId="chart-analytics-trend"
              targetTitle={`${activeCatName} ${windowType} trend`}
              className="lg:col-span-7 h-full"
            >
              <article className="h-full rounded-2xl border border-slate-200 bg-white p-6 flex flex-col justify-between gap-3">
                <h3 className="text-base font-semibold text-slate-950">
                  {activeCatName} — <span className="capitalize">{windowType}</span> trend
                </h3>
                <AnalyticsTrendChart series={data.series} hideBalance={hide} />
              </article>
            </FinHoverPeek>

            <FinHoverPeek
              targetId="card-category-share"
              targetTitle="Spending by category"
              className="lg:col-span-5 h-full"
            >
              <article className="h-full rounded-2xl border border-slate-200 bg-white p-6 flex flex-col justify-between gap-3">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-base font-semibold text-slate-950">Spending by category</h3>
                  <span className="font-mono text-[11px] text-slate-400 tabular-nums">
                    {data.categoryShares.length} active
                  </span>
                </div>
                <CategoryShareDonut shares={data.categoryShares} hideBalance={hide} />
              </article>
            </FinHoverPeek>
          </div>

          {/* Redistributed from Dashboard: Last 7 Days + How You Paid */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
            <FinHoverPeek
              targetId="chart-weekly-pulse"
              targetTitle="Last 7 days"
              className="lg:col-span-6 h-full"
            >
              <article className="h-full rounded-2xl border border-slate-200 bg-white p-6 flex flex-col justify-between gap-4">
                <WeeklyPulseBars points={pulse7Days} hideBalance={hide} />
              </article>
            </FinHoverPeek>

            <FinHoverPeek
              targetId="card-payment-channels"
              targetTitle="How you paid"
              className="lg:col-span-6 h-full"
            >
              <article className="h-full rounded-2xl border border-slate-200 bg-white p-6 flex flex-col justify-between gap-4">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-950 text-sm">How you paid</span>
                  <span className="font-mono text-slate-500 tabular-nums">
                    {paymentModes.reduce((s, m) => s + m.count, 0)} payments
                  </span>
                </div>
                <PaymentModeBar modes={paymentModes} hideBalance={hide} />
              </article>
            </FinHoverPeek>
          </div>

          {/* Budget vs. Spent + Spending by Weekday */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
            <FinHoverPeek
              targetId="card-spent-vs-budget"
              targetTitle="Budget vs. spent"
              className="lg:col-span-6 h-full"
            >
              <article className="h-full rounded-2xl border border-slate-200 bg-white p-6 flex flex-col justify-between gap-4">
                <div>
                  <p className="text-xs text-slate-500">Budget check</p>
                  <h3 className="text-base font-semibold text-slate-950">Category budgets</h3>
                </div>
                <SpentVsBudgetBars rows={data.spentVsBudget} hideBalance={hide} />
              </article>
            </FinHoverPeek>

            <FinHoverPeek
              targetId="card-day-heatmap"
              targetTitle="Spending by weekday"
              className="lg:col-span-6 h-full"
            >
              <article className="h-full rounded-2xl border border-slate-200 bg-white p-6 flex flex-col justify-between gap-5">
              <div className="space-y-4">
                <div className="flex items-end justify-between gap-2">
                  <div>
                    <p className="text-xs text-slate-500">By weekday</p>
                    <h3 className="text-base font-semibold text-slate-950">Spending by weekday</h3>
                  </div>
                  {busiestWeekday.amount > 0 && (
                    <span className="font-mono text-[11px] text-slate-500 tabular-nums">
                      Peak: <strong className="text-slate-900">{busiestWeekday.day}</strong> ·{" "}
                      {formatMoneyDisplay(busiestWeekday.amount, hide)}
                    </span>
                  )}
                </div>
                <div className="grid grid-cols-7 gap-2">
                  {data.dayOfWeek.map((d) => (
                    <div
                      key={d.day}
                      className="rounded-xl border border-slate-200 p-2.5 text-center space-y-1.5 transition-colors"
                      style={{
                        backgroundColor:
                          d.intensity > 0
                            ? `rgba(13, 148, 136, ${Math.min(0.85, 0.1 + d.intensity * 0.55)})`
                            : "#f8fafc",
                      }}
                    >
                      <div
                        className={`font-mono text-[11px] font-semibold ${
                          d.intensity > 0.55 ? "text-white" : "text-slate-700"
                        }`}
                      >
                        {d.day}
                      </div>
                      <div
                        className={`font-mono text-[11px] tabular-nums ${
                          d.intensity > 0.55 ? "text-white font-semibold" : "text-slate-900"
                        }`}
                      >
                        {hide ? "••" : formatINR(d.amount)}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="pt-4 border-t border-slate-100 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-800">FIN analytics insight</span>
                  <button
                    type="button"
                    onClick={() => onGenerateAI(windowType, categoryId)}
                    disabled={aiLoading}
                    aria-label="Ask FIN analytics insight"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-900 hover:border-slate-950 disabled:opacity-50 whitespace-nowrap"
                  >
                    {aiLoading ? (
                      <FinOrb size={16} variant="obsidian" speaking label="FIN analysing" />
                    ) : (
                      <FinLogo size={16} label="FIN logo" />
                    )}
                    <span>{aiLoading ? "FIN analysing..." : "FIN"}</span>
                  </button>
                </div>
                {aiError && <p className="text-xs text-red-600">{aiError}</p>}
                <p className="text-xs text-slate-600 leading-relaxed">
                  {aiInsight
                    ? `${aiInsight.headline} ${aiInsight.tips[0] ?? ""}`
                    : data.totalSpent > 0
                      ? `You spent ${formatMoneyDisplay(data.totalSpent, hide)} in this period with ${formatMoneyDisplay(data.remainingBudget, hide)} left in your monthly budget.`
                      : `No ${activeCatName.toLowerCase()} expenses added for this period yet.`}
                </p>
              </div>
            </article>
            </FinHoverPeek>
          </div>
        </div>
      ) : (
        /* Executive Monthly Expense Report Format */
        <div key="mode-report" className="dash-tab-enter">
          <MonthlyReportSheet
            state={state}
            categoryId={categoryId}
            onChangeCategoryId={setCategoryId}
            aiReport={aiReport}
            reportError={reportError}
            onDownloadReport={(scopeId, aiSummaryText) => {
              const html = buildMonthlyReportHtml({
                state,
                report,
                recommendations: recs,
                categoryId: scopeId,
                aiInsightText: aiSummaryText,
              });
              const safeMonth = report.monthTitle.toLowerCase().replace(/[^a-z0-9]+/g, "-");
              triggerBlobDownload(
                `fintellec-report-${safeMonth}.html`,
                html,
                "text/html;charset=utf-8",
                "Monthly report downloaded",
              );
            }}
          />
        </div>
      )}
    </div>
  );
}

/* ============================================================================
   2. WALLET & CATEGORY BUDGETS VIEW (4 Buckets, Proportion Strip, Category Caps, PIN)
   ============================================================================ */
const BUCKET_LABELS: Record<WalletBucket, string> = {
  available: "Available",
  savings: "Savings",
  investment: "Investment",
  goalsReserve: "Goal Savings",
};

const BUCKET_COLORS: Record<WalletBucket, string> = {
  available: "#0f172a",
  savings: "#0d9488",
  investment: "#14b8a6",
  goalsReserve: "#64748b",
};

export function WalletView({
  state,
  categories,
  pinUnlocked,
  onOpenPinSetup,
  onRequireUnlock,
  onOpenAddBudget,
  onAddFunds,
  onMoveFunds,
}: {
  state: DashboardState;
  categories: CategorySpendRow[];
  pinUnlocked: boolean;
  onOpenPinSetup: () => void;
  onRequireUnlock: (afterUnlock: () => void) => void;
  onOpenAddBudget: () => void;
  onAddFunds: (amount: number, bucket: WalletBucket, note: string) => void;
  onMoveFunds: (from: WalletBucket, to: WalletBucket, amount: number, note: string) => string | null;
}) {
  const hide = state.profile.hideBalance;
  const hasPin = Boolean(state.wallet.pinHash);
  const totalWallet =
    state.wallet.available +
    state.wallet.savings +
    state.wallet.investment +
    state.wallet.goalsReserve;

  const bucketItems = (
    [
      { key: "available", val: state.wallet.available, desc: "Ready to spend" },
      { key: "savings", val: state.wallet.savings, desc: "Protected monthly savings" },
      { key: "investment", val: state.wallet.investment, desc: "Invested in SIPs & funds" },
      { key: "goalsReserve", val: state.wallet.goalsReserve, desc: "Set aside for goals" },
    ] as const
  ).map((b) => ({
    ...b,
    pct: totalWallet > 0 ? Math.round((b.val / totalWallet) * 100) : 0,
  }));

  const totalCatSpent = categories.reduce((s, r) => s + r.spent, 0);
  const totalCatCap = categories.reduce((s, r) => s + r.budget.limit, 0);

  const [actionMode, setActionMode] = useState<"add" | "move">("add");
  const [amount, setAmount] = useState("");
  const [fromBucket, setFromBucket] = useState<WalletBucket>("available");
  const [toBucket, setToBucket] = useState<WalletBucket>("savings");
  const [note, setNote] = useState("");
  const [formError, setFormError] = useState("");
  const [hoveredCatId, setHoveredCatId] = useState<string | null>(null);
  const [pinnedCatId, setPinnedCatId] = useState<string | null>(null);
  const [focusedBucket, setFocusedBucket] = useState<WalletBucket>("available");

  const daysLeft = getDaysUntilReset(state.profile.resetDay);
  const monthPacePct = Math.max(8, Math.min(95, Math.round(((30 - Math.min(29, daysLeft)) / 30) * 100)));

  const expensesByCat = useMemo(() => {
    const map = new Map<
      string,
      Array<{ id: string; title: string; amount: number; date: string; paymentMode: string }>
    >();
    for (const exp of state.expenses) {
      const list = map.get(exp.categoryId);
      const entry = {
        id: exp.id,
        title: exp.title,
        amount: exp.amount,
        date: exp.date,
        paymentMode: exp.paymentMode,
      };
      if (list) {
        list.push(entry);
      } else {
        map.set(exp.categoryId, [entry]);
      }
    }
    return map;
  }, [state.expenses]);

  const executeWalletAction = (e: React.FormEvent) => {
    e.preventDefault();
    const num = Math.round(Number(amount));
    if (!Number.isFinite(num) || num <= 0) {
      setFormError("Enter a valid rupee amount greater than ₹0.");
      return;
    }
    if (actionMode === "move" && fromBucket === toBucket) {
      setFormError("Choose two different buckets to transfer between.");
      return;
    }

    const runAction = () => {
      if (actionMode === "add") {
        onAddFunds(num, toBucket, note.trim() || `Added funds to ${BUCKET_LABELS[toBucket]}`);
        setAmount("");
        setNote("");
        setFormError("");
      } else {
        const err = onMoveFunds(
          fromBucket,
          toBucket,
          num,
          note.trim() || `Moved ${BUCKET_LABELS[fromBucket]} → ${BUCKET_LABELS[toBucket]}`,
        );
        if (err) {
          setFormError(err);
        } else {
          setAmount("");
          setNote("");
          setFormError("");
        }
      }
    };

    if (hasPin && !pinUnlocked) {
      onRequireUnlock(runAction);
    } else {
      runAction();
    }
  };

  const selectedBucketObj = bucketItems.find((b) => b.key === focusedBucket) ?? bucketItems[0];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-slate-500">Your money &amp; category budgets</p>
          <h2 className="text-2xl font-semibold text-slate-950 tracking-tight">Wallet &amp; budgets</h2>
        </div>
        <button
          type="button"
          onClick={onOpenPinSetup}
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-xs font-semibold text-slate-900 hover:border-slate-950 whitespace-nowrap"
        >
          <Lock size={13} />
          {hasPin
            ? pinUnlocked
              ? "PIN Unlocked · Change PIN"
              : "PIN Active · Manage PIN"
            : "Set up 4-digit Wallet PIN"}
        </button>
      </div>

      {/* Focal Pocket Wallet Element + 4-Bucket Breakdown */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* Left: Tactile Stitched Obsidian Wallet Element (No Alerts, Interactive Tabs) */}
        <div
          data-testid="wallet-card-showcase"
          className="lg:col-span-5 relative flex flex-col justify-between rounded-[24px] bg-gradient-to-br from-[#0f172a] via-[#132220] to-[#0a0d0c] text-white p-6 shadow-[0_24px_48px_-24px_rgba(15,23,42,0.55)] border border-white/10 overflow-hidden"
        >
          {/* Subtle stitched inner pocket rim */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-2.5 rounded-[18px] border border-dashed border-white/15"
          />

          <div className="relative z-10 space-y-4">
            {/* Peeking bucket tabs along wallet top */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
              {bucketItems.map((b) => {
                const active = focusedBucket === b.key;
                return (
                  <button
                    key={b.key}
                    type="button"
                    onClick={() => {
                      setFocusedBucket(b.key);
                      setToBucket(b.key);
                    }}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-all whitespace-nowrap ${
                      active
                        ? "bg-teal-400 text-slate-950 shadow-xs"
                        : "bg-white/10 text-slate-200 hover:bg-white/20"
                    }`}
                  >
                    {BUCKET_LABELS[b.key]}
                  </button>
                );
              })}
            </div>

            <div className="pt-1">
              <div className="text-[11px] font-medium uppercase tracking-[0.14em] text-teal-300/90">
                Fintellec Pocket Wallet
              </div>
              <div className="mt-1.5 font-mono text-3xl sm:text-[34px] font-bold tracking-tight text-white tabular-nums">
                <AnimatedMoney value={totalWallet} hideBalance={hide} />
              </div>
              <div className="mt-1 text-xs text-slate-300 font-mono tabular-nums">
                {BUCKET_LABELS[selectedBucketObj.key]}:{" "}
                <strong className="text-white">
                  {formatMoneyDisplay(selectedBucketObj.val, hide)}
                </strong>{" "}
                ({selectedBucketObj.pct}%)
              </div>
            </div>
          </div>

          <div className="relative z-10 pt-5 mt-5 border-t border-white/10 flex items-center justify-between gap-3 text-xs">
            <div className="min-w-0">
              <div className="text-[10px] uppercase tracking-wider text-slate-400">Holder</div>
              <div className="font-semibold text-white truncate">{state.profile.displayName}</div>
            </div>
            <div className="text-right shrink-0">
              <div className="text-[10px] uppercase tracking-wider text-slate-400">Shield</div>
              <div className="inline-flex items-center gap-1 text-teal-300 font-semibold">
                <Lock size={11} />
                <span>{hasPin ? (pinUnlocked ? "Unlocked" : "PIN Locked") : "Open"}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Right: 4-Bucket Proportion Strip + Interactive Bucket Tiles */}
        <div className="lg:col-span-7 rounded-2xl border border-slate-200 bg-white flex flex-col justify-between overflow-visible">
          <div className="p-5 sm:p-6 border-b border-slate-200 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="text-xs font-medium text-slate-500">Money split</div>
                <div className="text-sm font-semibold text-slate-950 mt-0.5">
                  Click any card to add or move money
                </div>
              </div>
              <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl">
                <button
                  type="button"
                  onClick={() => {
                    setActionMode("add");
                    setFormError("");
                  }}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap ${
                    actionMode === "add" ? "bg-white text-slate-950 shadow-xs" : "text-slate-600"
                  }`}
                >
                  <ArrowDownLeft size={13} /> Add funds
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setActionMode("move");
                    setFormError("");
                  }}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap ${
                    actionMode === "move" ? "bg-white text-slate-950 shadow-xs" : "text-slate-600"
                  }`}
                >
                  <ArrowLeftRight size={13} /> Move funds
                </button>
              </div>
            </div>

            {totalWallet > 0 && (
              <div className="space-y-2">
                <div
                  className="h-2.5 w-full rounded-full bg-slate-100 overflow-hidden flex gap-0.5"
                  role="img"
                  aria-label="Wallet bucket proportion bar"
                >
                  {bucketItems
                    .filter((b) => b.val > 0)
                    .map((b) => (
                      <div
                        key={b.key}
                        style={{
                          width: `${Math.max(4, b.pct)}%`,
                          backgroundColor: BUCKET_COLORS[b.key],
                        }}
                        className="h-full first:rounded-l-full last:rounded-r-full transition-[width] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]"
                      />
                    ))}
                </div>
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-slate-500 font-mono tabular-nums">
                  {bucketItems.map((b) => (
                    <span key={b.key} className="inline-flex items-center gap-1.5">
                      <span
                        className="h-2 w-2 rounded-xs shrink-0"
                        style={{ backgroundColor: BUCKET_COLORS[b.key] }}
                        aria-hidden="true"
                      />
                      <span className="font-sans text-slate-600">{BUCKET_LABELS[b.key]}</span>
                      <strong className="text-slate-900">{b.pct}%</strong>
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-slate-200">
            {bucketItems.map((b) => {
              const selected = focusedBucket === b.key;
              return (
                <FinHoverPeek
                  key={b.key}
                  targetId={`bucket-${b.key}`}
                  targetTitle={`${BUCKET_LABELS[b.key]} bucket`}
                  extraValue={b.val}
                  extraLabel={`${b.pct}% of wallet`}
                >
                  <button
                    type="button"
                    onClick={() => {
                      setFocusedBucket(b.key);
                      setToBucket(b.key);
                    }}
                    className={`w-full h-full text-left p-4 space-y-1 transition-colors ${
                      selected ? "bg-teal-50/50" : "hover:bg-slate-50/70"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-xs font-medium text-slate-500">
                      <span>{BUCKET_LABELS[b.key]}</span>
                      <span className="font-mono text-[11px] text-slate-400 tabular-nums">{b.pct}%</span>
                    </div>
                    <div className="font-mono text-lg font-semibold text-slate-950 tabular-nums">
                      <AnimatedMoney value={b.val} hideBalance={hide} />
                    </div>
                    <div className="text-[11px] text-slate-500 leading-snug">{b.desc}</div>
                  </button>
                </FinHoverPeek>
              );
            })}
          </div>
        </div>
      </section>

      {/* Dynamic Category Budgets */}
      <section className="space-y-4" aria-labelledby="wallet-cat-budgets-heading">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-slate-500 font-mono tabular-nums">
              {categories.length} budgets · {formatMoneyDisplay(totalCatSpent, hide)} /{" "}
              {formatMoneyDisplay(totalCatCap, hide)} spent · hover any card for details
            </p>
            <h3
              id="wallet-cat-budgets-heading"
              className="text-lg font-semibold text-slate-950 tracking-tight"
            >
              Category budgets
            </h3>
          </div>
          <button
            type="button"
            onClick={onOpenAddBudget}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-xs font-semibold text-slate-900 hover:border-slate-950 whitespace-nowrap"
          >
            <Plus size={13} /> Add Budget
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {categories.map((row) => {
            const barWidth = Math.min(100, row.usedPct);
            const barColor =
              row.status === "Over"
                ? "bg-red-600"
                : row.status === "Watch"
                  ? "bg-amber-500"
                  : "bg-teal-600";
            const isFlipped = hoveredCatId === row.budget.id || pinnedCatId === row.budget.id;
            const dailyAllowanceLeft = Math.round(row.left / Math.max(1, daysLeft));
            const catExpenses = expensesByCat.get(row.budget.id) ?? [];
            const recentCatExpenses = catExpenses.slice(0, 2);
            const shareOfSpendPct =
              totalCatSpent > 0 ? Math.round((row.spent / totalCatSpent) * 100) : 0;
            const paceDiff = row.usedPct - monthPacePct;
            const paceLabel =
              row.status === "Over"
                ? "Over monthly limit"
                : paceDiff > 12
                  ? "Spending fast this month"
                  : "Right on track";

            return (
              <FinHoverPeek
                key={row.budget.id}
                targetId={`cat-${row.budget.id}`}
                targetTitle={`${row.budget.name} budget`}
                extraValue={row.left}
                extraLabel={`${row.usedPct}% used (${row.status})`}
              >
                <article
                  data-testid={`budget-card-${row.budget.id}`}
                  data-dynamic-hovered={isFlipped ? "true" : "false"}
                  data-flipped={isFlipped ? "true" : "false"}
                  tabIndex={0}
                  aria-label={`${row.budget.name} budget card — hover or press Enter to flip details`}
                  onMouseEnter={() => setHoveredCatId(row.budget.id)}
                  onMouseLeave={() => setHoveredCatId((cur) => (cur === row.budget.id ? null : cur))}
                  onFocus={() => setHoveredCatId(row.budget.id)}
                  onBlur={() => setHoveredCatId((cur) => (cur === row.budget.id ? null : cur))}
                  onClick={() =>
                    setPinnedCatId((cur) => (cur === row.budget.id ? null : row.budget.id))
                  }
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      setPinnedCatId((cur) => (cur === row.budget.id ? null : row.budget.id));
                    }
                  }}
                  className={`cat-flip-stage h-[248px] cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-teal-500 rounded-2xl ${
                    isFlipped ? "is-flipped" : ""
                  }`}
                >
                  <div className="cat-flip-inner">
                    {/* Front Face: At-a-glance Limit & Balance */}
                    <div
                      aria-hidden={isFlipped}
                      className="cat-flip-face cat-flip-front rounded-2xl border border-slate-200 bg-white p-5 flex flex-col justify-between"
                    >
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span className="h-9 w-9 rounded-xl bg-slate-100 text-slate-700 flex items-center justify-center shrink-0">
                            <DashboardGlyph name={row.budget.icon} size={16} />
                          </span>
                          <div className="min-w-0">
                            <h4 className="text-base font-semibold text-slate-950 truncate">
                              {row.budget.name}
                            </h4>
                            <p className="text-xs text-slate-500 font-mono tabular-nums">
                              Limit {formatMoneyDisplay(row.budget.limit, hide)} ·{" "}
                              <span
                                className={`font-sans font-semibold ${
                                  row.status === "Over"
                                    ? "text-red-600"
                                    : row.status === "Watch"
                                      ? "text-amber-700"
                                      : "text-teal-700"
                                }`}
                              >
                                {row.status}
                              </span>
                            </p>
                          </div>
                        </div>
                        <CategoryMiniRing usedPct={row.usedPct} status={row.status} />
                      </div>

                      <div className="grid grid-cols-2 gap-3 pt-1">
                        <div>
                          <div className="text-[11px] text-slate-500">Spent</div>
                          <div className="font-mono text-base font-semibold text-slate-950 tabular-nums">
                            <AnimatedMoney value={row.spent} hideBalance={hide} />
                          </div>
                        </div>
                        <div>
                          <div className="text-[11px] text-slate-500">Left</div>
                          <div className="font-mono text-base font-semibold text-teal-700 tabular-nums">
                            <AnimatedMoney value={row.left} hideBalance={hide} />
                          </div>
                        </div>
                      </div>

                      <div className="space-y-2">
                        <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                          <div
                            className={`h-full rounded-full ${barColor} transition-[width] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]`}
                            style={{ width: `${barWidth}%` }}
                          />
                        </div>
                        <p className="text-xs text-slate-500 truncate">{row.headroomMessage}</p>
                      </div>
                    </div>

                    {/* Back Face: Flipped Category Deep Breakdown */}
                    <div
                      data-testid={`budget-card-dynamic-${row.budget.id}`}
                      aria-hidden={!isFlipped}
                      className="cat-flip-face cat-flip-back rounded-2xl border border-teal-500/35 bg-[#0c1312] text-white p-5 flex flex-col justify-between shadow-[0_18px_36px_-18px_rgba(15,23,42,0.55)]"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span className="h-8 w-8 rounded-lg bg-[#14e2a8]/15 border border-[#14e2a8]/30 text-[#14e2a8] flex items-center justify-center shrink-0">
                            <DashboardGlyph name={row.budget.icon} size={15} />
                          </span>
                          <div className="min-w-0">
                            <h4 className="text-sm font-semibold text-white truncate">
                              {row.budget.name} details
                            </h4>
                            <p className="text-[11px] font-mono tabular-nums text-[#8ca09a]">
                              {row.usedPct}% used · {shareOfSpendPct}% of total spend
                            </p>
                          </div>
                        </div>
                        <span className="font-mono text-xs font-semibold tabular-nums text-[#14e2a8] shrink-0">
                          {formatMoneyDisplay(dailyAllowanceLeft, hide)}/day
                        </span>
                      </div>

                      {/* Month Pace Gauge */}
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="font-medium text-[#14e2a8]">{paceLabel}</span>
                          <span className="font-mono tabular-nums text-[#8ca09a]">
                            {daysLeft}d left · {monthPacePct}% of month
                          </span>
                        </div>
                        <div className="relative h-2 rounded-full bg-white/10 overflow-visible">
                          <div
                            className={`h-full rounded-full ${
                              row.status === "Over"
                                ? "bg-red-400"
                                : row.status === "Watch"
                                  ? "bg-amber-400"
                                  : "bg-[#14e2a8]"
                            }`}
                            style={{ width: `${barWidth}%` }}
                          />
                          <span
                            title={`Month progress (${monthPacePct}%)`}
                            aria-hidden="true"
                            style={{ left: `${monthPacePct}%` }}
                            className="absolute -top-0.5 -bottom-0.5 w-0.5 rounded-full bg-white"
                          />
                        </div>
                      </div>

                      {/* Recent Transactions Inside This Category */}
                      <div className="pt-2 border-t border-white/10 space-y-1.5">
                        <div className="flex items-center justify-between text-[11px] text-[#8ca09a]">
                          <span>Recent entries ({catExpenses.length})</span>
                          <span className="font-mono tabular-nums text-white/85">
                            Left {formatMoneyDisplay(row.left, hide)}
                          </span>
                        </div>
                        {recentCatExpenses.length === 0 ? (
                          <p className="text-[11px] text-slate-400">
                            No expenses logged in {row.budget.name} yet.
                          </p>
                        ) : (
                          <ul className="space-y-1">
                            {recentCatExpenses.map((tx) => (
                              <li
                                key={tx.id}
                                className="flex items-center justify-between gap-2 text-[11.5px]"
                              >
                                <span className="truncate text-slate-200">
                                  {tx.title}{" "}
                                  <span className="text-[#798b85]">· {tx.paymentMode}</span>
                                </span>
                                <span className="font-mono font-semibold text-white tabular-nums shrink-0">
                                  {formatMoneyDisplay(tx.amount, hide)}
                                </span>
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>
                    </div>
                  </div>
                </article>
              </FinHoverPeek>
            );
          })}
        </div>
      </section>

      {/* Add / Move Form */}
      <form
        onSubmit={executeWalletAction}
        className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4"
      >
        <h3 className="text-base font-semibold text-slate-950">
          {actionMode === "add" ? "Add money to wallet" : "Move money"}
        </h3>
        <div
          className={`grid grid-cols-1 gap-3 ${
            actionMode === "add"
              ? "sm:grid-cols-[1fr_1fr_1.3fr_auto] sm:items-end"
              : "sm:grid-cols-4"
          }`}
        >
          {actionMode === "move" && (
            <label className="block space-y-1">
              <span className="text-xs font-medium text-slate-600">From</span>
              <select
                value={fromBucket}
                onChange={(e) => setFromBucket(e.target.value as WalletBucket)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm bg-white"
              >
                {Object.entries(BUCKET_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </label>
          )}
          <label className="block space-y-1">
            <span className="text-xs font-medium text-slate-600">
              {actionMode === "add" ? "Add to" : "To"}
            </span>
            <select
              value={toBucket}
              onChange={(e) => setToBucket(e.target.value as WalletBucket)}
              className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm bg-white"
            >
              {Object.entries(BUCKET_LABELS).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </label>
          <label className="block space-y-1">
            <span className="text-xs font-medium text-slate-600">Amount (₹)</span>
            <input
              type="number"
              min={1}
              value={amount}
              onChange={(e) => {
                setAmount(e.target.value);
                setFormError("");
              }}
              placeholder="2000"
              className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm font-mono tabular-nums"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-xs font-medium text-slate-600">Note</span>
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Optional note"
              className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm"
            />
          </label>
          {actionMode === "add" && (
            <button
              type="submit"
              className="px-5 py-2.5 rounded-xl bg-slate-950 text-white text-xs font-semibold hover:bg-slate-800 whitespace-nowrap h-[42px]"
            >
              Add money
            </button>
          )}
        </div>
        {formError && (
          <p className="text-xs font-medium text-red-600" role="alert">
            {formError}
          </p>
        )}
        {actionMode === "move" && (
          <div className="flex items-center justify-end">
            <button
              type="submit"
              className="px-5 py-2.5 rounded-xl bg-slate-950 text-white text-xs font-semibold hover:bg-slate-800 whitespace-nowrap"
            >
              Move money
            </button>
          </div>
        )}
      </form>

      {/* Wallet Transfer History */}
      <section className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-semibold text-slate-950">Wallet history</h3>
            <p className="text-xs text-slate-500">Last 30 transfers</p>
          </div>
          <span className="font-mono text-xs text-slate-400 tabular-nums">
            {state.movements.length} saved
          </span>
        </div>
        {state.movements.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            No transfers yet. Add money or save for a goal to see your history.
          </div>
        ) : (
          <ul className="divide-y divide-slate-100">
            {state.movements.slice(0, 30).map((m) => (
              <li key={m.id} className="px-6 py-3.5 flex items-center justify-between gap-4 text-sm">
                <div className="min-w-0">
                  <div className="font-medium text-slate-950 truncate">{m.note}</div>
                  <div className="text-xs text-slate-500">
                    {m.fromBucket === "external" ? "External" : BUCKET_LABELS[m.fromBucket]} →{" "}
                    {BUCKET_LABELS[m.toBucket]} · {m.date}
                  </div>
                </div>
                <div className="font-mono font-semibold text-teal-700 tabular-nums shrink-0">
                  +{formatMoneyDisplay(m.amount, hide)}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

/* ============================================================================
   3. GOALS & 5-SECOND CHOICE CHECK VIEW
   ============================================================================ */
const CHOICE_PRESETS = [
  { id: "anc", title: "Noise-cancelling headphones", cost: 9000 },
  { id: "goa", title: "Weekend trip out of town", cost: 6000 },
  { id: "cohort", title: "Creative coding cohort", cost: 4500 },
] as const;

export function GoalsView({
  state,
  overview,
  aiTips,
  aiLoading,
  aiError,
  onContributeGoal,
  onCreateGoal,
  onDeleteGoal,
  onCommitChoice,
  onGenerateAI,
  hideHeader = false,
  sectionScope = "both",
}: {
  state: DashboardState;
  overview: OverviewMetrics;
  aiTips: string[] | null;
  aiLoading: boolean;
  aiError: string;
  onContributeGoal: (goalId: string, amount: number) => void;
  onCreateGoal: (payload: { title: string; subtitle: string; target: number; targetDate: string }) => void;
  onDeleteGoal: (goalId: string) => void;
  onCommitChoice: (payload: { title: string; amount: number; pace: ChoicePace; goalId: string }) => void;
  onGenerateAI: () => void;
  hideHeader?: boolean;
  sectionScope?: "goals" | "choice" | "both";
}) {
  const hide = state.profile.hideBalance;
  const [showCreate, setShowCreate] = useState(false);
  const [title, setTitle] = useState("");
  const [subtitle, setSubtitle] = useState("");
  const [target, setTarget] = useState("");
  const [targetDate, setTargetDate] = useState("");
  const [err, setErr] = useState("");

  // 5-second Choice Check (naturally lives with Goals!)
  const [choiceTitle, setChoiceTitle] = useState<string>(CHOICE_PRESETS[0].title);
  const [choiceCost, setChoiceCost] = useState<string>(String(CHOICE_PRESETS[0].cost));
  const [choicePace, setChoicePace] = useState<ChoicePace>("split");
  const [choiceGoalId, setChoiceGoalId] = useState<string>(state.goals[0]?.id ?? "");

  const numericChoiceCost = Math.max(0, Number(choiceCost) || 0);
  const activeGoal = state.goals.find((g) => g.id === choiceGoalId) ?? state.goals[0];
  const choiceImpact = evaluateChoiceImpact({
    title: choiceTitle,
    cost: numericChoiceCost,
    pace: choicePace,
    breathingRoom: overview.totalBalance,
    daysLeft: overview.daysLeft,
    affectedGoal: activeGoal?.title ?? "your savings goal",
  });

  // Aggregate Goals Progress micro-element
  const totalSavedAll = state.goals.reduce((s, g) => s + g.saved, 0);
  const totalTargetAll = state.goals.reduce((s, g) => s + g.target, 0);
  const aggregatePct =
    totalTargetAll > 0 ? Math.min(100, Math.round((totalSavedAll / totalTargetAll) * 100)) : 0;
  const fundedVaults = state.goals.filter((g) => g.saved >= g.target && g.target > 0).length;

  const afterBalancePct =
    overview.totalBalance > 0
      ? Math.max(0, Math.min(100, Math.round((choiceImpact.remainingAfterChoice / overview.totalBalance) * 100)))
      : 0;

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const num = Math.round(Number(target));
    if (!title.trim()) {
      setErr("Enter a goal name.");
      return;
    }
    if (!Number.isFinite(num) || num < 500) {
      setErr("Enter a target amount of at least ₹500.");
      return;
    }
    onCreateGoal({
      title: title.trim(),
      subtitle: subtitle.trim() || "Personal savings goal",
      target: num,
      targetDate: targetDate || "",
    });
    setTitle("");
    setSubtitle("");
    setTarget("");
    setTargetDate("");
    setErr("");
    setShowCreate(false);
  };

  const showGoals = sectionScope === "goals" || sectionScope === "both";
  const showChoice = sectionScope === "choice" || sectionScope === "both";

  return (
    <div className="space-y-6">
      {showGoals && (
        <>
          <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          {hideHeader ? (
            <>
              <p className="text-[11px] font-medium text-slate-500">Your targets</p>
              <h3 className="text-lg font-semibold text-slate-950 tracking-tight">Savings Goals</h3>
            </>
          ) : (
            <>
              <p className="text-xs font-medium text-slate-500">Plan your future</p>
              <h2 className="text-2xl font-semibold text-slate-950 tracking-tight">Savings Goals</h2>
            </>
          )}
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onGenerateAI}
            disabled={aiLoading}
            aria-label="Check goal tips with FIN"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-900 hover:border-slate-950 disabled:opacity-50 whitespace-nowrap"
          >
            {aiLoading ? (
              <FinOrb size={18} variant="obsidian" speaking label="FIN checking goals" />
            ) : (
              <FinLogo size={18} label="FIN logo" />
            )}
            <span>{aiLoading ? "FIN checking..." : "FIN Tips"}</span>
          </button>
          <button
            type="button"
            onClick={() => setShowCreate((v) => !v)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-950 text-white text-xs font-semibold hover:bg-slate-800 whitespace-nowrap"
          >
            <Plus size={13} /> {showCreate ? "Close" : "New goal"}
          </button>
        </div>
      </div>

      {/* Micro-element: Overall Goal Progress Strip */}
      {state.goals.length > 0 && (
        <section className="rounded-2xl border border-slate-200 bg-white px-6 py-4 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-medium text-slate-700">
              Overall goal progress · {fundedVaults}/{state.goals.length} reached
            </span>
            <span className="font-mono tabular-nums text-slate-600">
              <strong className="text-slate-950">
                <AnimatedMoney value={totalSavedAll} hideBalance={hide} />
              </strong>{" "}
              of <AnimatedMoney value={totalTargetAll} hideBalance={hide} /> ·{" "}
              <strong className="text-teal-700">
                <AnimatedInt value={aggregatePct} suffix="%" />
              </strong>
            </span>
          </div>
          <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
            <div
              className="h-full rounded-full bg-teal-600 transition-[width] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]"
              style={{ width: `${aggregatePct}%` }}
            />
          </div>
        </section>
      )}

      {(aiTips || aiError) && (
        <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-2">
          <div className="text-xs font-semibold text-teal-700">Goal pace recommendations</div>
          {aiError && <p className="text-xs text-red-600">{aiError}</p>}
          {aiTips && (
            <ul className="space-y-1.5 text-sm text-slate-700">
              {aiTips.map((t, i) => (
                <li key={i}>• {t}</li>
              ))}
            </ul>
          )}
        </div>
      )}

      {showCreate && (
        <form
          onSubmit={handleCreate}
          className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4"
        >
          <h3 className="text-base font-semibold text-slate-950">Create savings goal</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <input
              type="text"
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                setErr("");
              }}
              placeholder="Goal title (e.g. New phone)"
              aria-label="Goal title"
              className="rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
            />
            <input
              type="text"
              value={subtitle}
              onChange={(e) => setSubtitle(e.target.value)}
              placeholder="Short note"
              aria-label="Goal note"
              className="rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
            />
            <input
              type="number"
              min={500}
              step={500}
              value={target}
              onChange={(e) => {
                setTarget(e.target.value);
                setErr("");
              }}
              placeholder="Target ₹ (e.g. 40000)"
              aria-label="Goal target in rupees"
              className="rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm font-mono tabular-nums"
            />
            <input
              type="date"
              value={targetDate}
              onChange={(e) => setTargetDate(e.target.value)}
              aria-label="Target date"
              className="rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm font-mono"
            />
          </div>
          {err && (
            <p className="text-xs font-medium text-red-600" role="alert">
              {err}
            </p>
          )}
          <div className="flex justify-end">
            <button
              type="submit"
              className="px-5 py-2 rounded-xl bg-slate-950 text-white text-xs font-semibold hover:bg-slate-800"
            >
              Create goal
            </button>
          </div>
        </form>
      )}

      {state.goals.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center space-y-3">
          <p className="text-sm text-slate-600">
            Create your first savings goal to track pace and contribution suggestions.
          </p>
          <button
            type="button"
            onClick={() => setShowCreate(true)}
            className="px-4 py-2 rounded-xl bg-slate-950 text-white text-xs font-semibold"
          >
            Create goal
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {state.goals.map((g) => {
            const pct = Math.min(100, Math.round((g.saved / Math.max(1, g.target)) * 100));
            const remaining = Math.max(0, g.target - g.saved);
            const reached = remaining === 0;
            const suggestedMonthly = Math.max(500, Math.round(remaining / 4));
            const estMonths = remaining > 0 ? Math.max(1, Math.ceil(remaining / suggestedMonthly)) : 0;
            return (
              <FinHoverPeek
                key={g.id}
                targetId={`goal-${g.id}`}
                targetTitle={g.title}
                extraValue={remaining}
                extraLabel={`${pct}% funded`}
                badgePosition="bottom-right"
              >
                <article
                  className="h-full rounded-2xl border border-slate-200 bg-white p-5 flex flex-col justify-between space-y-4"
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-xs text-slate-500 truncate">{g.subtitle}</p>
                        <h3 className="text-base font-semibold text-slate-950 mt-0.5 truncate">
                          {g.title}
                        </h3>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <span className="font-mono text-xs font-semibold text-teal-700 tabular-nums">
                          {reached ? "Reached" : `${pct}%`}
                        </span>
                        <button
                          type="button"
                          onClick={() => onDeleteGoal(g.id)}
                          aria-label={`Delete ${g.title}`}
                          className="p-1 rounded-md text-slate-400 hover:text-red-600"
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </div>

                    <div className="font-mono text-sm tabular-nums">
                      <strong className="text-lg text-slate-950">
                        <AnimatedMoney value={g.saved} hideBalance={hide} />
                      </strong>{" "}
                      <span className="text-slate-500">of {formatMoneyDisplay(g.target, hide)}</span>
                    </div>

                    <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-teal-600 transition-[width] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]"
                        style={{ width: `${pct}%` }}
                      />
                    </div>

                    <p className="text-xs text-slate-500">
                      {reached
                        ? "Goal funded — unlock the Goal Getter milestone."
                        : `~${estMonths} mo at ${formatMoneyDisplay(suggestedMonthly, hide)}/mo${
                            g.targetDate ? ` · Target ${g.targetDate}` : ""
                          }`}
                    </p>
                  </div>

                  <div className="grid grid-cols-2 gap-2 pt-1">
                    <button
                      type="button"
                      disabled={reached}
                      onClick={() => onContributeGoal(g.id, 500)}
                      className="inline-flex items-center justify-center gap-1 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-900 hover:border-slate-950 disabled:opacity-40"
                    >
                      <TrendingUp size={12} /> +₹500
                    </button>
                    <button
                      type="button"
                      disabled={reached}
                      onClick={() => onContributeGoal(g.id, 1000)}
                      className="inline-flex items-center justify-center gap-1 py-2 rounded-xl bg-slate-950 text-white text-xs font-semibold hover:bg-slate-800 disabled:opacity-40"
                    >
                      +₹1,000
                    </button>
                  </div>
                </article>
              </FinHoverPeek>
            );
          })}
        </div>
      )}
        </>
      )}

      {/* Quick Purchase Check */}
      {showChoice && (
        <FinHoverPeek targetId="card-choice-check" targetTitle="Check before you buy">
          <section className="rounded-2xl border border-slate-200 bg-white p-6 space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <p className="text-xs font-medium text-slate-500">Before you buy</p>
            <h3 className="text-lg font-semibold text-slate-950 tracking-tight">
              Check <em className="editorial-serif text-xl font-normal">before you buy</em>
            </h3>
          </div>
          <span className="font-mono text-xs text-slate-500 tabular-nums">
            Available balance: <strong className="text-slate-950">{formatMoneyDisplay(overview.totalBalance, hide)}</strong>
          </span>
        </div>

        <div className="flex flex-wrap gap-2">
          {CHOICE_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() => {
                setChoiceTitle(preset.title);
                setChoiceCost(String(preset.cost));
              }}
              className={`px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors whitespace-nowrap ${
                choiceTitle === preset.title && Number(choiceCost) === preset.cost
                  ? "bg-slate-950 text-white border-slate-950"
                  : "bg-white text-slate-700 border-slate-200 hover:border-slate-400"
              }`}
            >
              {preset.title} · {formatINR(preset.cost)}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <input
            type="text"
            value={choiceTitle}
            onChange={(e) => setChoiceTitle(e.target.value)}
            aria-label="Planned purchase name"
            placeholder="Purchase name"
            className="rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
          />
          <input
            type="number"
            min={100}
            step={100}
            value={choiceCost}
            onChange={(e) => setChoiceCost(e.target.value)}
            aria-label="Planned purchase cost in rupees"
            placeholder="₹ Cost"
            className="rounded-xl border border-slate-200 px-3 py-2 text-sm font-mono tabular-nums text-slate-900 focus:border-slate-900 focus:outline-none"
          />
          <select
            value={activeGoal?.id ?? ""}
            onChange={(e) => setChoiceGoalId(e.target.value)}
            aria-label="Goal compared against this choice"
            className="rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900 bg-white focus:border-slate-900 focus:outline-none"
          >
            {state.goals.map((g) => (
              <option key={g.id} value={g.id}>
                vs. {g.title}
              </option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-slate-100">
          {(
            [
              { id: "now", label: `Pay now (${formatINR(numericChoiceCost)})` },
              { id: "split", label: `3 months (${formatINR(Math.round(numericChoiceCost / 3))}/mo)` },
              { id: "wait", label: "Wait 15 days (₹0)" },
            ] as const
          ).map((opt) => (
            <button
              key={opt.id}
              type="button"
              aria-pressed={choicePace === opt.id}
              onClick={() => setChoicePace(opt.id)}
              className={`py-2 px-2 rounded-lg text-xs font-semibold transition-colors truncate ${
                choicePace === opt.id
                  ? "bg-white text-slate-950 shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="text-xs text-slate-500">Balance left after buying</div>
              <div className="font-mono text-xl font-semibold text-slate-950 tabular-nums">
                <AnimatedMoney value={choiceImpact.remainingAfterChoice} hideBalance={hide} durationMs={320} />
              </div>
            </div>
            <button
              type="button"
              disabled={choicePace !== "wait" && numericChoiceCost <= 0}
              onClick={() =>
                onCommitChoice({
                  title: choiceTitle.trim() || "Planned purchase",
                  amount: choicePace === "wait" ? 500 : choiceImpact.outflowThisMonth,
                  pace: choicePace,
                  goalId: activeGoal?.id ?? "",
                })
              }
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-950 text-white text-xs font-semibold hover:bg-slate-800 disabled:opacity-40 whitespace-nowrap"
            >
              {choicePace === "wait"
                ? "Save ₹500 instead"
                : choicePace === "split"
                  ? `Log Month 1 (${formatINR(choiceImpact.outflowThisMonth)})`
                  : `Log ${formatINR(numericChoiceCost)}`}
              <ArrowRight size={12} />
            </button>
          </div>
          {/* Micro-element: Before vs After Room Track */}
          <div className="space-y-1">
            <div className="h-1.5 w-full rounded-full bg-slate-200/80 overflow-hidden">
              <div
                className={`h-full rounded-full transition-[width] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                  afterBalancePct < 30 ? "bg-amber-600" : "bg-teal-600"
                }`}
                style={{ width: `${afterBalancePct}%` }}
              />
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">{choiceImpact.verdict}</p>
          </div>
        </div>
      </section>
      </FinHoverPeek>
      )}
    </div>
  );
}

/* ============================================================================
   4. INVESTMENTS & SIP SIMULATOR VIEW
   ============================================================================ */
export function InvestmentsView({
  state,
  pinUnlocked,
  onRequireUnlock,
  onOpenPinSetup,
  onAllocateInvestment,
  hideHeader = false,
}: {
  state: DashboardState;
  pinUnlocked: boolean;
  onRequireUnlock: (afterUnlock: () => void) => void;
  onOpenPinSetup: () => void;
  onAllocateInvestment: (amount: number) => string | null;
  hideHeader?: boolean;
}) {
  const hide = state.profile.hideBalance;
  const hasPin = Boolean(state.wallet.pinHash);
  const [allocAmount, setAllocAmount] = useState("2000");
  const [allocError, setAllocError] = useState("");

  // SIP Simulator state
  const [lumpsum, setLumpsum] = useState(0);
  const [monthlySip, setMonthlySip] = useState(2000);
  const [annualReturnPct, setAnnualReturnPct] = useState(12);
  const [years, setYears] = useState(5);

  const projection = computeSIPProjection({
    lumpsum,
    monthlySip,
    annualReturnPct,
    years,
  });

  const investedSharePct =
    projection.finalValue > 0
      ? Math.max(5, Math.min(100, Math.round((projection.invested / projection.finalValue) * 100)))
      : 100;
  const gainSharePct = 100 - investedSharePct;
  const avgGainPerYear = Math.round(projection.gain / Math.max(1, years));

  const handleAllocate = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Math.round(Number(allocAmount));
    if (!Number.isFinite(amt) || amt <= 0) {
      setAllocError("Enter an allocation amount greater than ₹0.");
      return;
    }
    const run = () => {
      const err = onAllocateInvestment(amt);
      if (err) setAllocError(err);
      else setAllocError("");
    };
    if (hasPin && !pinUnlocked) {
      onRequireUnlock(run);
    } else {
      run();
    }
  };

  return (
    <div className="space-y-6">
      <div>
        {hideHeader ? (
          <>
            <p className="text-[11px] font-medium text-slate-500">Grow your wealth</p>
            <h3 className="text-lg font-semibold text-slate-950 tracking-tight">
              Investments &amp; SIP simulator
            </h3>
          </>
        ) : (
          <>
            <p className="text-xs font-medium text-slate-500">Plan your wealth</p>
            <h2 className="text-2xl font-semibold text-slate-950 tracking-tight">
              Investments &amp; SIP simulator
            </h2>
          </>
        )}
      </div>

      {/* Invest Money Card */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
        <div className="lg:col-span-5 space-y-2">
          <div className="text-xs text-slate-500">
            Total invested · {hasPin ? "PIN protected" : "No PIN set"}
          </div>
          <div className="font-mono text-3xl font-semibold text-slate-950 tabular-nums">
            <AnimatedMoney value={state.wallet.investment} hideBalance={hide} />
          </div>
          <div className="text-xs text-slate-600">
            Available in wallet:{" "}
            <strong className="font-mono tabular-nums text-slate-900">
              <AnimatedMoney value={state.wallet.available} hideBalance={hide} />
            </strong>
          </div>
          {!hasPin && (
            <button
              type="button"
              onClick={onOpenPinSetup}
              className="mt-1 inline-flex items-center gap-1.5 text-xs font-semibold text-teal-700 hover:text-teal-900"
            >
              <Lock size={12} /> Set a PIN to protect your money
            </button>
          )}
        </div>

        <form onSubmit={handleAllocate} className="lg:col-span-7 space-y-3">
          <div className="flex flex-wrap gap-2">
            {[1000, 2000, 5000, 10000].map((chip) => (
              <button
                key={chip}
                type="button"
                onClick={() => {
                  setAllocAmount(String(chip));
                  setAllocError("");
                }}
                className={`px-3 py-1.5 rounded-lg border text-xs font-mono font-semibold ${
                  Number(allocAmount) === chip
                    ? "bg-slate-950 text-white border-slate-950"
                    : "bg-white text-slate-700 border-slate-200 hover:border-slate-400"
                }`}
              >
                +{formatINR(chip)}
              </button>
            ))}
          </div>
          <div className="flex flex-col sm:flex-row gap-2.5">
            <input
              type="number"
              min={100}
              value={allocAmount}
              onChange={(e) => {
                setAllocAmount(e.target.value);
                setAllocError("");
              }}
              aria-label="Amount to invest in rupees"
              className="flex-1 rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm font-mono tabular-nums"
            />
            <button
              type="submit"
              className="px-5 py-2.5 rounded-xl bg-slate-950 text-white text-xs font-semibold hover:bg-slate-800 whitespace-nowrap"
            >
              Move to investments
            </button>
          </div>
          {allocError && (
            <p className="text-xs font-medium text-red-600" role="alert">
              {allocError}
            </p>
          )}
        </form>
      </section>

      {/* Interactive SIP Calculator */}
      <FinHoverPeek targetId="card-sip-simulator" targetTitle="SIP calculator">
        <section className="rounded-2xl border border-slate-200 bg-white p-6 grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-5 space-y-5">
          <div>
            <p className="text-xs font-medium text-teal-700">SIP calculator</p>
            <h3 className="text-lg font-semibold text-slate-950">See future growth</h3>
            <p className="text-xs text-slate-500 mt-0.5">
              See how a one-time amount plus monthly SIP grows over time.
            </p>
          </div>

          <div className="space-y-4">
            <label className="block space-y-1.5">
              <div className="flex justify-between text-xs">
                <span className="font-medium text-slate-700">One-time amount</span>
                <span className="font-mono font-semibold text-slate-950 tabular-nums">
                  {formatINR(lumpsum)}
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={200000}
                step={5000}
                value={lumpsum}
                onChange={(e) => setLumpsum(Number(e.target.value))}
                className="w-full accent-teal-700"
              />
            </label>

            <label className="block space-y-1.5">
              <div className="flex justify-between text-xs">
                <span className="font-medium text-slate-700">Monthly SIP</span>
                <span className="font-mono font-semibold text-slate-950 tabular-nums">
                  {formatINR(monthlySip)}
                </span>
              </div>
              <input
                type="range"
                min={500}
                max={50000}
                step={500}
                value={monthlySip}
                onChange={(e) => setMonthlySip(Number(e.target.value))}
                className="w-full accent-teal-700"
              />
            </label>

            <div className="space-y-2">
              <div className="flex justify-between text-xs">
                <span className="font-medium text-slate-700">Expected annual return</span>
                <span className="font-mono font-semibold text-teal-700">{annualReturnPct}%</span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                {SIP_PROFILES.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setAnnualReturnPct(p.rate)}
                    aria-pressed={annualReturnPct === p.rate}
                    className={`rounded-xl border px-3 py-2 text-left transition-colors ${
                      annualReturnPct === p.rate
                        ? "border-slate-950 bg-slate-950 text-white"
                        : "border-slate-200 bg-white text-slate-800 hover:border-slate-400"
                    }`}
                  >
                    <div className="text-xs font-semibold">
                      {p.label} · {p.rate}%
                    </div>
                    <div
                      className={`text-[11px] ${
                        annualReturnPct === p.rate ? "text-slate-300" : "text-slate-500"
                      }`}
                    >
                      {p.note}
                    </div>
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex justify-between text-xs">
                <span className="font-medium text-slate-700">Duration</span>
                <span className="font-mono font-semibold text-slate-950">{years}Y</span>
              </div>
              <div className="grid grid-cols-6 gap-1.5">
                {SIP_DURATIONS.map((y) => (
                  <button
                    key={y}
                    type="button"
                    onClick={() => setYears(y)}
                    aria-pressed={years === y}
                    className={`py-2 rounded-lg text-xs font-mono font-semibold border transition-colors ${
                      years === y
                        ? "bg-slate-950 text-white border-slate-950"
                        : "bg-white text-slate-700 border-slate-200 hover:border-slate-400"
                    }`}
                  >
                    {y}Y
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        <div className="lg:col-span-7 flex flex-col justify-between space-y-5">
          <div className="space-y-3 pb-4 border-b border-slate-100">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <div className="text-xs text-slate-500">Projected value · {years}Y</div>
                <div className="font-mono text-3xl font-semibold text-slate-950 tabular-nums mt-0.5">
                  <AnimatedMoney value={projection.finalValue} hideBalance={hide} durationMs={380} />
                </div>
                <div className="text-xs text-slate-600 font-mono tabular-nums mt-1">
                  Invested <AnimatedMoney value={projection.invested} hideBalance={hide} durationMs={380} /> ·{" "}
                  <span className="text-teal-700 font-semibold">
                    +<AnimatedMoney value={projection.gain} hideBalance={hide} durationMs={380} />
                  </span>
                </div>
              </div>
              <div className="text-right">
                <div className="text-xs text-slate-500">Multiplier</div>
                <div className="font-mono text-2xl font-semibold text-teal-700 tabular-nums">
                  <AnimatedDecimal value={projection.multiplier} decimals={2} suffix="x" durationMs={380} />
                </div>
              </div>
            </div>

            {/* Micro-element: Capital vs Compounded Gain Ratio Bar */}
            <div className="space-y-1.5">
              <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden flex gap-0.5">
                <div
                  className="h-full bg-slate-900 rounded-l-full transition-[width] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]"
                  style={{ width: `${investedSharePct}%` }}
                />
                <div
                  className="h-full bg-teal-600 rounded-r-full transition-[width] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]"
                  style={{ width: `${gainSharePct}%` }}
                />
              </div>
              <div className="flex items-center justify-between text-[11px] font-mono tabular-nums text-slate-500">
                <span>{investedSharePct}% invested</span>
                <span className="text-teal-700 font-semibold">
                  {gainSharePct}% growth · ~{formatMoneyDisplay(avgGainPerYear, hide)}/yr
                </span>
              </div>
            </div>
          </div>

          <SipGrowthChart projection={projection} hideBalance={hide} />

          <div className="grid grid-cols-4 gap-3 pt-2 border-t border-slate-100 text-xs">
            <div>
              <div className="text-slate-500">Months</div>
              <div className="font-mono font-semibold text-slate-950 tabular-nums mt-0.5">
                <AnimatedInt value={projection.months} durationMs={340} />
              </div>
            </div>
            <div>
              <div className="text-slate-500">Invested</div>
              <div className="font-mono font-semibold text-slate-950 tabular-nums mt-0.5">
                <AnimatedMoney value={projection.invested} hideBalance={hide} durationMs={380} />
              </div>
            </div>
            <div>
              <div className="text-slate-500">Est. gain</div>
              <div className="font-mono font-semibold text-teal-700 tabular-nums mt-0.5">
                +<AnimatedMoney value={projection.gain} hideBalance={hide} durationMs={380} />
              </div>
            </div>
            <div>
              <div className="text-slate-500">Final</div>
              <div className="font-mono font-semibold text-slate-950 tabular-nums mt-0.5">
                <AnimatedMoney value={projection.finalValue} hideBalance={hide} durationMs={380} />
              </div>
            </div>
          </div>

          <p className="text-xs text-slate-600 leading-relaxed">
            At {annualReturnPct}% per year over {years}Y, a monthly SIP of {formatINR(monthlySip)}
            {lumpsum > 0 ? ` + ${formatINR(lumpsum)} one-time` : ""} grows to{" "}
            <strong className="text-slate-950">{formatINR(projection.finalValue)}</strong> (
            {projection.multiplier.toFixed(2)}x on your money).
          </p>
        </div>
      </section>
      </FinHoverPeek>
    </div>
  );
}

/* ============================================================================
   5. PROFILE, SECURITY, STREAKS & ACHIEVEMENTS VIEW
   ============================================================================ */
export const CARTOON_AVATAR_META: Record<
  AvatarStyle,
  { label: string; bg: string; accent: string }
> = {
  adventurer: { label: "Explorer", bg: "#0f2e2b", accent: "#14b8a6" },
  avataaars: { label: "Scholar", bg: "#1e293b", accent: "#38bdf8" },
  bottts: { label: "FinBot", bg: "#0d2b36", accent: "#2dd4bf" },
  "fun-emoji": { label: "Cool Cat", bg: "#3b2314", accent: "#f59e0b" },
  lorelei: { label: "Dreamer", bg: "#291d38", accent: "#a78bfa" },
  micah: { label: "Beatmaker", bg: "#102824", accent: "#34d399" },
  miniavs: { label: "Panda", bg: "#1f2e2a", accent: "#5eead4" },
  notionists: { label: "Clever Fox", bg: "#1c1f24", accent: "#fb923c" },
  "open-peeps": { label: "Astro Bear", bg: "#172033", accent: "#60a5fa" },
  "pixel-art": { label: "Pixel Hero", bg: "#0d2a20", accent: "#10b981" },
};

export function StylizedAvatar({
  style,
  name,
  className = "h-14 w-14 rounded-2xl shrink-0",
}: {
  style: AvatarStyle;
  name: string;
  className?: string;
}) {
  const meta = CARTOON_AVATAR_META[style] ?? CARTOON_AVATAR_META.notionists;

  return (
    <svg
      viewBox="0 0 64 64"
      className={className}
      aria-label={`${meta.label} avatar for ${name}`}
      role="img"
    >
      <rect width="64" height="64" rx="16" fill={meta.bg} />
      <circle cx="52" cy="12" r="16" fill={meta.accent} opacity="0.22" />
      <circle cx="10" cy="56" r="14" fill={meta.accent} opacity="0.16" />

      {style === "adventurer" && (
        <g>
          {/* Hoodie Explorer */}
          <path d="M14 64c2-11 10-16 18-16s16 5 18 16H14Z" fill="#0d9488" />
          <circle cx="32" cy="34" r="13" fill="#fed7aa" />
          <path d="M18 30c0-9 6-15 14-15s14 6 14 15c-4-3-24-3-28 0Z" fill="#f97316" />
          <rect x="17" y="27" width="30" height="5" rx="2.5" fill="#fb923c" />
          <circle cx="27" cy="35" r="2" fill="#0f172a" />
          <circle cx="37" cy="35" r="2" fill="#0f172a" />
          <circle cx="24" cy="38" r="2" fill="#fb7185" opacity="0.45" />
          <circle cx="40" cy="38" r="2" fill="#fb7185" opacity="0.45" />
          <path d="M28 40c2.5 2.5 5.5 2.5 8 0" stroke="#0f172a" strokeWidth="2" strokeLinecap="round" fill="none" />
        </g>
      )}

      {style === "avataaars" && (
        <g>
          {/* Bespectacled Student Scholar */}
          <path d="M14 64c2-11 9-16 18-16s16 5 18 16H14Z" fill="#38bdf8" />
          <path d="M25 48l7 8 7-8" fill="#ffffff" />
          <circle cx="32" cy="33" r="13" fill="#fde68a" />
          <path d="M18 29c2-10 8-14 15-14 8 0 13 5 13 13-3-4-9-5-14-3-5 1-10 0-14 4Z" fill="#1e293b" />
          <rect x="21" y="30" width="9" height="7" rx="3" fill="none" stroke="#0f172a" strokeWidth="2" />
          <rect x="34" y="30" width="9" height="7" rx="3" fill="none" stroke="#0f172a" strokeWidth="2" />
          <line x1="30" y1="33" x2="34" y2="33" stroke="#0f172a" strokeWidth="2" />
          <circle cx="25.5" cy="33.5" r="1.4" fill="#0f172a" />
          <circle cx="38.5" cy="33.5" r="1.4" fill="#0f172a" />
          <path d="M28 40c2 2 6 2 8 0" stroke="#0f172a" strokeWidth="2" strokeLinecap="round" fill="none" />
        </g>
      )}

      {style === "bottts" && (
        <g>
          {/* Friendly Mint Cyber FinBot */}
          <line x1="32" y1="11" x2="32" y2="18" stroke="#5eead4" strokeWidth="2.5" strokeLinecap="round" />
          <circle cx="32" cy="10" r="3" fill="#2dd4bf" />
          <rect x="13" y="29" width="4" height="10" rx="2" fill="#2dd4bf" />
          <rect x="47" y="29" width="4" height="10" rx="2" fill="#2dd4bf" />
          <rect x="17" y="18" width="30" height="28" rx="9" fill="#e2e8f0" />
          <rect x="21" y="24" width="22" height="11" rx="5" fill="#0f172a" />
          <circle cx="27" cy="29.5" r="2.5" fill="#5eead4" />
          <circle cx="37" cy="29.5" r="2.5" fill="#5eead4" />
          <path d="M27 40h10" stroke="#0f172a" strokeWidth="2.5" strokeLinecap="round" />
          <path d="M18 64c2-9 7-13 14-13s12 4 14 13H18Z" fill="#0f766e" />
        </g>
      )}

      {style === "fun-emoji" && (
        <g>
          {/* Cool Cat with Sunglasses */}
          <path d="M17 24l4-11 9 7Z" fill="#fb923c" />
          <path d="M47 24l-4-11-9 7Z" fill="#fb923c" />
          <path d="M20 22l2-6 5 4Z" fill="#fed7aa" />
          <path d="M44 22l-2-6-5 4Z" fill="#fed7aa" />
          <circle cx="32" cy="34" r="15" fill="#fdba74" />
          <ellipse cx="32" cy="40" rx="7" ry="5" fill="#fff7ed" />
          <rect x="19" y="27" width="11" height="8" rx="3" fill="#0f172a" />
          <rect x="34" y="27" width="11" height="8" rx="3" fill="#0f172a" />
          <line x1="30" y1="30" x2="34" y2="30" stroke="#0f172a" strokeWidth="2.2" />
          <line x1="22" y1="29" x2="25" y2="33" stroke="#ffffff" strokeWidth="1.4" opacity="0.6" />
          <line x1="37" y1="29" x2="40" y2="33" stroke="#ffffff" strokeWidth="1.4" opacity="0.6" />
          <polygon points="32,37 30,39.5 34,39.5" fill="#ea580c" />
          <path d="M29 41.5c1.5 1.5 4.5 1.5 6 0" stroke="#0f172a" strokeWidth="1.8" strokeLinecap="round" fill="none" />
        </g>
      )}

      {style === "lorelei" && (
        <g>
          {/* Dreamer Illustrator Character */}
          <path d="M16 32c0-10 7-17 16-17s16 7 16 17v13H16V32Z" fill="#312e81" />
          <path d="M14 64c2-11 9-16 18-16s16 5 18 16H14Z" fill="#8b5cf6" />
          <circle cx="32" cy="34" r="12" fill="#fde68a" />
          <path d="M20 31c3-8 10-12 18-10 5 1 6 5 6 9-6-4-17-4-24 1Z" fill="#4c1d95" />
          <circle cx="40" cy="24" r="2.6" fill="#f472b6" />
          <path d="M25 34c1.2-1.5 2.8-1.5 4 0" stroke="#0f172a" strokeWidth="2" strokeLinecap="round" fill="none" />
          <path d="M35 34c1.2-1.5 2.8-1.5 4 0" stroke="#0f172a" strokeWidth="2" strokeLinecap="round" fill="none" />
          <path d="M29 40c2 1.8 4 1.8 6 0" stroke="#0f172a" strokeWidth="2" strokeLinecap="round" fill="none" />
        </g>
      )}

      {style === "micah" && (
        <g>
          {/* Beatmaker with Headphones */}
          <path d="M14 64c2-10 10-15 18-15s16 5 18 15H14Z" fill="#10b981" />
          <path d="M18 33a14 14 0 0 1 28 0" fill="none" stroke="#e2e8f0" strokeWidth="3.5" />
          <rect x="14" y="29" width="6" height="12" rx="3" fill="#14b8a6" />
          <rect x="44" y="29" width="6" height="12" rx="3" fill="#14b8a6" />
          <circle cx="32" cy="34" r="12.5" fill="#fed7aa" />
          <path d="M20 29c2-7 8-10 14-10 5 0 9 3 10 8l-24 2Z" fill="#0f172a" />
          <rect x="16" y="26" width="12" height="4" rx="2" fill="#0f172a" />
          <circle cx="27.5" cy="35" r="1.9" fill="#0f172a" />
          <circle cx="36.5" cy="35" r="1.9" fill="#0f172a" />
          <path d="M28 40.5c3 1.5 6 0.5 7.5-1" stroke="#0f172a" strokeWidth="2" strokeLinecap="round" fill="none" />
        </g>
      )}

      {style === "miniavs" && (
        <g>
          {/* Cute Panda Pal */}
          <circle cx="20" cy="20" r="6" fill="#0f172a" />
          <circle cx="44" cy="20" r="6" fill="#0f172a" />
          <ellipse cx="32" cy="35" rx="16" ry="14.5" fill="#ffffff" />
          <ellipse cx="25.5" cy="33" rx="4.5" ry="5.5" transform="rotate(-15 25.5 33)" fill="#0f172a" />
          <ellipse cx="38.5" cy="33" rx="4.5" ry="5.5" transform="rotate(15 38.5 33)" fill="#0f172a" />
          <circle cx="26" cy="32.5" r="1.6" fill="#ffffff" />
          <circle cx="38" cy="32.5" r="1.6" fill="#ffffff" />
          <circle cx="21" cy="39" r="2.2" fill="#fda4af" opacity="0.7" />
          <circle cx="43" cy="39" r="2.2" fill="#fda4af" opacity="0.7" />
          <ellipse cx="32" cy="38.5" rx="2.5" ry="1.8" fill="#0f172a" />
          <path d="M29 42c1.5 2 4.5 2 6 0" stroke="#0f172a" strokeWidth="1.8" strokeLinecap="round" fill="none" />
          <path d="M18 64c2-8 7-12 14-12s12 4 14 12H18Z" fill="#0f172a" />
        </g>
      )}

      {style === "notionists" && (
        <g>
          {/* Clever Orange Cartoon Fox */}
          <path d="M16 32l4-16 10 9Z" fill="#ea580c" />
          <path d="M48 32l-4-16-10 9Z" fill="#ea580c" />
          <path d="M19 29l2.5-9 6 5.5Z" fill="#fed7aa" />
          <path d="M45 29l-2.5-9-6 5.5Z" fill="#fed7aa" />
          <path d="M16 33c0-8 7-13 16-13s16 5 16 13c0 9-9 15-16 15s-16-6-16-15Z" fill="#f97316" />
          <path d="M17 36c4 0 8 4 15 12-7-1-13-5-15-12Z" fill="#fff7ed" />
          <path d="M47 36c-4 0-8 4-15 12 7-1 13-5 15-12Z" fill="#fff7ed" />
          <circle cx="26" cy="33" r="2.1" fill="#0f172a" />
          <circle cx="38" cy="33" r="2.1" fill="#0f172a" />
          <circle cx="26.6" cy="32.3" r="0.7" fill="#ffffff" />
          <circle cx="38.6" cy="32.3" r="0.7" fill="#ffffff" />
          <circle cx="32" cy="41.5" r="2.5" fill="#0f172a" />
          <path d="M16 64c2-8 8-12 16-12s14 4 16 12H16Z" fill="#14b8a6" />
        </g>
      )}

      {style === "open-peeps" && (
        <g>
          {/* Astro Bear Cadet */}
          <path d="M15 64c2-11 9-16 17-16s15 5 17 16H15Z" fill="#e2e8f0" />
          <circle cx="32" cy="33" r="17" fill="#93c5fd" opacity="0.28" stroke="#bae6fd" strokeWidth="2.5" />
          <circle cx="22" cy="24" r="4.5" fill="#92400e" />
          <circle cx="42" cy="24" r="4.5" fill="#92400e" />
          <circle cx="32" cy="34" r="11.5" fill="#b45309" />
          <ellipse cx="32" cy="37" rx="6" ry="4.5" fill="#fde68a" />
          <circle cx="27.5" cy="31.5" r="1.8" fill="#0f172a" />
          <circle cx="36.5" cy="31.5" r="1.8" fill="#0f172a" />
          <ellipse cx="32" cy="36" rx="2.2" ry="1.5" fill="#0f172a" />
          <path d="M29.5 39.2c1.5 1.3 3.5 1.3 5 0" stroke="#0f172a" strokeWidth="1.6" strokeLinecap="round" fill="none" />
        </g>
      )}

      {style === "pixel-art" && (
        <g shapeRendering="crispEdges">
          {/* 8-Bit Retro Pixel Knight/Hero */}
          <rect x="20" y="14" width="24" height="8" fill="#10b981" />
          <rect x="16" y="18" width="4" height="12" fill="#059669" />
          <rect x="44" y="18" width="4" height="12" fill="#059669" />
          <rect x="20" y="22" width="24" height="22" fill="#fde68a" />
          <rect x="23" y="28" width="6" height="6" fill="#0f172a" />
          <rect x="35" y="28" width="6" height="6" fill="#0f172a" />
          <rect x="24" y="29" width="2" height="2" fill="#ffffff" />
          <rect x="36" y="29" width="2" height="2" fill="#ffffff" />
          <rect x="26" y="38" width="12" height="3" fill="#0f172a" />
          <rect x="16" y="46" width="32" height="18" fill="#14b8a6" />
          <rect x="26" y="46" width="12" height="18" fill="#0f172a" opacity="0.22" />
        </g>
      )}
    </svg>
  );
}

export function FinancesView({
  state,
  overview,
  aiTips,
  aiLoading,
  aiError,
  pinUnlocked,
  onContributeGoal,
  onCreateGoal,
  onDeleteGoal,
  onCommitChoice,
  onGenerateAI,
  onRequireUnlock,
  onOpenPinSetup,
  onAllocateInvestment,
}: {
  state: DashboardState;
  overview: OverviewMetrics;
  aiTips: string[] | null;
  aiLoading: boolean;
  aiError: string;
  pinUnlocked: boolean;
  onContributeGoal: (goalId: string, amount: number) => void;
  onCreateGoal: (payload: {
    title: string;
    subtitle: string;
    target: number;
    targetDate: string;
  }) => void;
  onDeleteGoal: (goalId: string) => void;
  onCommitChoice: (payload: {
    title: string;
    amount: number;
    pace: ChoicePace;
    goalId: string;
  }) => void;
  onGenerateAI: () => void;
  onRequireUnlock: (afterUnlock: () => void) => void;
  onOpenPinSetup: () => void;
  onAllocateInvestment: (amount: number) => string | null;
}) {
  const [section, setSection] = useState<"goals" | "choice" | "sip">("goals");
  const hide = state.profile.hideBalance;
  const goalsSaved = state.goals.reduce((s, g) => s + g.saved, 0);
  const investedTotal = state.wallet.investment;
  const combinedWealth = goalsSaved + investedTotal;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-slate-500">Organized by purpose</p>
          <h2 className="text-2xl font-semibold text-slate-950 tracking-tight">Finances</h2>
        </div>

        <div
          role="tablist"
          aria-label="Finances sections"
          className="inline-flex items-center p-1 rounded-xl bg-slate-100 border border-slate-200/80"
        >
          {(
            [
              { id: "goals", label: "Savings Goals" },
              { id: "choice", label: "Before You Buy" },
              { id: "sip", label: "Investments" },
            ] as const
          ).map((item) => {
            const active = section === item.id;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                data-testid={`finances-tab-${item.id}`}
                aria-selected={active}
                onClick={() => setSection(item.id)}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all duration-150 whitespace-nowrap ${
                  active
                    ? "bg-white text-slate-950 shadow-xs"
                    : "text-slate-600 hover:text-slate-950"
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Purposeful 3-Pillar Navigator Strip */}
      <section className="grid grid-cols-1 sm:grid-cols-3 gap-4" aria-label="Finances summary">
        <button
          type="button"
          onClick={() => setSection("goals")}
          className={`text-left rounded-2xl border bg-white p-4 transition-all ${
            section === "goals"
              ? "border-slate-950 ring-1 ring-slate-950/15"
              : "border-slate-200 hover:border-teal-600/50"
          }`}
        >
          <div className="flex items-center justify-between text-[11px] font-medium text-slate-500">
            <span>Savings Goals ({state.goals.length})</span>
            <span className="font-mono text-teal-700">Step 01</span>
          </div>
          <div className="mt-1 font-mono text-2xl font-semibold text-teal-800 tabular-nums">
            <AnimatedMoney value={goalsSaved} hideBalance={hide} />
          </div>
          <div className="mt-0.5 text-[11px] text-slate-500">Targets &amp; savings</div>
        </button>

        <button
          type="button"
          onClick={() => setSection("choice")}
          className={`text-left rounded-2xl border bg-white p-4 transition-all ${
            section === "choice"
              ? "border-slate-950 ring-1 ring-slate-950/15"
              : "border-slate-200 hover:border-teal-600/50"
          }`}
        >
          <div className="flex items-center justify-between text-[11px] font-medium text-slate-500">
            <span>Available balance</span>
            <span className="font-mono text-slate-600">Step 02</span>
          </div>
          <div className="mt-1 font-mono text-2xl font-semibold text-slate-950 tabular-nums">
            <AnimatedMoney value={overview.totalBalance} hideBalance={hide} />
          </div>
          <div className="mt-0.5 text-[11px] text-slate-500">Check before buying</div>
        </button>

        <button
          type="button"
          onClick={() => setSection("sip")}
          className={`text-left rounded-2xl border bg-white p-4 transition-all ${
            section === "sip"
              ? "border-slate-950 ring-1 ring-slate-950/15"
              : "border-slate-200 hover:border-slate-900/30"
          }`}
        >
          <div className="flex items-center justify-between text-[11px] font-medium text-slate-500">
            <span>Total invested</span>
            <span className="font-mono text-slate-600">Step 03</span>
          </div>
          <div className="mt-1 font-mono text-2xl font-semibold text-slate-950 tabular-nums">
            <AnimatedMoney value={investedTotal} hideBalance={hide} />
          </div>
          <div className="mt-0.5 text-[11px] text-slate-500">
            Total saved + invested: {formatMoneyDisplay(combinedWealth, hide)}
          </div>
        </button>
      </section>

      {section === "goals" && (
        <div key="fin-goals" className="dash-tab-enter">
          <GoalsView
            hideHeader
            sectionScope="goals"
            state={state}
            overview={overview}
            aiTips={aiTips}
            aiLoading={aiLoading}
            aiError={aiError}
            onContributeGoal={onContributeGoal}
            onCreateGoal={onCreateGoal}
            onDeleteGoal={onDeleteGoal}
            onCommitChoice={onCommitChoice}
            onGenerateAI={onGenerateAI}
          />
        </div>
      )}

      {section === "choice" && (
        <div key="fin-choice" className="dash-tab-enter">
          <GoalsView
            hideHeader
            sectionScope="choice"
            state={state}
            overview={overview}
            aiTips={aiTips}
            aiLoading={aiLoading}
            aiError={aiError}
            onContributeGoal={onContributeGoal}
            onCreateGoal={onCreateGoal}
            onDeleteGoal={onDeleteGoal}
            onCommitChoice={onCommitChoice}
            onGenerateAI={onGenerateAI}
          />
        </div>
      )}

      {section === "sip" && (
        <div key="fin-sip" className="dash-tab-enter">
          <InvestmentsView
            hideHeader
            state={state}
            pinUnlocked={pinUnlocked}
            onRequireUnlock={onRequireUnlock}
            onOpenPinSetup={onOpenPinSetup}
            onAllocateInvestment={onAllocateInvestment}
          />
        </div>
      )}
    </div>
  );
}

export function ProfileView({
  state,
  iq,
  achievements,
  completionPct,
  completionItems,
  cloudUser,
  authLoading,
  authError,
  onSignInGoogle,
  onSignOut,
  onUpdateProfile,
  onOpenPinSetup,
  onRemovePin,
  onToggleAppLock,
  onReplayOnboarding,
}: {
  state: DashboardState;
  iq: FinancialIQResult;
  achievements: AchievementItem[];
  completionPct: number;
  completionItems: ProfileCompletionItem[];
  cloudUser: { uid: string; email: string | null; displayName: string | null } | null;
  authLoading: boolean;
  authError: string;
  onSignInGoogle: () => void;
  onSignOut: () => void;
  onUpdateProfile: (patch: Partial<DashboardState["profile"]>) => void;
  onOpenPinSetup: () => void;
  onRemovePin: () => void;
  onToggleAppLock: (enabled: boolean) => void;
  onReplayOnboarding?: () => void;
}) {
  const hasPin = Boolean(state.wallet.pinHash);
  const streakCount = Math.min(14, Math.max(0, state.profile.currentStreak));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-medium text-slate-500">Your account</p>
          <h2 className="text-2xl font-semibold text-slate-950 tracking-tight">Profile &amp; security</h2>
        </div>
        {onReplayOnboarding && (
          <button
            type="button"
            onClick={onReplayOnboarding}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:border-slate-950 hover:text-slate-950 transition-colors"
          >
            <RotateCcw size={13} className="text-teal-700" />
            Replay intro
          </button>
        )}
      </div>

      {/* Identity + Cloud Sync Header */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="flex items-center gap-4">
          <StylizedAvatar style={state.profile.avatarStyle} name={state.profile.displayName} />
          <div>
            <h3 className="text-lg font-semibold text-slate-950">{state.profile.displayName}</h3>
            <p className="text-xs text-slate-500">
              {cloudUser?.email || state.profile.email} · {state.profile.profession} · Score {iq.score}/100 ·{" "}
              Streak {state.profile.currentStreak}d
            </p>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3">
          {cloudUser ? (
            <>
              <span className="text-xs font-medium text-teal-700">Synced with Google account</span>
              <button
                type="button"
                onClick={onSignOut}
                disabled={authLoading}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-300 text-xs font-semibold text-slate-800 hover:border-slate-950"
              >
                <LogOut size={13} /> Sign out
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={onSignInGoogle}
              disabled={authLoading}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-950 text-white text-xs font-semibold hover:bg-slate-800 disabled:opacity-50"
            >
              <LogIn size={13} />
              {authLoading ? "Connecting..." : "Sign in with Google to sync"}
            </button>
          )}
        </div>
      </section>
      {authError && (
        <p className="text-xs text-red-600 bg-red-50 border border-red-200 rounded-xl px-4 py-2.5">
          {authError}
        </p>
      )}

      {/* Profile Settings + Completion */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <section className="lg:col-span-7 rounded-2xl border border-slate-200 bg-white p-6 space-y-5">
          <h3 className="text-base font-semibold text-slate-950">Personal details &amp; preferences</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="block space-y-1">
              <span className="text-xs font-medium text-slate-600">Display name</span>
              <input
                type="text"
                value={state.profile.displayName}
                onChange={(e) => onUpdateProfile({ displayName: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-medium text-slate-600">City / college</span>
              <input
                type="text"
                value={state.profile.campus}
                onChange={(e) => onUpdateProfile({ campus: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-medium text-slate-600">Monthly budget (₹)</span>
              <input
                type="number"
                min={1000}
                step={500}
                value={state.profile.monthlyPool}
                onChange={(e) => {
                  const v = Number(e.target.value);
                  if (Number.isFinite(v) && v >= 1000) onUpdateProfile({ monthlyPool: Math.round(v) });
                }}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-mono tabular-nums"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-medium text-slate-600">Monthly reset date</span>
              <select
                value={state.profile.resetDay}
                onChange={(e) => onUpdateProfile({ resetDay: Number(e.target.value) })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm bg-white"
              >
                {RESET_DAY_OPTIONS.map((d) => (
                  <option key={d} value={d}>
                    {formatOrdinalDay(d)}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="space-y-2">
            <span className="text-xs font-medium text-slate-600">Profession</span>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {PROFESSIONS.map((prof: Profession) => (
                <button
                  key={prof}
                  type="button"
                  onClick={() => onUpdateProfile({ profession: prof })}
                  aria-pressed={state.profile.profession === prof}
                  className={`py-2 px-3 rounded-xl border text-xs font-semibold transition-colors ${
                    state.profile.profession === prof
                      ? "bg-slate-950 text-white border-slate-950"
                      : "bg-white text-slate-700 border-slate-200 hover:border-slate-400"
                  }`}
                >
                  {prof}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-600">Cartoon character PFP</span>
              <span className="text-[11px] font-medium text-teal-700">
                {CARTOON_AVATAR_META[state.profile.avatarStyle]?.label ?? "Clever Fox"} selected
              </span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
              {AVATAR_STYLES.map((style) => {
                const isSelected = state.profile.avatarStyle === style;
                const charLabel = CARTOON_AVATAR_META[style]?.label ?? style;
                return (
                  <button
                    key={style}
                    type="button"
                    data-testid={`avatar-option-${style}`}
                    onClick={() => onUpdateProfile({ avatarStyle: style })}
                    aria-pressed={isSelected}
                    className={`flex flex-col items-center gap-1.5 p-2 rounded-xl border text-center transition-all duration-150 ${
                      isSelected
                        ? "bg-slate-950 text-white border-slate-950 shadow-sm scale-[1.02]"
                        : "bg-slate-50/70 text-slate-700 border-slate-200 hover:border-slate-400 hover:bg-white"
                    }`}
                  >
                    <StylizedAvatar
                      style={style}
                      name={state.profile.displayName}
                      className="h-11 w-11 rounded-xl shrink-0"
                    />
                    <span className="text-[11px] font-semibold leading-tight truncate w-full">
                      {charLabel}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        <div className="lg:col-span-5 flex flex-col justify-between gap-6">
          {/* Profile Completion */}
          <section className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-slate-950">Profile completion</h3>
              <span className="font-mono text-sm font-semibold text-teal-700 tabular-nums">
                {completionPct}%
              </span>
            </div>
            <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
              <div
                className="h-full rounded-full bg-teal-600 transition-[width] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]"
                style={{ width: `${completionPct}%` }}
              />
            </div>
            <div className="grid grid-cols-2 gap-2 text-xs">
              {completionItems.map((item) => (
                <div
                  key={item.key}
                  className={`flex items-center gap-1.5 ${
                    item.done ? "text-slate-900 font-medium" : "text-slate-400"
                  }`}
                >
                  <Check size={13} className={item.done ? "text-teal-600" : "text-slate-300"} />
                  <span>{item.label}</span>
                </div>
              ))}
            </div>
          </section>

          {/* Security */}
          <section className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4">
            <div className="flex items-center gap-2">
              <Shield size={16} className="text-slate-900" />
              <h3 className="text-base font-semibold text-slate-950">Account protection</h3>
            </div>

            <div className="flex items-center justify-between gap-3 py-2 border-b border-slate-100">
              <div>
                <div className="text-sm font-medium text-slate-900">Wallet PIN</div>
                <div className="text-xs text-slate-500">
                  4-digit PIN protects wallet transfers. Auto-relocks after 5 minutes.
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={onOpenPinSetup}
                  className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold text-slate-900 hover:border-slate-950 whitespace-nowrap"
                >
                  {hasPin ? "Change" : "Set PIN"}
                </button>
                {hasPin && (
                  <button
                    type="button"
                    onClick={onRemovePin}
                    className="px-2.5 py-1.5 rounded-lg text-xs font-medium text-red-600 hover:bg-red-50"
                  >
                    Remove
                  </button>
                )}
              </div>
            </div>

            <div className="flex items-center justify-between gap-3 pt-1">
              <div>
                <div className="text-sm font-medium text-slate-900">App Lock</div>
                <div className="text-xs text-slate-500">
                  Require your Wallet PIN whenever the dashboard opens.
                </div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={state.wallet.appLockEnabled}
                aria-label="Toggle App Lock"
                disabled={!hasPin}
                onClick={() => onToggleAppLock(!state.wallet.appLockEnabled)}
                className={`h-6 w-11 rounded-full transition-colors p-0.5 shrink-0 disabled:opacity-40 ${
                  state.wallet.appLockEnabled ? "bg-teal-600" : "bg-slate-200"
                }`}
              >
                <span
                  className={`block h-5 w-5 rounded-full bg-white shadow-xs transition-transform ${
                    state.wallet.appLockEnabled ? "translate-x-5" : "translate-x-0"
                  }`}
                />
              </button>
            </div>
          </section>
        </div>
      </div>

      {/* Achievements & Streaks with 14-Day Cadence Micro-Strip (Zero Emojis) */}
      <FinHoverPeek targetId="card-iq-milestones" targetTitle="Achievements and streaks">
        <section className="rounded-2xl border border-slate-200 bg-white p-6 space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-4 pb-4 border-b border-slate-100">
          <div className="space-y-2">
            <div>
              <p className="text-xs font-medium text-slate-500">Progress &amp; discipline</p>
              <h3 className="text-lg font-semibold text-slate-950">Achievements &amp; streaks</h3>
            </div>
            {/* Micro-element: 14-Day Tracking Cadence Grid */}
            <div className="flex items-center gap-2">
              <div className="flex items-center gap-1" aria-label={`Active ${streakCount} of last 14 days`}>
                {Array.from({ length: 14 }).map((_, idx) => {
                  const active = idx >= 14 - streakCount;
                  return (
                    <span
                      key={idx}
                      className={`h-2.5 w-2.5 rounded-[3px] ${
                        active ? "bg-teal-600" : "bg-slate-100 border border-slate-200/80"
                      }`}
                    />
                  );
                })}
              </div>
              <span className="font-mono text-[11px] text-slate-400">Last 14 days</span>
            </div>
          </div>

          <div className="flex items-center gap-6 font-mono text-xs tabular-nums">
            <div>
              <span className="text-slate-500">Current streak </span>
              <strong className="text-slate-950">{state.profile.currentStreak}d</strong>
            </div>
            <div>
              <span className="text-slate-500">Best streak </span>
              <strong className="text-slate-950">{state.profile.bestStreak}d</strong>
            </div>
            <div>
              <span className="text-slate-500">Active days </span>
              <strong className="text-slate-950">{state.profile.activeDays}</strong>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {achievements.map((a) => (
            <div
              key={a.id}
              className={`rounded-xl border p-4 flex items-start gap-3 transition-colors ${
                a.earned
                  ? "border-teal-200 bg-teal-50/40"
                  : "border-slate-200 bg-slate-50/40 opacity-70"
              }`}
            >
              <span
                className={`h-9 w-9 rounded-lg flex items-center justify-center shrink-0 ${
                  a.earned ? "bg-teal-700 text-white" : "bg-slate-200/70 text-slate-500"
                }`}
              >
                <DashboardGlyph name={a.icon} size={16} />
              </span>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-semibold text-slate-950">{a.title}</span>
                  {a.earned && (
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-teal-700">
                      Earned
                    </span>
                  )}
                </div>
                <p className="text-xs text-slate-600 mt-0.5">{a.description}</p>
              </div>
            </div>
          ))}
        </div>
      </section>
      </FinHoverPeek>
    </div>
  );
}
