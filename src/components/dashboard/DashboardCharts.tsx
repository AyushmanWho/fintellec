import { useEffect, useState } from "react";
import { formatINR } from "../../lib/studentFinance";
import {
  formatMoneyDisplay,
  type CashflowMonthPoint,
  type CategorySpendRow,
  type DailyPulsePoint,
  type PaymentModeShare,
  type PieSliceItem,
  type SIPProjection,
} from "../../lib/dashboardEngine";
import { AnimatedInt, AnimatedMoney } from "./DashboardMotion";
import { DashboardGlyph } from "./DashboardIcons";

const SERIES_COLORS = [
  "#0f172a",
  "#0d9488",
  "#334155",
  "#14b8a6",
  "#64748b",
  "#0f766e",
  "#475569",
];

function shortINR(v: number): string {
  if (v >= 100000) return `₹${(v / 100000).toFixed(1)}L`;
  if (v >= 1000) return `₹${Math.round(v / 1000)}k`;
  return `₹${Math.round(v)}`;
}

export function CashflowChart({
  data,
  hideBalance,
}: {
  data: CashflowMonthPoint[];
  hideBalance: boolean;
}) {
  const earlyHasActivity = data.slice(0, 6).some((d) => d.spend > 0);
  const [range, setRange] = useState<"6m" | "12m">(earlyHasActivity ? "12m" : "6m");
  const [chartMode, setChartMode] = useState<"bars" | "trend">("bars");
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  const visibleData = range === "6m" ? data.slice(-6) : data;
  const rawMax = Math.max(
    1000,
    ...visibleData.map((d) => Math.max(d.spend, d.save)),
  );
  const maxVal = Math.ceil((rawMax * 1.18) / 500) * 500;
  const totalSpend = visibleData.reduce((s, d) => s + d.spend, 0);
  const totalSave = visibleData.reduce((s, d) => s + d.save, 0);
  const activeMonths = Math.max(1, visibleData.filter((d) => d.spend > 0 || d.save > 0).length);
  const avgSpend = Math.round(totalSpend / activeMonths);
  const avgSave = Math.round(totalSave / activeMonths);
  const windowSaveRate =
    totalSpend + totalSave > 0
      ? Math.round((totalSave / (totalSpend + totalSave)) * 100)
      : 0;

  const w = 680;
  const h = 242;
  const padL = 48;
  const padR = 36;
  const padT = 26;
  const padB = 30;
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;
  const step = plotW / Math.max(1, visibleData.length);
  const barW =
    range === "6m" ? Math.min(24, step * 0.25) : Math.min(14, Math.max(7, step * 0.28));

  const safeHover = hoverIdx !== null && hoverIdx < visibleData.length ? hoverIdx : null;
  const activeIndex = safeHover !== null ? safeHover : visibleData.length - 1;
  const active = visibleData[activeIndex];
  const activeTotal = active ? active.spend + active.save : 0;
  const activeSavePct =
    active && activeTotal > 0 ? Math.round((active.save / activeTotal) * 100) : 0;

  const toX = (idx: number) => padL + step * idx + step * 0.5;
  const toY = (val: number) => padT + plotH - (val / maxVal) * plotH;

  const avgSpendY = toY(avgSpend);

  const saveCoords = visibleData.map((d, idx) => ({ x: toX(idx), y: toY(d.save) }));
  const spendCoords = visibleData.map((d, idx) => ({ x: toX(idx), y: toY(d.spend) }));
  const saveLinePoints = saveCoords.map((c) => `${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(" ");
  const spendLinePoints = spendCoords.map((c) => `${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(" ");

  const buildAreaPath = (coords: Array<{ x: number; y: number }>) => {
    if (coords.length < 2) return "";
    return `M ${coords[0].x.toFixed(1)},${(padT + plotH).toFixed(1)} L ${coords
      .map((c) => `${c.x.toFixed(1)},${c.y.toFixed(1)}`)
      .join(" L ")} L ${coords[coords.length - 1].x.toFixed(1)},${(padT + plotH).toFixed(1)} Z`;
  };
  const saveAreaPath = buildAreaPath(saveCoords);
  const spendAreaPath = buildAreaPath(spendCoords);

  return (
    <div className="space-y-4">
      {/* Interactive Window Controls & Live Month Readout */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3.5 text-xs text-slate-600">
          <span className="inline-flex items-center gap-1.5 font-medium text-slate-800">
            <span className="h-2.5 w-2.5 rounded-xs bg-[#0f172a]" aria-hidden="true" />
            Spend
          </span>
          <span className="inline-flex items-center gap-1.5 font-medium text-slate-800">
            <span className="h-2.5 w-2.5 rounded-xs bg-[#0d9488]" aria-hidden="true" />
            Save
          </span>
          <span className="hidden sm:inline-flex items-center gap-1.5 text-slate-400">
            <span className="w-3.5 border-t border-dashed border-slate-400" aria-hidden="true" />
            Avg spend
          </span>
        </div>

        <div className="flex items-center gap-2">
          <div className="inline-flex items-center p-0.5 rounded-lg bg-slate-100 border border-slate-200/80">
            {(
              [
                { id: "bars", label: "Bars" },
                { id: "trend", label: "Trend" },
              ] as const
            ).map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setChartMode(m.id)}
                aria-pressed={chartMode === m.id}
                className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors whitespace-nowrap ${
                  chartMode === m.id
                    ? "bg-white text-slate-950 shadow-2xs"
                    : "text-slate-500 hover:text-slate-900"
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>

          <div className="inline-flex items-center p-0.5 rounded-lg bg-slate-100 border border-slate-200/80">
            {(["6m", "12m"] as const).map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => {
                  setRange(r);
                  setHoverIdx(null);
                }}
                aria-pressed={range === r}
                className={`px-2.5 py-1 rounded-md text-[11px] font-mono font-semibold transition-colors whitespace-nowrap ${
                  range === r
                    ? "bg-white text-slate-950 shadow-2xs"
                    : "text-slate-500 hover:text-slate-900"
                }`}
              >
                {r.toUpperCase()}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Compact 3-Metric Window Summary Strip + Active Month Inspector */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 rounded-xl bg-slate-50/80 border border-slate-200/70 px-3.5 py-2.5 text-xs">
        <div>
          <div className="text-[11px] text-slate-500">Avg spend</div>
          <div className="font-mono font-semibold text-slate-950 tabular-nums mt-0.5">
            <AnimatedMoney value={avgSpend} hideBalance={hideBalance} durationMs={320} />
          </div>
        </div>
        <div>
          <div className="text-[11px] text-slate-500">Avg saved</div>
          <div className="font-mono font-semibold text-teal-700 tabular-nums mt-0.5">
            <AnimatedMoney value={avgSave} hideBalance={hideBalance} durationMs={320} />
          </div>
        </div>
        <div>
          <div className="text-[11px] text-slate-500">Total saved</div>
          <div className="font-mono font-semibold text-slate-950 tabular-nums mt-0.5">
            <AnimatedInt value={windowSaveRate} suffix="% saved" durationMs={320} />
          </div>
        </div>
        {active && (
          <div className="sm:border-l sm:border-slate-200/90 sm:pl-3">
            <div className="text-[11px] text-slate-500">
              {active.label} ·{" "}
              <span className="font-mono font-semibold text-teal-700 tabular-nums">
                {activeSavePct}% saved
              </span>
            </div>
            <div className="font-mono text-[11px] font-semibold text-slate-950 tabular-nums mt-0.5 truncate">
              <AnimatedMoney value={active.spend} hideBalance={hideBalance} durationMs={220} />
              <span className="mx-1 text-slate-300">/</span>
              <span className="text-teal-700">
                <AnimatedMoney value={active.save} hideBalance={hideBalance} durationMs={220} />
              </span>
            </div>
          </div>
        )}
      </div>

      {/* Main Enhanced Cashflow SVG */}
      <svg
        viewBox={`0 0 ${w} ${h}`}
        className="w-full h-58 overflow-visible"
        role="img"
        aria-label="Cashflow trend comparing monthly spend and savings"
      >
        <defs>
          <linearGradient id="cashSpendBar" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#0f172a" />
            <stop offset="100%" stopColor="#334155" />
          </linearGradient>
          <linearGradient id="cashSaveBar" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#0d9488" />
            <stop offset="100%" stopColor="#14b8a6" />
          </linearGradient>
          <linearGradient id="cashSaveArea" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#0d9488" stopOpacity="0.24" />
            <stop offset="100%" stopColor="#0d9488" stopOpacity="0.01" />
          </linearGradient>
          <linearGradient id="cashSpendArea" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#0f172a" stopOpacity="0.16" />
            <stop offset="100%" stopColor="#0f172a" stopOpacity="0.01" />
          </linearGradient>
        </defs>

        {/* Horizontal Reference Gridlines */}
        {[0, 0.33, 0.66, 1].map((ratio) => {
          const y = padT + plotH * (1 - ratio);
          const tickVal = Math.round(maxVal * ratio);
          return (
            <g key={ratio}>
              <line
                x1={padL}
                x2={w - padR}
                y1={y}
                y2={y}
                stroke={ratio === 0 ? "rgba(15,23,42,0.16)" : "rgba(15,23,42,0.06)"}
                strokeDasharray={ratio === 0 ? undefined : "3 3"}
              />
              <text
                x={padL - 8}
                y={y + 3.5}
                textAnchor="end"
                className="fill-slate-400 font-mono text-[10px]"
              >
                {hideBalance ? "••" : shortINR(tickVal)}
              </text>
            </g>
          );
        })}

        {/* Average Spend Benchmark Line */}
        {avgSpend > 0 && (
          <g className="pointer-events-none">
            <line
              x1={padL}
              x2={w - padR}
              y1={avgSpendY}
              y2={avgSpendY}
              stroke="#64748b"
              strokeOpacity={0.5}
              strokeWidth="1.2"
              strokeDasharray="4 4"
            />
            <text
              x={w - padR + 5}
              y={avgSpendY + 3.5}
              className="fill-slate-500 font-mono text-[9px] font-semibold"
            >
              Avg
            </text>
          </g>
        )}

        <g key={`${range}-${chartMode}`}>
          {chartMode === "trend" && (
            <>
              {saveAreaPath && (
                <path d={saveAreaPath} fill="url(#cashSaveArea)" className="dash-area-fade" />
              )}
              {spendAreaPath && (
                <path d={spendAreaPath} fill="url(#cashSpendArea)" className="dash-area-fade" />
              )}
              {visibleData.length > 1 && (
                <>
                  <polyline
                    fill="none"
                    stroke="#0d9488"
                    strokeWidth="2.4"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    pathLength={1}
                    points={saveLinePoints}
                    className="dash-line-draw pointer-events-none"
                  />
                  <polyline
                    fill="none"
                    stroke="#0f172a"
                    strokeWidth="2.1"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    pathLength={1}
                    points={spendLinePoints}
                    className="dash-line-draw pointer-events-none"
                  />
                </>
              )}
            </>
          )}

          {/* Interactive Month Columns */}
          {visibleData.map((d, idx) => {
            const cx = toX(idx);
            const spendH = d.spend > 0 ? Math.max(4, (d.spend / maxVal) * plotH) : 2;
            const saveH = d.save > 0 ? Math.max(4, (d.save / maxVal) * plotH) : 2;
            const spendTop = padT + plotH - spendH;
            const saveTop = padT + plotH - saveH;
            const saveY = toY(d.save);
            const spendY = toY(d.spend);
            const isFocused = activeIndex === idx;
            const isHovered = safeHover === idx;
            const hasValues = d.spend > 0 || d.save > 0;
            const gap = 2;
            const spendX = cx - barW - gap / 2;
            const saveX = cx + gap / 2;

            return (
              <g
                key={d.monthKey}
                onMouseEnter={() => setHoverIdx(idx)}
                onMouseLeave={() => setHoverIdx(null)}
                onClick={() => setHoverIdx(idx)}
                className="cursor-pointer"
              >
                <rect
                  x={cx - step * 0.45}
                  y={padT}
                  width={step * 0.9}
                  height={plotH}
                  fill={isHovered ? "rgba(15,23,42,0.035)" : "transparent"}
                  rx={6}
                />

                {isFocused && (
                  <line
                    x1={cx}
                    x2={cx}
                    y1={padT}
                    y2={padT + plotH}
                    stroke={chartMode === "bars" ? "rgba(15,23,42,0.14)" : "rgba(13,148,136,0.22)"}
                    strokeWidth="1"
                    strokeDasharray="2 2"
                    className="pointer-events-none"
                  />
                )}

                {chartMode === "bars" ? (
                  <>
                    <rect
                      x={spendX}
                      y={spendTop}
                      width={barW}
                      height={spendH}
                      rx={d.spend > 0 ? 4 : 1}
                      fill={
                        d.spend === 0
                          ? "#cbd5e1"
                          : isHovered
                            ? "#020617"
                            : "url(#cashSpendBar)"
                      }
                      style={{ animationDelay: `${idx * 22}ms` }}
                      className="dash-bar-grow dash-bar-morph"
                    />
                    <rect
                      x={saveX}
                      y={saveTop}
                      width={barW}
                      height={saveH}
                      rx={d.save > 0 ? 4 : 1}
                      fill={
                        d.save === 0
                          ? "#cbd5e1"
                          : isHovered
                            ? "#0f766e"
                            : "url(#cashSaveBar)"
                      }
                      style={{ animationDelay: `${idx * 22 + 40}ms` }}
                      className="dash-bar-grow dash-bar-morph"
                    />
                    {isFocused && !hideBalance && hasValues && (
                      <>
                        {d.spend > 0 && (
                          <text
                            x={spendX + barW / 2}
                            y={Math.max(12, spendTop - 6)}
                            textAnchor="middle"
                            className="fill-slate-900 font-mono text-[9.5px] font-bold pointer-events-none tabular-nums"
                          >
                            {shortINR(d.spend)}
                          </text>
                        )}
                        {d.save > 0 && (
                          <text
                            x={saveX + barW / 2}
                            y={Math.max(12, saveTop - 6)}
                            textAnchor="middle"
                            className="fill-teal-700 font-mono text-[9.5px] font-bold pointer-events-none tabular-nums"
                          >
                            {shortINR(d.save)}
                          </text>
                        )}
                      </>
                    )}
                  </>
                ) : (
                  <>
                    <circle
                      cx={cx}
                      cy={saveY}
                      r={isFocused ? 4.5 : 2.8}
                      fill="#0d9488"
                      stroke="#ffffff"
                      strokeWidth="1.5"
                      className="pointer-events-none"
                    />
                    <circle
                      cx={cx}
                      cy={spendY}
                      r={isFocused ? 4 : 2.6}
                      fill="#0f172a"
                      stroke="#ffffff"
                      strokeWidth="1.5"
                      className="pointer-events-none"
                    />
                    {isFocused && !hideBalance && hasValues && (
                      <text
                        x={cx}
                        y={Math.max(12, Math.min(saveY, spendY) - 9)}
                        textAnchor="middle"
                        className="fill-teal-700 font-mono text-[9.5px] font-bold pointer-events-none tabular-nums"
                      >
                        {shortINR(d.save)}
                      </text>
                    )}
                  </>
                )}

                <text
                  x={cx}
                  y={h - 8}
                  textAnchor="middle"
                  className={`font-mono text-[10px] ${
                    isFocused ? "fill-slate-950 font-semibold" : "fill-slate-500"
                  }`}
                >
                  {d.label}
                </text>
              </g>
            );
          })}
        </g>
      </svg>
    </div>
  );
}

export function BudgetHealthRing({
  usedPct,
  label,
  spent,
  limit,
  hideBalance,
}: {
  usedPct: number;
  label: "Healthy" | "Watch" | "Over Budget";
  spent: number;
  limit: number;
  hideBalance: boolean;
}) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    const id = window.requestAnimationFrame(() => setMounted(true));
    return () => window.cancelAnimationFrame(id);
  }, []);

  const clamped = Math.max(0, Math.min(100, usedPct));
  const r = 56;
  const circ = 2 * Math.PI * r;
  const offset = circ * (1 - (mounted ? clamped : 0) / 100);
  const strokeColor =
    label === "Over Budget" ? "#dc2626" : label === "Watch" ? "#d97706" : "#0d9488";

  return (
    <div className="flex flex-col items-center justify-center py-2">
      <div className="relative h-36 w-36 flex items-center justify-center">
        <svg viewBox="0 0 140 140" className="h-36 w-36 -rotate-90" aria-hidden="true">
          <circle
            cx="70"
            cy="70"
            r={r}
            fill="none"
            stroke="rgba(15,23,42,0.08)"
            strokeWidth="10"
          />
          <circle
            cx="70"
            cy="70"
            r={r}
            fill="none"
            stroke={strokeColor}
            strokeWidth="10"
            strokeLinecap="round"
            strokeDasharray={circ}
            strokeDashoffset={offset}
            className="transition-[stroke-dashoffset,stroke] duration-700 ease-[cubic-bezier(0.22,1,0.36,1)]"
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className="font-mono text-2xl font-semibold tracking-tight text-slate-900 tabular-nums">
            <AnimatedInt value={usedPct} suffix="%" durationMs={460} />
          </span>
          <span
            className={`text-[11px] font-semibold tracking-wide ${
              label === "Over Budget"
                ? "text-red-600"
                : label === "Watch"
                  ? "text-amber-700"
                  : "text-teal-700"
            }`}
          >
            {label}
          </span>
        </div>
      </div>
      <p className="mt-2 text-center text-xs text-slate-600 leading-relaxed">
        Spent{" "}
        <strong className="font-mono tabular-nums text-slate-900">
          <AnimatedMoney value={spent} hideBalance={hideBalance} />
        </strong>{" "}
        out of{" "}
        <strong className="font-mono tabular-nums text-slate-900">
          <AnimatedMoney value={limit} hideBalance={hideBalance} />
        </strong>{" "}
        budget.
      </p>
    </div>
  );
}

export function AnalyticsTrendChart({
  series,
  hideBalance,
}: {
  series: Array<{ label: string; amount: number }>;
  hideBalance: boolean;
}) {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const rawMax = Math.max(500, ...series.map((s) => s.amount));
  const maxVal = Math.ceil((rawMax * 1.18) / 250) * 250;
  const nonZero = series.filter((s) => s.amount > 0);
  const avgVal =
    nonZero.length > 0
      ? Math.round(nonZero.reduce((sum, s) => sum + s.amount, 0) / nonZero.length)
      : 0;
  const peakIdx = series.reduce(
    (best, cur, idx) => (cur.amount > (series[best]?.amount ?? -1) ? idx : best),
    0,
  );
  const peakItem = series[peakIdx];

  const w = 640;
  const h = 224;
  const padL = 48;
  const padR = 38;
  const padT = 24;
  const padB = 30;
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;
  const step = plotW / Math.max(1, series.length);
  const barW = Math.min(28, Math.max(8, step * 0.52));
  const active = hoverIdx !== null ? series[hoverIdx] : peakItem ?? null;
  const avgY = padT + plotH - (avgVal / maxVal) * plotH;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-50/90 border border-slate-200/70 px-3.5 py-2 text-xs">
        <div className="text-slate-600">
          {peakItem && peakItem.amount > 0 ? (
            <>
              Peak in <strong className="text-slate-950">{peakItem.label}</strong> (
              <span className="font-semibold text-slate-950 tabular-nums">
                {formatMoneyDisplay(peakItem.amount, hideBalance)}
              </span>
              ) · Avg{" "}
              <span className="font-semibold text-slate-900 tabular-nums">
                {formatMoneyDisplay(avgVal, hideBalance)}
              </span>
            </>
          ) : (
            "No expenses added for this period."
          )}
        </div>
        {active && (
          <span className="tabular-nums text-slate-950 font-semibold">
            {active.label}: <AnimatedMoney value={active.amount} hideBalance={hideBalance} durationMs={220} />
          </span>
        )}
      </div>

      <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-56 overflow-visible" role="img" aria-label="Spend trend bar chart">
        {[0, 0.5, 1].map((ratio) => {
          const y = padT + plotH * (1 - ratio);
          return (
            <g key={ratio}>
              <line
                x1={padL}
                x2={w - padR}
                y1={y}
                y2={y}
                stroke={ratio === 0 ? "rgba(15,23,42,0.16)" : "rgba(15,23,42,0.07)"}
                strokeDasharray={ratio === 0 ? undefined : "3 3"}
              />
              <text x={padL - 8} y={y + 4} textAnchor="end" className="fill-slate-500 text-[10px] font-medium tabular-nums">
                {hideBalance ? "••" : shortINR(maxVal * ratio)}
              </text>
            </g>
          );
        })}

        {avgVal > 0 && (
          <g className="pointer-events-none">
            <line
              x1={padL}
              x2={w - padR}
              y1={avgY}
              y2={avgY}
              stroke="#64748b"
              strokeWidth="1.2"
              strokeDasharray="4 4"
            />
            <text
              x={w - padR + 5}
              y={avgY + 3.5}
              className="fill-slate-600 text-[9.5px] font-semibold"
            >
              Avg
            </text>
          </g>
        )}

        <g key={`${series.length}-${series[0]?.label ?? "empty"}`}>
          {series.map((s, idx) => {
            const cx = padL + step * idx + step * 0.5;
            const barH = (s.amount / maxVal) * plotH;
            const barTop = padT + plotH - Math.max(3, barH);
            const isHovered = hoverIdx === idx;
            const isPeak = idx === peakIdx && s.amount > 0;
            const showLabel = series.length <= 12 || idx % 2 === 0 || isHovered || isPeak;
            const showValueAbove = !hideBalance && s.amount > 0 && (isHovered || (hoverIdx === null && isPeak));
            return (
              <g
                key={`${s.label}-${idx}`}
                onMouseEnter={() => setHoverIdx(idx)}
                onMouseLeave={() => setHoverIdx(null)}
                onClick={() => setHoverIdx(idx)}
                className="cursor-pointer"
              >
                <rect
                  x={cx - step * 0.45}
                  y={padT}
                  width={step * 0.9}
                  height={plotH}
                  fill={isHovered ? "rgba(15,23,42,0.03)" : "transparent"}
                  rx={4}
                />
                <rect
                  x={cx - barW / 2}
                  y={s.amount === 0 ? padT + plotH - 2 : barTop}
                  width={barW}
                  height={s.amount === 0 ? 2 : Math.max(4, barH)}
                  rx={s.amount === 0 ? 1 : 4}
                  fill={s.amount === 0 ? "#cbd5e1" : isHovered ? "#0d9488" : isPeak ? "#0f172a" : "#1e293b"}
                  style={{ animationDelay: `${Math.min(idx * 20, 260)}ms` }}
                  className="dash-bar-grow dash-bar-morph"
                />
                {showValueAbove && (
                  <text
                    x={cx}
                    y={Math.max(11, barTop - 6)}
                    textAnchor="middle"
                    className="fill-slate-950 text-[10px] font-bold tabular-nums pointer-events-none"
                  >
                    {shortINR(s.amount)}
                  </text>
                )}
                {showLabel && (
                  <text
                    x={cx}
                    y={h - 8}
                    textAnchor="middle"
                    className={`text-[10px] tabular-nums ${
                      isHovered || isPeak ? "fill-slate-950 font-semibold" : "fill-slate-500"
                    }`}
                  >
                    {s.label}
                  </text>
                )}
              </g>
            );
          })}
        </g>
      </svg>
    </div>
  );
}

