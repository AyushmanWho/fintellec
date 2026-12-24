import { formatINR } from "./studentFinance";
import { buildExecutiveMonthlyReportModel } from "./monthlyReportModel";
import type {
  AnalyticsSummary,
  CategorySpendRow,
  DashboardState,
  ExpenseRecord,
  MonthlyReportSummary,
} from "./dashboardEngine";

export interface ScrollItemMetric {
  id: string;
  top: number;
  height: number;
}

/**
 * Finds the single item centered in front of the user inside a scrollable list.
 * Snaps cleanly to first item at top edge and last item at bottom edge.
 */
export function computeCenteredScrollIndex(params: {
  scrollTop: number;
  viewportHeight: number;
  scrollHeight: number;
  items: readonly ScrollItemMetric[];
}): number {
  const { scrollTop, viewportHeight, scrollHeight, items } = params;
  if (items.length === 0) return -1;
  if (items.length === 1) return 0;

  if (scrollTop <= 2) return 0;
  if (
    viewportHeight > 0 &&
    scrollHeight > viewportHeight &&
    scrollTop + viewportHeight >= scrollHeight - 2
  ) {
    return items.length - 1;
  }

  const viewportCenter = scrollTop + viewportHeight / 2;
  let bestIdx = 0;
  let bestDist = Number.POSITIVE_INFINITY;

  for (let i = 0; i < items.length; i += 1) {
    const itemCenter = items[i].top + items[i].height / 2;
    const dist = Math.abs(itemCenter - viewportCenter);
    if (dist < bestDist) {
      bestDist = dist;
      bestIdx = i;
    }
  }

  return bestIdx;
}

