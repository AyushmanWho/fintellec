import { useMemo, useState } from "react";
import { Download, Printer } from "lucide-react";
import { formatMoneyDisplay, type DashboardState } from "../../lib/dashboardEngine";
import { buildExecutiveMonthlyReportModel } from "../../lib/monthlyReportModel";
import { AnimatedMoney } from "./DashboardMotion";

export function MonthlyReportSheet({
  state,
  categoryId,
  onChangeCategoryId,
  aiReport,
  reportError,
  onDownloadReport,
}: {
  state: DashboardState;
  categoryId: string;
  onChangeCategoryId: (id: string) => void;
  aiReport: { headline: string; tips: string[] } | null;
  reportError: string;
  onDownloadReport: (scopeCategoryId: string, aiInsightText?: string) => void;
}) {
  const hide = state.profile.hideBalance;
  const [hoveredMonthIdx, setHoveredMonthIdx] = useState<number | null>(null);
  const [activeSliceId, setActiveSliceId] = useState<string | null>(null);

  const aiSummaryText =
    aiReport && aiReport.headline
      ? `${aiReport.headline}${aiReport.tips[0] ? ` ${aiReport.tips[0]}` : ""}`
      : undefined;

  const exec = useMemo(
    () =>
      buildExecutiveMonthlyReportModel({
        state,
        categoryId,
        aiInsightOverride: aiSummaryText,
      }),
    [state, categoryId, aiSummaryText],
  );

  // SVG constants for 12-month Jan-Dec trend bar chart
  const chartW = 760;
  const chartH = 190;
  const padL = 24;
  const padR = 24;
  const padT = 28;
  const padB = 30;
  const plotW = chartW - padL - padR;
  const plotH = chartH - padT - padB;
  const step = plotW / 12;
  const barW = 24;

  // SVG constants for Category Breakdown donut
  const donutRadius = 46;
  const donutCircumference = 2 * Math.PI * donutRadius;
  let donutCumulative = 0;

  const inspectedMonth = hoveredMonthIdx !== null ? (exec.months[hoveredMonthIdx] ?? null) : null;

  const utilizationPct = Math.min(100, Math.max(0, exec.budgetUsedPct));

  return (
    <div className="space-y-4">
      {/* Screen-only report toolbar */}
      <div className="print:hidden flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 overflow-x-auto pb-0.5">
          <button
            type="button"
            onClick={() => onChangeCategoryId("all")}
            aria-pressed={categoryId === "all"}
            className={`px-3 py-1.5 rounded-xl border text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
              categoryId === "all"
                ? "bg-[#10192d] text-white border-[#10192d]"
                : "bg-white text-slate-700 border-slate-200 hover:border-slate-400"
            }`}
          >
            All categories
          </button>
          {state.budgets.map((b) => (
            <button
              key={b.id}
              type="button"
              onClick={() => onChangeCategoryId(b.id)}
              aria-pressed={categoryId === b.id}
              className={`px-3 py-1.5 rounded-xl border text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                categoryId === b.id
                  ? "bg-[#10192d] text-white border-[#10192d]"
                  : "bg-white text-slate-700 border-slate-200 hover:border-slate-400"
              }`}
            >
              {b.name}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            data-testid="report-print-btn"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-900 hover:border-slate-950 transition-colors whitespace-nowrap"
          >
            <Printer size={13} className="text-slate-600" />
            <span>Print / Save PDF</span>
          </button>
          <button
            type="button"
            data-testid="report-download-sheet-btn"
            onClick={() => onDownloadReport(categoryId, aiSummaryText)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#10192d] text-white text-xs font-semibold hover:bg-slate-900 transition-colors whitespace-nowrap"
          >
            <Download size={13} className="text-teal-300" />
            <span>Download Report</span>
          </button>
        </div>
      </div>

      {/* Printable Executive Monthly Expense Report Sheet */}
      <article
        data-testid="monthly-report-sheet"
        className="monthly-report-printable rounded-2xl border border-slate-200/90 bg-[#f5f7fb] overflow-hidden shadow-[0_18px_50px_-30px_rgba(15,23,42,0.28)]"
      >
        {/* Dark Navy/Obsidian Header Banner */}
        <header className="monthly-report-header relative overflow-hidden bg-[#10192d] text-white px-6 sm:px-10 pt-8 pb-20">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-16 -right-12 h-56 w-56 rounded-full bg-teal-400/[0.12]"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-28 right-12 h-44 w-44 rounded-full bg-teal-400/[0.07]"
          />

          <div className="relative flex items-center justify-between gap-4 text-[11px] font-bold tracking-[0.12em] uppercase">
            <span className="text-[#14e2a8]">FINTELLEC</span>
            <span className="text-slate-300">FINANCIAL INTELLIGENCE</span>
          </div>

          <h2 className="relative mt-6 text-3xl sm:text-[38px] font-extrabold leading-[1.08] tracking-tight text-white">
            Monthly Expense
            <br />
            Report
          </h2>

          <p className="relative mt-3.5 text-xs font-bold tracking-[0.1em] text-slate-300 uppercase">
            {exec.scopeLabel} · {exec.periodLabel}
          </p>

          <div className="relative mt-7 flex flex-wrap items-end justify-between gap-4 text-xs">
            <div>
              <div className="text-slate-400">Prepared for</div>
              <div className="text-sm sm:text-base font-bold text-white mt-0.5">
                {exec.preparedFor}
              </div>
            </div>
            <div className="font-mono text-[11px] text-slate-400 tabular-nums">
              Source timestamp: {exec.generatedDateLabel} · {exec.generatedTimeLabel}
            </div>
          </div>
        </header>

        {/* Overlapping 3-KPI Bridge */}
        <div className="relative z-10 -mt-11 px-4 sm:px-10 grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="rounded-2xl bg-white border border-slate-200/80 p-5 shadow-[0_8px_24px_-18px_rgba(15,23,42,0.22)]">
            <div className="text-[10.5px] font-bold tracking-[0.08em] uppercase text-slate-500">
              TOTAL SPENT
            </div>
            <div className="mt-2 font-mono text-2xl sm:text-[28px] font-bold text-slate-950 tabular-nums tracking-tight">
              <AnimatedMoney value={exec.totalSpent} hideBalance={hide} durationMs={340} />
            </div>
            <div className="mt-1.5 text-[11px] text-slate-500">
              {categoryId === "all"
                ? "Across all categories"
                : `Scoped to ${exec.scopeLabel.toLowerCase()}`}
            </div>
          </div>

          <div className="rounded-2xl bg-white border border-slate-200/80 p-5 shadow-[0_8px_24px_-18px_rgba(15,23,42,0.22)]">
            <div className="text-[10.5px] font-bold tracking-[0.08em] uppercase text-slate-500">
              BUDGET REMAINING
            </div>
            <div className="mt-2 font-mono text-2xl sm:text-[28px] font-bold text-slate-950 tabular-nums tracking-tight">
              <AnimatedMoney value={exec.budgetRemaining} hideBalance={hide} durationMs={340} />
            </div>
            <div className="mt-1.5 text-[11px] text-slate-500 font-mono tabular-nums">
              From {formatMoneyDisplay(exec.totalBudget, hide)} total budget
            </div>
          </div>

          <div className="rounded-2xl bg-white border border-slate-200/80 p-5 shadow-[0_8px_24px_-18px_rgba(15,23,42,0.22)]">
            <div className="text-[10.5px] font-bold tracking-[0.08em] uppercase text-slate-500">
              BUDGET USED
            </div>
            <div className="mt-2 font-mono text-2xl sm:text-[28px] font-bold text-slate-950 tabular-nums tracking-tight">
              {exec.budgetUsedPct.toFixed(1)}%
            </div>
            <div className="mt-1.5 text-[11px] text-slate-500 font-mono tabular-nums">
              {exec.budgetRemainingPct.toFixed(1)}% still available
            </div>
          </div>
        </div>

        {/* Full-Width 12-Month Jan-Dec Trend Card */}
        <section className="mx-4 sm:mx-10 mt-5 rounded-2xl bg-white border border-slate-200/80 p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <h3 className="text-xs font-extrabold tracking-[0.08em] uppercase text-slate-950">
              MONTHLY SPENDING TREND
            </h3>
            <div className="flex items-center gap-3 font-mono text-xs tabular-nums">
              {inspectedMonth && (
                <span className="text-teal-700 font-semibold">
                  {inspectedMonth.label}: {formatMoneyDisplay(inspectedMonth.spend, hide)} (
                  {inspectedMonth.count} tx)
                </span>
              )}
              <span className="font-bold text-slate-600">
                TOTAL {formatMoneyDisplay(exec.totalSpent, hide)}
              </span>
            </div>
          </div>

          <svg
            viewBox={`0 0 ${chartW} ${chartH}`}
            className="w-full h-44 sm:h-48 overflow-visible"
            role="img"
            aria-label="Monthly spending trend January through December"
          >
            {[0, 0.33, 0.66, 1].map((ratio) => {
              const y = padT + plotH * (1 - ratio);
              return (
                <line
                  key={ratio}
                  x1={padL}
                  x2={chartW - padR}
                  y1={y}
                  y2={y}
                  stroke="#e2e8f0"
                  strokeWidth="1"
                />
              );
            })}

            {exec.months.map((m, idx) => {
              const cx = padL + step * idx + step / 2;
              const isHovered = hoveredMonthIdx === idx;
              const labelY = chartH - 8;

              if (m.spend <= 0) {
                return (
                  <g
                    key={m.monthKey}
                    onMouseEnter={() => setHoveredMonthIdx(idx)}
                    onMouseLeave={() => setHoveredMonthIdx(null)}
                    className="cursor-pointer"
                  >
                    <rect
                      x={cx - step * 0.44}
                      y={padT}
                      width={step * 0.88}
                      height={plotH}
                      fill={isHovered ? "rgba(15,23,42,0.03)" : "transparent"}
                      rx={6}
                    />
                    <circle
                      cx={cx}
                      cy={padT + plotH - 4}
                      r={isHovered ? 3.2 : 2.3}
                      fill={isHovered ? "#0d9488" : "#cbd5e1"}
                    />
                    <text
                      x={cx}
                      y={labelY}
                      textAnchor="middle"
                      className={`text-[11px] font-medium ${
                        isHovered ? "fill-slate-900 font-semibold" : "fill-slate-500"
                      }`}
                    >
                      {m.label}
                    </text>
                  </g>
                );
              }

              const barH = Math.max(12, (m.spend / exec.peakMonthSpend) * plotH);
              const barY = padT + plotH - barH;
              return (
                <g
                  key={m.monthKey}
                  onMouseEnter={() => setHoveredMonthIdx(idx)}
                  onMouseLeave={() => setHoveredMonthIdx(null)}
                  className="cursor-pointer"
                >
                  <rect
                    x={cx - step * 0.44}
                    y={padT}
                    width={step * 0.88}
                    height={plotH}
                    fill={isHovered ? "rgba(20,184,166,0.06)" : "transparent"}
                    rx={6}
                  />
                  {!hide && (
                    <text
                      x={cx}
                      y={Math.max(13, barY - 7)}
                      textAnchor="middle"
                      className="fill-teal-700 font-mono text-[10.5px] font-bold tabular-nums"
                    >
                      {m.shortLabel}
                    </text>
                  )}
                  <rect
                    x={cx - barW / 2}
                    y={barY}
                    width={barW}
                    height={barH}
                    rx={5}
                    fill={isHovered ? "#0d9488" : "#14b8a6"}
                    className="transition-colors duration-150"
                  />
                  <text
                    x={cx}
                    y={labelY}
                    textAnchor="middle"
                    className="fill-slate-900 text-[11px] font-semibold"
                  >
                    {m.label}
                  </text>
                </g>
              );
            })}
          </svg>
        </section>

        {/* Two-Column Split: Category Breakdown + AI Financial Insight */}
        <div className="mx-4 sm:mx-10 mt-5 grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
          <section className="lg:col-span-6 rounded-2xl bg-white border border-slate-200/80 p-5 sm:p-6 flex flex-col justify-between gap-4">
            <div>
              <h3 className="text-xs font-extrabold tracking-[0.08em] uppercase text-slate-950">
                CATEGORY BREAKDOWN
              </h3>
              <p className="text-xs text-slate-500 mt-1">Where your money went</p>
            </div>

            {exec.categorySlices.length === 0 ? (
              <div className="py-8 text-center text-xs text-slate-500">
                No expenses recorded for this report scope yet.
              </div>
            ) : (
              <div className="flex flex-col sm:flex-row items-center gap-6">
                <div className="relative h-36 w-36 shrink-0 flex items-center justify-center">
                  <svg
                    viewBox="0 0 128 128"
                    className="h-36 w-36 -rotate-90"
                    role="img"
                    aria-label="Category breakdown donut chart"
                  >
                    <circle
                      cx="64"
                      cy="64"
                      r={donutRadius}
                      fill="none"
                      stroke="#e2e8f0"
                      strokeWidth="18"
                    />
                    {exec.categorySlices.map((slice) => {
                      const frac = Math.max(0.015, slice.pct / 100);
                      const dash = donutCircumference * frac;
                      const offset = -donutCircumference * donutCumulative;
                      donutCumulative += frac;
                      const dimmed = activeSliceId !== null && activeSliceId !== slice.categoryId;
                      return (
                        <circle
                          key={slice.categoryId}
                          cx="64"
                          cy="64"
                          r={donutRadius}
                          fill="none"
                          stroke={slice.color}
                          strokeWidth={activeSliceId === slice.categoryId ? "20" : "18"}
                          strokeDasharray={`${dash} ${donutCircumference - dash}`}
                          strokeDashoffset={offset}
                          opacity={dimmed ? 0.45 : 1}
                          onMouseEnter={() => setActiveSliceId(slice.categoryId)}
                          onMouseLeave={() => setActiveSliceId(null)}
                          className="cursor-pointer transition-all duration-200"
                        />
                      );
                    })}
                  </svg>
                  <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center px-2">
                    <span className="font-mono text-sm font-extrabold text-slate-950 tabular-nums leading-tight">
                      {formatMoneyDisplay(exec.totalSpent, hide)}
                    </span>
                    <span className="text-[9px] font-bold tracking-[0.12em] text-slate-500 uppercase mt-0.5">
                      TOTAL
                    </span>
                  </div>
                </div>

                <ul className="w-full min-w-0 space-y-2.5">
                  {exec.categorySlices.map((slice) => {
                    const isFocused = activeSliceId === slice.categoryId;
                    return (
                      <li key={slice.categoryId}>
                        <button
                          type="button"
                          onMouseEnter={() => setActiveSliceId(slice.categoryId)}
                          onMouseLeave={() => setActiveSliceId(null)}
                          onClick={() =>
                            setActiveSliceId((prev) =>
                              prev === slice.categoryId ? null : slice.categoryId,
                            )
                          }
                          className={`w-full flex items-center justify-between gap-3 rounded-lg px-2 py-1 -mx-2 text-left transition-colors ${
                            isFocused ? "bg-slate-50" : "hover:bg-slate-50/70"
                          }`}
                        >
                          <span className="flex items-center gap-2 min-w-0">
                            <span
                              className="h-2.5 w-2.5 rounded-full shrink-0"
                              style={{ backgroundColor: slice.color }}
                              aria-hidden="true"
                            />
                            <span className="text-xs font-semibold text-slate-800 truncate">
                              {slice.name}
                            </span>
                          </span>
                          <span className="font-mono text-xs tabular-nums shrink-0 whitespace-nowrap text-slate-500">
                            <strong className="text-slate-950 font-semibold">
                              {formatMoneyDisplay(slice.amount, hide)}
                            </strong>{" "}
                            · {slice.pct.toFixed(1)}%
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}
          </section>

          <aside className="lg:col-span-6 rounded-2xl bg-[#e9f8f4] border border-[#bce8dd] p-5 sm:p-6 flex flex-col justify-between gap-5">
            <div className="space-y-2.5">
              <h3 className="text-xs font-extrabold tracking-[0.08em] uppercase text-teal-800">
                AI FINANCIAL INSIGHT
              </h3>
              {reportError && <p className="text-xs text-red-600">{reportError}</p>}
              <p className="text-[13px] text-slate-800 leading-relaxed">{exec.insightText}</p>
              {aiReport && aiReport.tips.length > 1 && (
                <ul className="pt-1 space-y-1 text-xs text-teal-950/90 list-disc pl-4">
                  {aiReport.tips.slice(1, 3).map((tip, idx) => (
                    <li key={idx}>{tip}</li>
                  ))}
                </ul>
              )}
            </div>

            <div className="border-t border-[#bce8dd] pt-4 space-y-2">
              <h4 className="text-xs font-extrabold tracking-[0.08em] uppercase text-teal-800">
                SPENDING PATTERN
              </h4>
              <p className="text-[13px] text-slate-800 leading-relaxed">{exec.patternText}</p>
            </div>
          </aside>
        </div>

        {/* Budget Utilization Bar */}
        <section className="mx-4 sm:mx-10 mt-6 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-extrabold tracking-[0.08em] uppercase text-slate-950">
              BUDGET UTILIZATION
            </span>
            <span className="font-mono text-slate-600 tabular-nums">
              {exec.budgetUtilizationText}
            </span>
          </div>
          <div className="h-2 w-full rounded-full bg-slate-200/80 overflow-hidden">
            <div
              className="h-full rounded-full bg-[#14b8a6] transition-[width] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]"
              style={{ width: `${utilizationPct}%` }}
            />
          </div>
        </section>

        {/* Report Footer */}
        <footer className="mx-4 sm:mx-10 mt-6 pt-4 pb-6 border-t border-slate-200 flex flex-wrap items-end justify-between gap-3 text-[11px] text-slate-500">
          <div className="space-y-0.5">
            <div>
              <strong className="text-slate-800 font-semibold">FINTELLEC</strong> · Smarter
              financial decisions
            </div>
            <div>
              Figures and insights are based on your live ledger. Zero-spend months reflect recorded
              values.
            </div>
          </div>
          <div className="font-mono text-slate-600 tabular-nums">1 / 1</div>
        </footer>
      </article>
    </div>
  );
}
