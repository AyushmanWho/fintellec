import { formatINR } from "./studentFinance";
import type { DashboardState, ExpenseRecord } from "./dashboardEngine";

export const REPORT_MONTH_LABELS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
] as const;

export const REPORT_DONUT_COLORS = [
  "#14b8a6", // Teal
  "#647cc4", // Indigo-Slate
  "#e0a12b", // Amber Gold
  "#9b80cc", // Soft Violet
  "#0f766e", // Deep Teal
  "#475569", // Slate
  "#0284c7", // Cerulean
] as const;

const WEEKDAY_NAMES = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
] as const;

export interface ReportMonthBar {
  monthIndex: number;
  label: string;
  monthKey: string;
  spend: number;
  shortLabel: string;
  count: number;
}

export interface ReportCategorySlice {
  categoryId: string;
  name: string;
  icon: string;
  amount: number;
  pct: number;
  color: string;
}

export interface ExecutiveMonthlyReportModel {
  year: number;
  categoryId: string;
  scopeLabel: string;
  periodLabel: string;
  preparedFor: string;
  generatedDateLabel: string;
  generatedTimeLabel: string;
  totalSpent: number;
  totalBudget: number;
  budgetRemaining: number;
  budgetUsedPct: number;
  budgetRemainingPct: number;
  months: ReportMonthBar[];
  peakMonthSpend: number;
  categorySlices: ReportCategorySlice[];
  peakWeekday: { day: string; amount: number } | null;
  insightText: string;
  patternText: string;
  budgetUtilizationText: string;
}

function roundOneDecimal(value: number): number {
  return Math.round(value * 10) / 10;
}

export function formatShortRupee(amount: number): string {
  if (amount <= 0) return "₹0";
  if (amount >= 100000) {
    const tenths = Math.round((amount / 100000) * 10);
    const formatted = tenths % 10 === 0 ? String(tenths / 10) : (tenths / 10).toFixed(1);
    return `₹${formatted}L`;
  }
  if (amount >= 1000) {
    const tenths = Math.round((amount / 1000) * 10);
    const formatted = tenths % 10 === 0 ? String(tenths / 10) : (tenths / 10).toFixed(1);
    return `₹${formatted}k`;
  }
  return `₹${Math.round(amount)}`;
}

function formatReportTimestamp(now: Date): { dateLabel: string; timeLabel: string } {
  const day = String(now.getDate()).padStart(2, "0");
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const year = now.getFullYear();
  const hours24 = now.getHours();
  const minutes = String(now.getMinutes()).padStart(2, "0");
  const meridiem = hours24 >= 12 ? "PM" : "AM";
  const hours12 = hours24 % 12 === 0 ? 12 : hours24 % 12;
  return {
    dateLabel: `${day}/${month}/${year}`,
    timeLabel: `${hours12}:${minutes} ${meridiem}`,
  };
}

function filterReportExpenses(
  expenses: readonly ExpenseRecord[],
  year: number,
  categoryId: string,
): ExpenseRecord[] {
  const yearPrefix = `${year}-`;
  return expenses.filter(
    (e) => e.date.startsWith(yearPrefix) && (categoryId === "all" || e.categoryId === categoryId),
  );
}