function csvCell(raw: string | number): string {
  const str = String(raw);
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function buildAnalyticsCsv(params: {
  title: string;
  windowLabel: string;
  categoryLabel: string;
  analytics: AnalyticsSummary;
  expenses: readonly ExpenseRecord[];
  categories: readonly CategorySpendRow[];
}): string {
  const { title, windowLabel, categoryLabel, analytics, expenses, categories } = params;
  const lines: string[] = [];

  lines.push(["Fintellec Analytics Export", title].map(csvCell).join(","));
  lines.push(["Window", windowLabel, "Category Scope", categoryLabel].map(csvCell).join(","));
  lines.push("");

  lines.push("Summary Metric,Value");
  lines.push(["Total Spent (INR)", analytics.totalSpent].map(csvCell).join(","));
  lines.push(["Average Period Spend (INR)", analytics.averageSpend].map(csvCell).join(","));
  lines.push(["Budget Usage (%)", `${analytics.budgetUsagePct}%`].map(csvCell).join(","));
  lines.push(["Remaining Budget (INR)", analytics.remainingBudget].map(csvCell).join(","));
  lines.push(["Peak Spending Day", analytics.highestSpendingDay].map(csvCell).join(","));
  lines.push("");

  lines.push("Category,Spent (INR),Monthly Limit (INR),Left (INR),Usage (%),Status");
  for (const row of categories) {
    lines.push(
      [row.budget.name, row.spent, row.budget.limit, row.left, `${row.usedPct}%`, row.status]
        .map(csvCell)
        .join(","),
    );
  }
  lines.push("");

  lines.push("Date,Item,Category,Payment Mode,Amount (INR),Notes");
  for (const exp of expenses) {
    const catName =
      categories.find((c) => c.budget.id === exp.categoryId)?.budget.name ?? exp.categoryId;
    lines.push(
      [exp.date, exp.title, catName, exp.paymentMode, exp.amount, exp.notes].map(csvCell).join(","),
    );
  }

  return lines.join("\n");
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function buildMonthlyReportHtml(params: {
  state: DashboardState;
  report: MonthlyReportSummary;
  recommendations: readonly string[];
  categoryId?: string;
  year?: number;
  aiInsightText?: string;
}): string {
  const { state, report, recommendations, categoryId = "all", year, aiInsightText } = params;
  const exec = buildExecutiveMonthlyReportModel({
    state,
    categoryId,
    year,
    aiInsightOverride: aiInsightText,
  });

  // 12-Month Jan-Dec SVG bar chart
  const chartW = 740;
  const chartH = 166;
  const padL = 24;
  const padR = 24;
  const padT = 26;
  const padB = 28;
  const plotW = chartW - padL - padR;
  const plotH = chartH - padT - padB;
  const step = plotW / 12;
  const barW = 24;
  const maxSpend = exec.peakMonthSpend;

  const gridLinesSvg = [0, 0.33, 0.66, 1]
    .map((ratio) => {
      const y = (padT + plotH * (1 - ratio)).toFixed(1);
      return `<line x1="${padL}" x2="${chartW - padR}" y1="${y}" y2="${y}" stroke="#e2e8f0" stroke-width="1" />`;
    })
    .join("");

  const barsSvg = exec.months
    .map((m, idx) => {
      const cx = padL + step * idx + step / 2;
      const labelY = chartH - 8;
      if (m.spend <= 0) {
        return `
          <circle cx="${cx.toFixed(1)}" cy="${(padT + plotH - 4).toFixed(1)}" r="2.2" fill="#cbd5e1" />
          <text x="${cx.toFixed(1)}" y="${labelY}" text-anchor="middle" fill="#64748b" font-size="10.5">${m.label}</text>`;
      }
      const h = Math.max(12, (m.spend / maxSpend) * plotH);
      const y = padT + plotH - h;
      return `
        <text x="${cx.toFixed(1)}" y="${Math.max(14, y - 7).toFixed(1)}" text-anchor="middle" fill="#0d9488" font-size="10.5" font-weight="700">${escapeHtml(m.shortLabel)}</text>
        <rect x="${(cx - barW / 2).toFixed(1)}" y="${y.toFixed(1)}" width="${barW}" height="${h.toFixed(1)}" rx="5" fill="#14b8a6" />
        <text x="${cx.toFixed(1)}" y="${labelY}" text-anchor="middle" fill="#0f172a" font-size="10.5" font-weight="600">${m.label}</text>`;
    })
    .join("");

  // Category Breakdown SVG Donut
  const r = 46;
  const circ = 2 * Math.PI * r;
  let cumulative = 0;
  const donutSegmentsSvg =
    exec.categorySlices.length === 0
      ? `<circle cx="64" cy="64" r="${r}" fill="none" stroke="#e2e8f0" stroke-width="18" />`
      : exec.categorySlices
          .map((slice) => {
            const frac = Math.max(0.015, slice.pct / 100);
            const dash = circ * frac;
            const offset = -circ * cumulative;
            cumulative += frac;
            return `<circle cx="64" cy="64" r="${r}" fill="none" stroke="${slice.color}" stroke-width="18" stroke-dasharray="${dash.toFixed(2)} ${(circ - dash).toFixed(2)}" stroke-dashoffset="${offset.toFixed(2)}" transform="rotate(-90 64 64)" />`;
          })
          .join("");

  const legendHtml =
    exec.categorySlices.length === 0
      ? `<div class="empty-note">No category spending recorded for this period.</div>`
      : exec.categorySlices
          .map(
            (slice) => `
            <div class="legend-row">
              <div class="legend-left">
                <span class="dot" style="background:${slice.color}"></span>
                <span class="cat-name">${escapeHtml(slice.name)}</span>
              </div>
              <div class="legend-right">
                <strong>${formatINR(slice.amount)}</strong>
                <span class="sep">·</span>
                <span>${slice.pct.toFixed(1)}%</span>
              </div>
            </div>`,
          )
          .join("");

  const categoryComparisonRowsHtml = report.categoryBreakdown
    .map(
      (row) => `
      <tr>
        <td>${escapeHtml(row.budget.name)}</td>
        <td class="num">${formatINR(row.spent)}</td>
        <td class="num">${formatINR(row.budget.limit)}</td>
        <td class="num">${formatINR(row.left)}</td>
        <td class="num">${row.usedPct}% (${escapeHtml(row.status)})</td>
      </tr>`,
    )
    .join("");

  const recsHtml = recommendations
    .map((tip, idx) => `<li><strong>0${idx + 1}.</strong> ${escapeHtml(tip)}</li>`)
    .join("");

  const utilizationFill = Math.min(100, Math.max(0, exec.budgetUsedPct));

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>Fintellec Monthly Expense Report — ${escapeHtml(exec.periodLabel)}</title>
  <style>
    @page { size: A4; margin: 0; }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 0;
      background: #f5f7fb;
      color: #0f172a;
      font-family: "Manrope", "Plus Jakarta Sans", -apple-system, BlinkMacSystemFont, sans-serif;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .sheet {
      max-width: 820px;
      margin: 0 auto 36px;
      background: #f5f7fb;
    }
    .hero {
      position: relative;
      overflow: hidden;
      background: #10192d;
      color: #ffffff;
      padding: 38px 44px 72px;
    }
    .hero-circle-1 {
      position: absolute;
      top: -64px;
      right: -46px;
      width: 220px;
      height: 220px;
      border-radius: 999px;
      background: rgba(20, 184, 166, 0.14);
    }
    .hero-circle-2 {
      position: absolute;
      top: 118px;
      right: 54px;
      width: 170px;
      height: 170px;
      border-radius: 999px;
      background: rgba(20, 184, 166, 0.08);
    }
    .hero-top {
      position: relative;
      display: flex;
      justify-content: space-between;
      align-items: center;
      font-size: 12px;
      font-weight: 700;
      letter-spacing: 0.08em;
      text-transform: uppercase;
      margin-bottom: 24px;
    }
    .brand { color: #14e2a8; }
    .sub-brand { color: #cbd5e1; font-size: 11px; }
    .hero h1 {
      position: relative;
      margin: 0;
      font-size: 36px;
      line-height: 1.1;
      font-weight: 800;
      letter-spacing: -0.02em;
    }
    .hero-scope {
      position: relative;
      margin-top: 14px;
      font-size: 12px;
      font-weight: 700;
      letter-spacing: 0.08em;
      color: #cbd5e1;
      text-transform: uppercase;
    }
    .hero-meta {
      position: relative;
      display: flex;
      justify-content: space-between;
      align-items: flex-end;
      gap: 16px;
      margin-top: 28px;
      font-size: 12px;
    }
    .meta-kicker { color: #94a3b8; margin-bottom: 4px; }
    .meta-name { font-size: 15px; font-weight: 700; color: #ffffff; }
    .meta-ts { color: #94a3b8; font-variant-numeric: tabular-nums; }
    .body { padding: 0 44px 36px; }
    .kpi-grid {
      position: relative;
      z-index: 2;
      margin-top: -42px;
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 14px;
    }
    .card {
      background: #ffffff;
      border: 1px solid #e2e8f0;
      border-radius: 16px;
      padding: 18px 20px;
    }
    .kpi-label {
      font-size: 10.5px;
      font-weight: 700;
      letter-spacing: 0.06em;
      text-transform: uppercase;
      color: #64748b;
    }
    .kpi-value {
      margin-top: 8px;
      font-size: 26px;
      font-weight: 800;
      color: #0f172a;
      font-variant-numeric: tabular-nums;
      letter-spacing: -0.02em;
    }
    .kpi-sub {
      margin-top: 6px;
      font-size: 11px;
      color: #64748b;
      font-variant-numeric: tabular-nums;
    }
    .trend-card {
      margin-top: 20px;
      padding: 20px 22px;
    }
    .card-head {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 10px;
    }
    .section-title {
      font-size: 12px;
      font-weight: 800;
      letter-spacing: 0.06em;
      text-transform: uppercase;
      color: #0f172a;
      margin: 0;
    }
    .section-total {
      font-size: 12px;
      font-weight: 700;
      color: #64748b;
      font-variant-numeric: tabular-nums;
    }
    .split-grid {
      margin-top: 20px;
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 16px;
    }
    .cat-sub { font-size: 11.5px; color: #64748b; margin-top: 4px; margin-bottom: 14px; }
    .donut-wrap {
      display: flex;
      align-items: center;
      gap: 18px;
    }
    .donut-box {
      position: relative;
      width: 128px;
      height: 128px;
      flex-shrink: 0;
    }
    .donut-center {
      position: absolute;
      inset: 0;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      text-align: center;
    }
    .donut-center strong { font-size: 15px; font-weight: 800; color: #0f172a; font-variant-numeric: tabular-nums; }
    .donut-center span { font-size: 9px; font-weight: 700; letter-spacing: 0.08em; color: #64748b; margin-top: 2px; }
    .legend { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 10px; }
    .legend-row { display: flex; align-items: center; justify-content: space-between; gap: 8px; font-size: 12px; }
    .legend-left { display: flex; align-items: center; gap: 7px; min-width: 0; }
    .dot { width: 8px; height: 8px; border-radius: 999px; flex-shrink: 0; }
    .cat-name { font-weight: 600; color: #1e293b; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .legend-right { display: flex; align-items: center; gap: 4px; color: #64748b; font-size: 11.5px; font-variant-numeric: tabular-nums; white-space: nowrap; }
    .legend-right strong { color: #0f172a; font-weight: 700; }
    .insight-card {
      background: #e9f8f4;
      border: 1px solid #bce8dd;
      border-radius: 16px;
      padding: 20px 22px;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      gap: 16px;
    }
    .insight-kicker {
      font-size: 11.5px;
      font-weight: 800;
      letter-spacing: 0.06em;
      text-transform: uppercase;
      color: #0f766e;
      margin: 0 0 8px;
    }
    .insight-body { margin: 0; font-size: 12.5px; line-height: 1.55; color: #1e293b; }
    .insight-divider { border: 0; border-top: 1px solid #bce8dd; margin: 0; }
    .util-wrap { margin-top: 20px; }
    .util-head { display: flex; justify-content: space-between; align-items: center; font-size: 11.5px; margin-bottom: 8px; }
    .util-track { height: 7px; border-radius: 999px; background: #e2e8f0; overflow: hidden; }
    .util-fill { height: 100%; border-radius: 999px; background: #14b8a6; }
    .detail-card { margin-top: 20px; padding: 18px 20px; }
    table { width: 100%; border-collapse: collapse; font-size: 12px; margin-top: 8px; }
    th, td { text-align: left; padding: 7px 6px; border-bottom: 1px solid #e2e8f0; }
    th { font-size: 10px; color: #64748b; text-transform: uppercase; letter-spacing: 0.05em; }
    .num { text-align: right; font-variant-numeric: tabular-nums; }
    ul { margin: 10px 0 0; padding-left: 18px; font-size: 12px; color: #334155; }
    li { margin-bottom: 5px; }
    .footer {
      margin-top: 22px;
      padding-top: 14px;
      border-top: 1px solid #cbd5e1;
      display: flex;
      justify-content: space-between;
      align-items: flex-end;
      gap: 16px;
      font-size: 11px;
      color: #64748b;
    }
    .footer strong { color: #1e293b; }
    .empty-note { font-size: 12px; color: #64748b; }
  </style>
</head>
<body>
  <article class="sheet">
    <header class="hero">
      <div class="hero-circle-1"></div>
      <div class="hero-circle-2"></div>
      <div class="hero-top">
        <span class="brand">FINTELLEC</span>
        <span class="sub-brand">FINANCIAL INTELLIGENCE</span>
      </div>
      <h1>Monthly Expense<br />Report</h1>
      <div class="hero-scope">${escapeHtml(exec.scopeLabel)} · ${escapeHtml(exec.periodLabel)}</div>
      <div class="hero-meta">
        <div>
          <div class="meta-kicker">Prepared for</div>
          <div class="meta-name">${escapeHtml(exec.preparedFor)}</div>
        </div>
        <div class="meta-ts">Source timestamp: ${escapeHtml(exec.generatedDateLabel)} · ${escapeHtml(exec.generatedTimeLabel)}</div>
      </div>
    </header>

    <main class="body">
      <section class="kpi-grid">
        <div class="card">
          <div class="kpi-label">TOTAL SPENT</div>
          <div class="kpi-value">${formatINR(exec.totalSpent)}</div>
          <div class="kpi-sub">${exec.categoryId === "all" ? "Across all categories" : escapeHtml(exec.scopeLabel)}</div>
        </div>
        <div class="card">
          <div class="kpi-label">BUDGET REMAINING</div>
          <div class="kpi-value">${formatINR(exec.budgetRemaining)}</div>
          <div class="kpi-sub">From ${formatINR(exec.totalBudget)} total budget</div>
        </div>
        <div class="card">
          <div class="kpi-label">BUDGET USED</div>
          <div class="kpi-value">${exec.budgetUsedPct.toFixed(1)}%</div>
          <div class="kpi-sub">${exec.budgetRemainingPct.toFixed(1)}% still available</div>
        </div>
      </section>

      <section class="card trend-card">
        <div class="card-head">
          <h2 class="section-title">MONTHLY SPENDING TREND</h2>
          <span class="section-total">TOTAL ${formatINR(exec.totalSpent)}</span>
        </div>
        <svg viewBox="0 0 ${chartW} ${chartH}" style="width:100%;height:auto;display:block;" role="img" aria-label="Monthly spending trend Jan through Dec">
          ${gridLinesSvg}
          ${barsSvg}
        </svg>
      </section>

      <section class="split-grid">
        <div class="card">
          <h2 class="section-title">CATEGORY BREAKDOWN</h2>
          <div class="cat-sub">Where your money went</div>
          <div class="donut-wrap">
            <div class="donut-box">
              <svg viewBox="0 0 128 128" width="128" height="128">
                ${donutSegmentsSvg}
              </svg>
              <div class="donut-center">
                <strong>${formatINR(exec.totalSpent)}</strong>
                <span>TOTAL</span>
              </div>
            </div>
            <div class="legend">${legendHtml}</div>
          </div>
        </div>

        <aside class="insight-card">
          <div>
            <h2 class="insight-kicker">AI FINANCIAL INSIGHT</h2>
            <p class="insight-body">${escapeHtml(exec.insightText)}</p>
          </div>
          <hr class="insight-divider" />
          <div>
            <h3 class="insight-kicker">SPENDING PATTERN</h3>
            <p class="insight-body">${escapeHtml(exec.patternText)}</p>
          </div>
        </aside>
      </section>

      <section class="util-wrap">
        <div class="util-head">
          <strong class="section-title">BUDGET UTILIZATION</strong>
          <span class="section-total">${escapeHtml(exec.budgetUtilizationText)}</span>
        </div>
        <div class="util-track">
          <div class="util-fill" style="width:${utilizationFill}%"></div>
        </div>
      </section>

      <section class="card detail-card">
        <h2 class="section-title">Monthly Category Comparison</h2>
        <table>
          <thead>
            <tr><th>Category</th><th class="num">Spent</th><th class="num">Cap</th><th class="num">Left</th><th class="num">Usage</th></tr>
          </thead>
          <tbody>${categoryComparisonRowsHtml}</tbody>
        </table>
        <ul>${recsHtml}</ul>
      </section>

      <footer class="footer">
        <div>
          <div><strong>FINTELLEC</strong> · Smarter financial decisions</div>
          <div>Figures and insights are based on your live ledger. Zero-spend months reflect recorded values.</div>
        </div>
        <div>1 / 1</div>
      </footer>
    </main>
  </article>
</body>
</html>`;
}