export function CategoryShareDonut({
  shares,
  hideBalance,
}: {
  shares: Array<{ categoryId: string; name: string; icon: string; amount: number; pct: number }>;
  hideBalance: boolean;
}) {
  if (shares.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-10 text-center text-sm text-slate-500">
        No expenses added for this period yet.
      </div>
    );
  }

  const r = 52;
  const circ = 2 * Math.PI * r;
  let cumulative = 0;

  return (
    <div className="flex flex-col sm:flex-row items-center gap-6 py-2">
      <svg
        viewBox="0 0 140 140"
        className="h-36 w-36 shrink-0 -rotate-90 dash-pie-enter"
        role="img"
        aria-label="Category share donut chart"
      >
        <circle cx="70" cy="70" r={r} fill="none" stroke="rgba(15,23,42,0.06)" strokeWidth="14" />
        {shares.map((item, idx) => {
          const frac = Math.max(0.01, item.pct / 100);
          const dash = circ * frac;
          const offset = -circ * cumulative;
          cumulative += frac;
          return (
            <circle
              key={item.categoryId}
              cx="70"
              cy="70"
              r={r}
              fill="none"
              stroke={SERIES_COLORS[idx % SERIES_COLORS.length]}
              strokeWidth="14"
              strokeDasharray={`${dash} ${circ - dash}`}
              strokeDashoffset={offset}
              className="transition-[stroke-dasharray,stroke-dashoffset] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]"
            />
          );
        })}
      </svg>
      <ul className="w-full space-y-2 text-sm">
        {shares.map((item, idx) => (
          <li key={item.categoryId} className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 min-w-0">
              <span
                className="h-2.5 w-2.5 rounded-xs shrink-0"
                style={{ backgroundColor: SERIES_COLORS[idx % SERIES_COLORS.length] }}
                aria-hidden="true"
              />
              <span className="inline-flex items-center gap-1.5 truncate text-slate-800 font-medium">
                <DashboardGlyph name={item.icon} size={13} className="text-slate-500 shrink-0" />
                <span className="truncate">{item.name}</span>
              </span>
            </div>
            <div className="flex items-center gap-3 font-mono text-xs tabular-nums shrink-0">
              <span className="text-slate-500">
                <AnimatedInt value={item.pct} suffix="%" durationMs={340} />
              </span>
              <span className="text-slate-900 font-semibold">
                <AnimatedMoney value={item.amount} hideBalance={hideBalance} durationMs={340} />
              </span>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function SipGrowthChart({
  projection,
  hideBalance,
}: {
  projection: SIPProjection;
  hideBalance: boolean;
}) {
  const curve = projection.yearlyCurve;
  const maxVal = Math.max(1000, projection.finalValue);
  const w = 580;
  const h = 190;
  const padL = 52;
  const padR = 14;
  const padT = 14;
  const padB = 26;
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;

  const toX = (idx: number) =>
    curve.length <= 1 ? padL + plotW : padL + (idx / (curve.length - 1)) * plotW;
  const toY = (val: number) => padT + plotH - (val / maxVal) * plotH;

  const valuePoints = curve.map((p, i) => `${toX(i)},${toY(p.value)}`).join(" ");
  const investedPoints = curve.map((p, i) => `${toX(i)},${toY(p.invested)}`).join(" ");
  const areaPath =
    curve.length > 0
      ? `M ${toX(0)},${padT + plotH} L ${curve
          .map((p, i) => `${toX(i)},${toY(p.value)}`)
          .join(" L ")} L ${toX(curve.length - 1)},${padT + plotH} Z`
      : "";

  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-48 overflow-visible" role="img" aria-label="SIP compounding projection chart">
      <defs>
        <linearGradient id="sipFill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#0d9488" stopOpacity="0.22" />
          <stop offset="100%" stopColor="#0d9488" stopOpacity="0.01" />
        </linearGradient>
      </defs>
      {[0, 0.5, 1].map((ratio) => {
        const y = padT + plotH * (1 - ratio);
        return (
          <g key={ratio}>
            <line x1={padL} x2={w - padR} y1={y} y2={y} stroke="rgba(15,23,42,0.08)" strokeDasharray={ratio === 0 ? undefined : "3 3"} />
            <text x={padL - 8} y={y + 4} textAnchor="end" className="fill-slate-400 font-mono text-[10px]">
              {hideBalance ? "••" : shortINR(maxVal * ratio)}
            </text>
          </g>
        );
      })}
      {areaPath && (
        <path
          key={`area-${projection.months}`}
          d={areaPath}
          fill="url(#sipFill)"
          className="dash-area-fade"
        />
      )}
      {curve.length > 1 && (
        <g key={`curve-${projection.months}`}>
          <polyline
            fill="none"
            stroke="#94a3b8"
            strokeWidth="2"
            strokeDasharray="4 4"
            points={investedPoints}
            className="dash-area-fade"
          />
          <polyline
            fill="none"
            stroke="#0d9488"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            pathLength={1}
            points={valuePoints}
            className="dash-line-draw"
          />
        </g>
      )}
      {curve.map((p, i) => {
        const showTick =
          curve.length <= 6 || i === 0 || i === curve.length - 1 || i % Math.ceil(curve.length / 5) === 0;
        if (!showTick) return null;
        return (
          <text
            key={p.year}
            x={toX(i)}
            y={h - 6}
            textAnchor="middle"
            className="fill-slate-500 font-mono text-[10px]"
          >
            {p.year}Y
          </text>
        );
      })}
    </svg>
  );
}

export function SixMonthComparisonChart({
  data,
  hideBalance,
}: {
  data: CashflowMonthPoint[];
  hideBalance: boolean;
}) {
  const maxVal = Math.max(1000, ...data.map((d) => Math.max(d.spend, d.save)));
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-4 text-xs text-slate-600">
        <div className="flex items-center gap-4">
          <span className="inline-flex items-center gap-1.5 font-medium text-slate-800">
            <span className="h-2.5 w-2.5 rounded-xs bg-[#0f172a]" aria-hidden="true" />
            Spend
          </span>
          <span className="inline-flex items-center gap-1.5 font-medium text-slate-800">
            <span className="h-2.5 w-2.5 rounded-xs bg-[#0d9488]" aria-hidden="true" />
            Save
          </span>
        </div>
        <span className="font-mono text-[11px] text-slate-400 tabular-nums">
          Peak {hideBalance ? "••" : shortINR(maxVal)}
        </span>
      </div>
      <div className="relative pt-4">
        <div
          className="pointer-events-none absolute inset-x-0 top-4 h-32 flex flex-col justify-between"
          aria-hidden="true"
        >
          <div className="border-t border-dashed border-slate-200/80" />
          <div className="border-t border-dashed border-slate-200/80" />
          <div className="border-t border-slate-200" />
        </div>
        <div className="relative grid grid-cols-6 gap-3 items-end h-44">
          {data.map((m) => {
            const spendPct = m.spend > 0 ? Math.max(6, Math.round((m.spend / maxVal) * 100)) : 2;
            const savePct = m.save > 0 ? Math.max(6, Math.round((m.save / maxVal) * 100)) : 2;
            return (
              <div key={m.monthKey} className="flex flex-col items-center gap-2 h-full justify-end">
                <div className="flex items-end gap-1 h-32 w-full justify-center">
                  <div
                    className={`w-3.5 rounded-t transition-[height] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                      m.spend > 0 ? "bg-[#0f172a]" : "bg-slate-200"
                    }`}
                    style={{ height: `${spendPct}%` }}
                    title={`${m.label} Spend: ${formatINR(m.spend)}`}
                  />
                  <div
                    className={`w-3.5 rounded-t transition-[height] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                      m.save > 0 ? "bg-[#0d9488]" : "bg-slate-200"
                    }`}
                    style={{ height: `${savePct}%` }}
                    title={`${m.label} Save: ${formatINR(m.save)}`}
                  />
                </div>
              <div className="text-center">
                <div className="font-mono text-[11px] font-medium text-slate-700">{m.label}</div>
                <div className="font-mono text-[10px] text-slate-400 tabular-nums">
                  {hideBalance ? "••" : shortINR(m.spend)}
                </div>
              </div>
            </div>
          );
        })}
        </div>
      </div>
    </div>
  );
}

export function SpentVsBudgetBars({
  rows,
  hideBalance,
}: {
  rows: CategorySpendRow[];
  hideBalance: boolean;
}) {
  const now = new Date();
  const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  const monthPacePct = Math.max(6, Math.min(96, Math.round((now.getDate() / daysInMonth) * 100)));

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between text-[11px] text-slate-500">
        <span>Spent vs. budget limit</span>
        <span className="tabular-nums font-medium">Month progress: {monthPacePct}% done</span>
      </div>
      {rows.map((row) => {
        const widthPct = Math.min(100, row.usedPct);
        const barColor =
          row.status === "Over"
            ? "bg-red-600"
            : row.status === "Watch"
              ? "bg-amber-500"
              : "bg-teal-600";
        return (
          <div key={row.budget.id} className="space-y-1.5">
            <div className="flex items-center justify-between gap-3 text-sm">
              <span className="inline-flex items-center gap-2 font-medium text-slate-800 min-w-0">
                <DashboardGlyph name={row.budget.icon} size={14} className="text-slate-500 shrink-0" />
                <span className="truncate">{row.budget.name}</span>
                <span className="text-[11px] text-slate-400 tabular-nums shrink-0">
                  {row.usedPct}%
                </span>
              </span>
              <span className="text-xs tabular-nums text-slate-600 shrink-0">
                <strong className="text-slate-950 font-semibold">
                  <AnimatedMoney value={row.spent} hideBalance={hideBalance} />
                </strong>{" "}
                / <AnimatedMoney value={row.budget.limit} hideBalance={hideBalance} />
              </span>
            </div>
            <div className="relative h-2.5 w-full rounded-full bg-slate-100 overflow-hidden">
              <div
                className={`h-full rounded-full transition-[width] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${barColor}`}
                style={{ width: `${widthPct}%` }}
              />
              <span
                aria-hidden="true"
                className="pointer-events-none absolute top-0 bottom-0 w-px bg-slate-900/45"
                style={{ left: `${monthPacePct}%` }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}

/**
 * Interactive Editorial SVG Pie Chart with exploding active wedge,
 * direct slice percentage callouts, and synchronized breakdown list.
 */
export function InteractivePieChart({
  slices,
  totalLabel,
  emptyMessage,
  hideBalance,
}: {
  slices: PieSliceItem[];
  totalLabel: string;
  emptyMessage: string;
  hideBalance: boolean;
}) {
  const [activeId, setActiveId] = useState<string | null>(null);

  if (slices.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-10 text-center text-sm text-slate-500">
        {emptyMessage}
      </div>
    );
  }

  const total = slices.reduce((sum, s) => sum + s.amount, 0);
  const selected = slices.find((s) => s.id === activeId) ?? slices[0];

  const cx = 110;
  const cy = 110;
  const radius = 84;
  let currentAngle = -Math.PI / 2;

  const wedges = slices.map((slice) => {
    const fraction = total > 0 ? slice.amount / total : 0;
    const sweep = fraction * Math.PI * 2;
    const startAngle = currentAngle;
    const endAngle = currentAngle + sweep;
    const midAngle = startAngle + sweep / 2;
    currentAngle = endAngle;

    const x1 = cx + radius * Math.cos(startAngle);
    const y1 = cy + radius * Math.sin(startAngle);
    const x2 = cx + radius * Math.cos(endAngle);
    const y2 = cy + radius * Math.sin(endAngle);
    const largeArcFlag = sweep > Math.PI ? 1 : 0;

    const pathD =
      slices.length === 1
        ? ""
        : `M ${cx} ${cy} L ${x1.toFixed(2)} ${y1.toFixed(2)} A ${radius} ${radius} 0 ${largeArcFlag} 1 ${x2.toFixed(2)} ${y2.toFixed(2)} Z`;

    const isSelected = selected?.id === slice.id;
    const explodeDist = isSelected && slices.length > 1 ? 7 : 0;
    const tx = Math.cos(midAngle) * explodeDist;
    const ty = Math.sin(midAngle) * explodeDist;

    const labelR = radius * 0.62;
    const lx = cx + labelR * Math.cos(midAngle);
    const ly = cy + labelR * Math.sin(midAngle);

    return {
      slice,
      pathD,
      tx,
      ty,
      lx,
      ly,
      isSelected,
      showLabel: slice.pct >= 12,
    };
  });

  return (
    <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
      {/* Classic Solid Interactive Pie */}
      <div className="md:col-span-5 flex flex-col items-center">
        <svg
          viewBox="0 0 220 220"
          className="w-52 h-52 overflow-visible select-none dash-pie-enter"
          role="img"
          aria-label={`${totalLabel} pie chart`}
        >
          {slices.length === 1 ? (
            <circle
              cx={cx}
              cy={cy}
              r={radius}
              fill={slices[0].color}
              stroke="#ffffff"
              strokeWidth="2"
            />
          ) : (
            wedges.map(({ slice, pathD, tx, ty, lx, ly, isSelected, showLabel }) => (
              <g
                key={slice.id}
                transform={`translate(${tx.toFixed(2)}, ${ty.toFixed(2)})`}
                onMouseEnter={() => setActiveId(slice.id)}
                onClick={() => setActiveId(slice.id)}
                className="cursor-pointer dash-wedge"
                role="button"
                tabIndex={0}
                aria-label={`${slice.label}: ${slice.pct}%, ${formatMoneyDisplay(slice.amount, hideBalance)}`}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    setActiveId(slice.id);
                  }
                }}
              >
                <path
                  d={pathD}
                  fill={slice.color}
                  stroke="#ffffff"
                  strokeWidth="2"
                  opacity={activeId && !isSelected ? 0.72 : 1}
                  className="transition-opacity duration-200"
                />
                {showLabel && (
                  <text
                    x={lx}
                    y={ly + 3.5}
                    textAnchor="middle"
                    className="fill-white font-mono text-[10px] font-semibold pointer-events-none"
                  >
                    {slice.pct}%
                  </text>
                )}
              </g>
            ))
          )}
        </svg>

        {/* Active Slice Live Readout */}
        {selected && (
          <div className="mt-1 text-center space-y-0.5">
            <div className="inline-flex items-center justify-center gap-1.5 text-xs font-medium text-slate-500">
              {selected.icon && (
                <DashboardGlyph name={selected.icon} size={13} className="text-slate-600 shrink-0" />
              )}
              <span>
                {selected.label} ·{" "}
                <AnimatedInt value={selected.pct} suffix="%" durationMs={260} className="font-mono tabular-nums" /> of{" "}
                {totalLabel.toLowerCase()}
              </span>
            </div>
            <div className="font-mono text-base font-semibold text-slate-950 tabular-nums">
              <AnimatedMoney value={selected.amount} hideBalance={hideBalance} durationMs={280} />
            </div>
            {selected.secondary && (
              <div className="text-[11px] text-slate-500 font-mono tabular-nums">
                {selected.secondary}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Synchronized Interactive Breakdown List */}
      <div className="md:col-span-7 space-y-2">
        <div className="flex items-center justify-between pb-2 border-b border-slate-100 text-xs text-slate-500">
          <span>{totalLabel}</span>
          <span className="font-mono font-semibold text-slate-950 tabular-nums">
            <AnimatedMoney value={total} hideBalance={hideBalance} />
          </span>
        </div>
        <ul className="divide-y divide-slate-100">
          {slices.map((slice) => {
            const isSelected = selected?.id === slice.id;
            return (
              <li key={slice.id}>
                <button
                  type="button"
                  onMouseEnter={() => setActiveId(slice.id)}
                  onClick={() => setActiveId(slice.id)}
                  className={`w-full py-2.5 px-2.5 -mx-2.5 rounded-xl flex items-center justify-between gap-3 text-left transition-colors ${
                    isSelected ? "bg-slate-50" : "hover:bg-slate-50/70"
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className="h-3 w-3 rounded-xs shrink-0"
                      style={{ backgroundColor: slice.color }}
                      aria-hidden="true"
                    />
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 text-sm font-medium text-slate-900 truncate">
                        {slice.icon && (
                          <DashboardGlyph name={slice.icon} size={13} className="text-slate-500 shrink-0" />
                        )}
                        <span className="truncate">{slice.label}</span>
                      </div>
                      {slice.secondary && (
                        <div className="text-[11px] text-slate-500 truncate">
                          {slice.secondary}
                        </div>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-3 font-mono text-xs tabular-nums shrink-0">
                    <span className="text-slate-500 w-9 text-right">{slice.pct}%</span>
                    <span className="text-slate-950 font-semibold w-20 text-right">
                      {formatMoneyDisplay(slice.amount, hideBalance)}
                    </span>
                  </div>
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}

/**
 * Compact 7-day inline sparkline for the Monthly Expense KPI cell.
 */
export function MicroSparkline({
  points,
}: {
  points: DailyPulsePoint[];
}) {
  const w = 96;
  const h = 28;
  const maxVal = Math.max(100, ...points.map((p) => p.amount));
  const coords = points.map((p, i) => {
    const x = points.length <= 1 ? w : (i / (points.length - 1)) * (w - 6) + 3;
    const y = h - 4 - (p.amount / maxVal) * (h - 8);
    return { x, y, amount: p.amount };
  });
  const line = coords.map((c) => `${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(" ");
  const area =
    coords.length > 0
      ? `M ${coords[0].x.toFixed(1)},${h - 2} L ${coords
          .map((c) => `${c.x.toFixed(1)},${c.y.toFixed(1)}`)
          .join(" L ")} L ${coords[coords.length - 1].x.toFixed(1)},${h - 2} Z`
      : "";
  const last = coords[coords.length - 1];

  return (
    <svg
      viewBox={`0 0 ${w} ${h}`}
      className="w-24 h-7 shrink-0 overflow-visible"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="kpiSparkFill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#0f172a" stopOpacity="0.16" />
          <stop offset="100%" stopColor="#0f172a" stopOpacity="0.01" />
        </linearGradient>
      </defs>
      {area && <path d={area} fill="url(#kpiSparkFill)" className="dash-area-fade" />}
      {coords.length > 1 && (
        <polyline
          fill="none"
          stroke="#0f172a"
          strokeWidth="1.75"
          strokeLinecap="round"
          strokeLinejoin="round"
          pathLength={1}
          points={line}
          className="dash-line-draw"
        />
      )}
      {last && <circle cx={last.x} cy={last.y} r="2.5" fill="#0d9488" />}
    </svg>
  );
}

/**
 * 5-pillar micro bar signature rendered inside the Financial IQ KPI cell.
 */
export function PillarMiniSignature({
  values,
}: {
  values: number[];
}) {
  return (
    <div className="flex items-end gap-1 h-7 shrink-0" aria-hidden="true">
      {values.slice(0, 5).map((val, idx) => {
        const pct = Math.max(18, Math.min(100, Math.round(val)));
        const tone =
          val >= 75
            ? "bg-[#0f172a]"
            : val >= 50
              ? "bg-[#0d9488]"
              : "bg-amber-500";
        return (
          <div
            key={idx}
            className="w-2 h-full rounded-xs bg-zinc-100 flex items-end overflow-hidden"
          >
            <div
              className={`w-full rounded-xs transition-[height] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${tone}`}
              style={{ height: `${pct}%` }}
            />
          </div>
        );
      })}
    </div>
  );
}

/**
 * One-glance 7-day spend rhythm bars with hover inspection.
 */
export function WeeklyPulseBars({
  points,
  hideBalance,
}: {
  points: DailyPulsePoint[];
  hideBalance: boolean;
}) {
  const [activeIdx, setActiveIdx] = useState<number | null>(null);
  const maxVal = Math.max(100, ...points.map((p) => p.amount));
  const total7 = points.reduce((s, p) => s + p.amount, 0);
  const peakPoint = points.reduce(
    (best, cur) => (cur.amount > best.amount ? cur : best),
    points[0] ?? { iso: "", dayLabel: "—", shortLabel: "-", amount: 0, isToday: false },
  );
  const active = activeIdx !== null ? points[activeIdx] : peakPoint;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div>
          <p className="text-xs text-slate-500">Daily spending</p>
          <h3 className="text-base font-semibold text-slate-950">
            Last 7 days ({hideBalance ? "••••" : shortINR(total7)} total)
          </h3>
        </div>
        <span className="text-slate-900 font-semibold tabular-nums">
          {active.dayLabel} · <AnimatedMoney value={active.amount} hideBalance={hideBalance} durationMs={240} />
        </span>
      </div>
      <div className="grid grid-cols-7 gap-2 items-end h-32 pt-2">
        {points.map((p, idx) => {
          const hasSpend = p.amount > 0;
          const heightStyle = hasSpend
            ? `${Math.max(14, Math.round((p.amount / maxVal) * 100))}%`
            : "3px";
          const isPeak = hasSpend && p.iso === peakPoint.iso;
          const isHovered = activeIdx === idx;
          return (
            <button
              key={p.iso}
              type="button"
              onMouseEnter={() => setActiveIdx(idx)}
              onMouseLeave={() => setActiveIdx(null)}
              onClick={() => setActiveIdx(idx)}
              aria-label={`${p.dayLabel} (${p.iso}): ${formatMoneyDisplay(p.amount, hideBalance)}`}
              className="flex flex-col items-center gap-1.5 h-full justify-end group cursor-pointer"
            >
              <span
                className={`text-[10px] tabular-nums leading-none transition-colors ${
                  isHovered || isPeak
                    ? "text-slate-950 font-semibold"
                    : "text-slate-500 font-medium"
                }`}
              >
                {hasSpend ? (hideBalance ? "••" : shortINR(p.amount)) : "—"}
              </span>
              <div
                className={`w-full max-w-7 h-20 rounded-md flex items-end overflow-hidden p-0.5 transition-colors ${
                  isHovered ? "bg-slate-200/80 ring-1 ring-slate-900/15" : "bg-slate-100"
                }`}
              >
                <div
                  className={`w-full rounded-sm transition-[height,background-color] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                    !hasSpend
                      ? "bg-slate-300/80"
                      : isHovered
                        ? "bg-[#020617]"
                        : "bg-[#0f172a]"
                  }`}
                  style={{ height: heightStyle }}
                />
              </div>
              <span
                className={`text-[11px] transition-colors ${
                  isHovered || p.isToday
                    ? "text-slate-950 font-bold"
                    : "text-slate-500 font-medium"
                } ${p.isToday ? "underline underline-offset-2" : ""}`}
              >
                {p.dayLabel.slice(0, 3)}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

/**
 * One-glance 100% stacked Payment Mode split bar (UPI, Card, Wallet, Cash, Net Banking).
 */
export function PaymentModeBar({
  modes,
  hideBalance,
}: {
  modes: PaymentModeShare[];
  hideBalance: boolean;
}) {
  if (modes.length === 0) {
    return (
      <p className="text-xs text-slate-500">
        Add an expense to see how you paid (UPI, Card, or Wallet).
      </p>
    );
  }

  return (
    <div className="space-y-3">
      <div
        className="h-3 w-full rounded-full bg-slate-100 overflow-hidden flex gap-0.5"
        role="img"
        aria-label="Payment channel share bar"
      >
        {modes.map((m) => (
          <div
            key={m.mode}
            style={{ width: `${Math.max(4, m.pct)}%`, backgroundColor: m.color }}
            title={`${m.mode}: ${m.pct}% (${formatINR(m.amount)})`}
            className="h-full first:rounded-l-full last:rounded-r-full transition-[width] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]"
          />
        ))}
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-x-4 gap-y-2">
        {modes.map((m) => (
          <div key={m.mode} className="flex items-center justify-between gap-2 text-xs">
            <span className="inline-flex items-center gap-1.5 text-slate-700 truncate">
              <span
                className="h-2 w-2 rounded-xs shrink-0"
                style={{ backgroundColor: m.color }}
                aria-hidden="true"
              />
              <span className="truncate font-medium">{m.mode}</span>
            </span>
            <span className="font-mono text-[11px] text-slate-900 font-semibold tabular-nums shrink-0">
              <AnimatedInt value={m.pct} suffix="%" durationMs={340} /> · {hideBalance ? "••" : shortINR(m.amount)}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

/**
 * Compact 38x38 radial progress ring for Category Spend cards.
 */
export function CategoryMiniRing({
  usedPct,
  status,
}: {
  usedPct: number;
  status: "Healthy" | "Watch" | "Over";
}) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    const id = window.requestAnimationFrame(() => setMounted(true));
    return () => window.cancelAnimationFrame(id);
  }, []);

  const clamped = Math.max(0, Math.min(100, usedPct));
  const r = 15;
  const circ = 2 * Math.PI * r;
  const offset = circ * (1 - (mounted ? clamped : 0) / 100);
  const stroke =
    status === "Over" ? "#dc2626" : status === "Watch" ? "#d97706" : "#0d9488";

  return (
    <div className="relative h-10 w-10 flex items-center justify-center shrink-0">
      <svg viewBox="0 0 38 38" className="h-10 w-10 -rotate-90" aria-hidden="true">
        <circle cx="19" cy="19" r={r} fill="none" stroke="rgba(15,23,42,0.08)" strokeWidth="3.5" />
        <circle
          cx="19"
          cy="19"
          r={r}
          fill="none"
          stroke={stroke}
          strokeWidth="3.5"
          strokeLinecap="round"
          strokeDasharray={circ}
          strokeDashoffset={offset}
          className="transition-[stroke-dashoffset,stroke] duration-700 ease-[cubic-bezier(0.22,1,0.36,1)]"
        />
      </svg>
      <span className="absolute font-mono text-[10px] font-semibold text-slate-900 tabular-nums">
        <AnimatedInt value={usedPct} suffix="%" durationMs={400} />
      </span>
    </div>
  );
}