export function buildExecutiveMonthlyReportModel(params: {
  state: DashboardState;
  categoryId?: string;
  year?: number;
  now?: Date;
  aiInsightOverride?: string;
}): ExecutiveMonthlyReportModel {
  const now = params.now ?? new Date();
  const year = params.year ?? now.getFullYear();
  const categoryId = params.categoryId ?? "all";
  const { state } = params;

  const activeCategory =
    categoryId === "all" ? null : (state.budgets.find((b) => b.id === categoryId) ?? null);

  const scopedExpenses = filterReportExpenses(state.expenses, year, categoryId);
  const totalSpent = scopedExpenses.reduce((sum, e) => sum + e.amount, 0);

  const relevantBudgets = activeCategory ? [activeCategory] : state.budgets;
  const totalBudget = relevantBudgets.reduce((sum, b) => sum + b.limit, 0);
  const budgetRemaining = Math.max(0, totalBudget - totalSpent);
  const rawUsedPct = totalBudget > 0 ? (totalSpent / totalBudget) * 100 : 0;
  const budgetUsedPct = roundOneDecimal(Math.min(999, Math.max(0, rawUsedPct)));
  const budgetRemainingPct = roundOneDecimal(Math.max(0, 100 - Math.min(100, rawUsedPct)));

  const months: ReportMonthBar[] = REPORT_MONTH_LABELS.map((label, monthIndex) => {
    const monthKey = `${year}-${String(monthIndex + 1).padStart(2, "0")}`;
    const items = scopedExpenses.filter((e) => e.date.startsWith(monthKey));
    const spend = items.reduce((sum, e) => sum + e.amount, 0);
    return {
      monthIndex,
      label,
      monthKey,
      spend,
      shortLabel: formatShortRupee(spend),
      count: items.length,
    };
  });

  const peakMonthSpend = Math.max(1000, ...months.map((m) => m.spend));

  // Category Breakdown (across all categories for full-report context, or active category)
  const catTotals = new Map<string, number>();
  for (const exp of scopedExpenses) {
    catTotals.set(exp.categoryId, (catTotals.get(exp.categoryId) ?? 0) + exp.amount);
  }

  const categorySlices: ReportCategorySlice[] = state.budgets
    .map((b, idx) => ({
      categoryId: b.id,
      name: b.name,
      icon: b.icon,
      amount: catTotals.get(b.id) ?? 0,
      color: REPORT_DONUT_COLORS[idx % REPORT_DONUT_COLORS.length],
    }))
    .filter((row) => row.amount > 0)
    .sort((a, b) => b.amount - a.amount)
    .map((row, sortedIdx) => ({
      ...row,
      color: REPORT_DONUT_COLORS[sortedIdx % REPORT_DONUT_COLORS.length],
      pct: totalSpent > 0 ? roundOneDecimal((row.amount / totalSpent) * 100) : 0,
    }));

  // Peak weekday calculation
  const weekdayTotals = new Array<number>(7).fill(0);
  for (const exp of scopedExpenses) {
    const [yy, mm, dd] = exp.date.split("-").map(Number);
    const dt = new Date(yy || year, (mm || 1) - 1, dd || 1);
    weekdayTotals[dt.getDay()] += exp.amount;
  }

  let peakWeekday: { day: string; amount: number } | null = null;
  for (let i = 0; i < weekdayTotals.length; i += 1) {
    if (weekdayTotals[i] > 0 && (!peakWeekday || weekdayTotals[i] > peakWeekday.amount)) {
      peakWeekday = { day: WEEKDAY_NAMES[i], amount: weekdayTotals[i] };
    }
  }

  const topSlice = categorySlices[0];
  const defaultInsight =
    topSlice && totalSpent > 0
      ? `${topSlice.name} is your largest expense. It accounts for ${topSlice.pct.toFixed(1)}% of recorded spending (${formatINR(topSlice.amount)} of ${formatINR(totalSpent)}).`
      : "No recorded expenses match this scope yet. Add a transaction to generate category share insights.";

  const insightText =
    params.aiInsightOverride && params.aiInsightOverride.trim().length > 0
      ? params.aiInsightOverride.trim()
      : defaultInsight;

  const patternText = peakWeekday
    ? `${peakWeekday.day} is your highest-spend day in this report at ${formatINR(peakWeekday.amount)}. Review weekday transactions to keep monthly pacing steady.`
    : "Weekday spending patterns appear automatically once daily expenses are logged.";

  const { dateLabel, timeLabel } = formatReportTimestamp(now);

  return {
    year,
    categoryId,
    scopeLabel: activeCategory ? activeCategory.name.toUpperCase() : "ALL CATEGORIES",
    periodLabel: `JANUARY — DECEMBER ${year}`,
    preparedFor: state.profile.displayName || "Student Member",
    generatedDateLabel: dateLabel,
    generatedTimeLabel: timeLabel,
    totalSpent,
    totalBudget,
    budgetRemaining,
    budgetUsedPct,
    budgetRemainingPct,
    months,
    peakMonthSpend,
    categorySlices,
    peakWeekday,
    insightText,
    patternText,
    budgetUtilizationText: `${budgetUsedPct.toFixed(1)}% used · ${budgetRemainingPct.toFixed(1)}% remaining`,
  };
}
