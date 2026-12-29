import { useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  AudioLines,
  ChevronDown,
  Lock,
  RotateCcw,
  Search,
  X,
} from "lucide-react";
import { FinLogo, FinOrb } from "../ai/FinOrb";
import { buildFinSmartActions } from "../../lib/finAmbientEngine";
import { formatINR } from "../../lib/studentFinance";
import {
  PAYMENT_MODES,
  formatMoneyDisplay,
  searchDashboard,
  toISODate,
  type CategoryBudget,
  type DashboardState,
  type DashboardTab,
  type FinancialIQResult,
  type PaymentMode,
} from "../../lib/dashboardEngine";
import { BUDGET_ICON_OPTIONS, DashboardGlyph } from "./DashboardIcons";

export function AddExpenseModal({
  open,
  budgets,
  onClose,
  onAddExpense,
  onAddExtraIncome,
}: {
  open: boolean;
  budgets: CategoryBudget[];
  onClose: () => void;
  onAddExpense: (payload: {
    title: string;
    categoryId: string;
    amount: number;
    paymentMode: PaymentMode;
    date: string;
    notes: string;
  }) => void;
  onAddExtraIncome: (amount: number, note: string) => void;
}) {
  const [entryTab, setEntryTab] = useState<"expense" | "income">("expense");
  const [title, setTitle] = useState("");
  const [categoryId, setCategoryId] = useState(budgets[0]?.id ?? "food");
  const [amount, setAmount] = useState("");
  const [paymentMode, setPaymentMode] = useState<PaymentMode>("UPI");
  const [date, setDate] = useState(() => toISODate());
  const [notes, setNotes] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    if (open) {
      setError("");
      setDate(toISODate());
      if (budgets.length > 0 && !budgets.some((b) => b.id === categoryId)) {
        setCategoryId(budgets[0].id);
      }
    }
  }, [open, budgets, categoryId]);

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const numeric = Number(amount);
    if (!Number.isFinite(numeric) || numeric <= 0) {
      setError("Enter a valid rupee amount greater than ₹0.");
      return;
    }
    if (entryTab === "income") {
      onAddExtraIncome(Math.round(numeric), title.trim() || "Extra income");
      setTitle("");
      setAmount("");
      setNotes("");
      onClose();
      return;
    }
    const cleanTitle =
      title.trim() || budgets.find((b) => b.id === categoryId)?.name || "Expense";
    onAddExpense({
      title: cleanTitle,
      categoryId,
      amount: Math.round(numeric),
      paymentMode,
      date: date || toISODate(),
      notes: notes.trim(),
    });
    setTitle("");
    setAmount("");
    setNotes("");
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="add-expense-modal-title"
    >
      <div className="w-full max-w-lg rounded-2xl bg-white border border-slate-200 shadow-2xl p-6 space-y-5">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-slate-500">New entry</p>
            <h2 id="add-expense-modal-title" className="text-xl font-semibold text-slate-950 tracking-tight">
              {entryTab === "expense" ? "Add an expense" : "Add extra income"}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close expense modal"
            className="h-9 w-9 rounded-lg border border-slate-200 flex items-center justify-center text-slate-600 hover:bg-slate-100"
          >
            <X size={16} />
          </button>
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={entryTab === "expense"}
            onClick={() => {
              setEntryTab("expense");
              setError("");
            }}
            className={`flex-1 py-2 px-3 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
              entryTab === "expense" ? "bg-white text-slate-950 shadow-xs" : "text-slate-600 hover:text-slate-900"
            }`}
          >
            Expense
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={entryTab === "income"}
            onClick={() => {
              setEntryTab("income");
              setError("");
            }}
            className={`flex-1 py-2 px-3 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
              entryTab === "income" ? "bg-white text-slate-950 shadow-xs" : "text-slate-600 hover:text-slate-900"
            }`}
          >
            Extra income
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          {entryTab === "expense" && (
            <div className="space-y-1.5">
              <span className="text-xs font-medium text-slate-700">Category</span>
              <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
                {budgets.map((b) => (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => setCategoryId(b.id)}
                    aria-pressed={categoryId === b.id}
                    className={`flex flex-col items-center justify-center gap-1 rounded-xl border py-2.5 px-2 text-xs font-medium transition-colors ${
                      categoryId === b.id
                        ? "border-slate-950 bg-slate-950 text-white"
                        : "border-slate-200 bg-white text-slate-700 hover:border-slate-400"
                    }`}
                  >
                    <DashboardGlyph
                      name={b.icon}
                      size={16}
                      className={categoryId === b.id ? "text-teal-300" : "text-slate-600"}
                    />
                    <span className="truncate max-w-full">{b.name}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="block space-y-1">
              <span className="text-xs font-medium text-slate-700">
                {entryTab === "expense" ? "Title" : "Source"}
              </span>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={entryTab === "expense" ? "e.g. Campus coffee & metro" : "e.g. Freelance UI gig"}
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-medium text-slate-700">Amount (₹)</span>
              <input
                type="number"
                inputMode="numeric"
                min={1}
                value={amount}
                onChange={(e) => {
                  setAmount(e.target.value);
                  setError("");
                }}
                placeholder="450"
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm font-mono tabular-nums text-slate-900 focus:border-slate-900 focus:outline-none"
              />
            </label>
          </div>

          {entryTab === "expense" && (
            <>
              <div className="space-y-1.5">
                <span className="text-xs font-medium text-slate-700">Paid with</span>
                <div className="flex flex-wrap gap-1.5">
                  {PAYMENT_MODES.map((mode) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => setPaymentMode(mode)}
                      aria-pressed={paymentMode === mode}
                      className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap ${
                        paymentMode === mode
                          ? "bg-slate-950 text-white border-slate-950"
                          : "bg-white text-slate-700 border-slate-200 hover:border-slate-400"
                      }`}
                    >
                      {mode}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="block space-y-1">
                  <span className="text-xs font-medium text-slate-700">Date</span>
                  <input
                    type="date"
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm font-mono text-slate-900 focus:border-slate-900 focus:outline-none"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-xs font-medium text-slate-700">Notes</span>
                  <input
                    type="text"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Optional note"
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
                  />
                </label>
              </div>
            </>
          )}

          {error && (
            <p className="text-xs font-medium text-red-600" role="alert">
              {error}
            </p>
          )}

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl border border-slate-200 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2.5 rounded-xl bg-slate-950 text-white text-sm font-semibold hover:bg-slate-800 transition-colors"
            >
              {entryTab === "expense" ? "Save expense" : "Add to income"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export function AddBudgetModal({
  open,
  onClose,
  onAddBudget,
}: {
  open: boolean;
  onClose: () => void;
  onAddBudget: (payload: { name: string; limit: number; icon: string }) => void;
}) {
  const [name, setName] = useState("");
  const [limit, setLimit] = useState("");
  const [icon, setIcon] = useState("utensils");
  const [error, setError] = useState("");

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = name.trim();
    const num = Number(limit);
    if (!cleanName) {
      setError("Enter a category name.");
      return;
    }
    if (!Number.isFinite(num) || num < 100) {
      setError("Enter a monthly budget of at least ₹100.");
      return;
    }
    onAddBudget({ name: cleanName, limit: Math.round(num), icon });
    setName("");
    setLimit("");
    setError("");
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="add-budget-title"
    >
      <div className="w-full max-w-md rounded-2xl bg-white border border-slate-200 shadow-2xl p-6 space-y-5">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-slate-500">Set budget</p>
            <h2 id="add-budget-title" className="text-xl font-semibold text-slate-950">
              Add category budget
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close budget modal"
            className="h-9 w-9 rounded-lg border border-slate-200 flex items-center justify-center text-slate-600 hover:bg-slate-100"
          >
            <X size={16} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <label className="block space-y-1">
            <span className="text-xs font-medium text-slate-700">Category name</span>
            <input
              type="text"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                setError("");
              }}
              placeholder="e.g. Subscriptions, Gym, Books"
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-xs font-medium text-slate-700">Monthly budget (₹)</span>
            <input
              type="number"
              inputMode="numeric"
              min={100}
              step={100}
              value={limit}
              onChange={(e) => {
                setLimit(e.target.value);
                setError("");
              }}
              placeholder="2000"
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm font-mono tabular-nums text-slate-900 focus:border-slate-900 focus:outline-none"
            />
          </label>

          <div className="space-y-1.5">
            <span className="text-xs font-medium text-slate-700">Icon</span>
            <div className="grid grid-cols-7 gap-1.5">
              {BUDGET_ICON_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setIcon(opt.id)}
                  aria-pressed={icon === opt.id}
                  aria-label={`Select icon ${opt.label}`}
                  title={opt.label}
                  className={`h-10 rounded-lg border flex items-center justify-center transition-colors ${
                    icon === opt.id
                      ? "border-slate-950 bg-slate-950 text-white"
                      : "border-slate-200 text-slate-600 hover:border-slate-400 hover:text-slate-950"
                  }`}
                >
                  <opt.Icon size={16} strokeWidth={1.8} aria-hidden="true" />
                </button>
              ))}
            </div>
          </div>

          <p className="text-xs text-slate-500">
            You decide the budget — Fintellec will not assume amounts for you.
          </p>

          {error && (
            <p className="text-xs font-medium text-red-600" role="alert">
              {error}
            </p>
          )}

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-slate-200 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-xl bg-slate-950 text-white text-sm font-semibold hover:bg-slate-800"
            >
              Add budget
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export function FinancialIQModal({
  open,
  iq,
  aiTips,
  aiLoading,
  aiError,
  onGenerateAI,
  onClose,
}: {
  open: boolean;
  iq: FinancialIQResult;
  aiTips: string[] | null;
  aiLoading: boolean;
  aiError: string;
  onGenerateAI: () => void;
  onClose: () => void;
}) {
  if (!open) return null;

  const pillars = [
    { label: "Spending control", value: iq.pillars.spendingDiscipline },
    { label: "Regular saving", value: iq.pillars.savingsConsistency },
    { label: "Budget control", value: iq.pillars.budgetHealth },
    { label: "Steady spending", value: iq.pillars.spendingStability },
    { label: "Goal progress", value: iq.pillars.goalMomentum },
  ];

  const activeSuggestions = aiTips && aiTips.length > 0 ? aiTips : iq.suggestions;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 backdrop-blur-xs p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="iq-modal-title"
    >
      <div className="w-full max-w-lg rounded-2xl bg-white border border-slate-200 shadow-2xl p-6 space-y-6">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-teal-700">Money summary</p>
            <h2 id="iq-modal-title" className="text-2xl font-semibold text-slate-950 tracking-tight">
              Your Money Score
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Money Score details"
            className="h-9 w-9 rounded-lg border border-slate-200 flex items-center justify-center text-slate-600 hover:bg-slate-100"
          >
            <X size={16} />
          </button>
        </div>

        <div className="flex items-center justify-between gap-4 pb-4 border-b border-slate-100">
          <div>
            <div className="flex items-baseline gap-1.5">
              <span className="font-mono text-4xl font-semibold text-slate-950 tabular-nums">
                {iq.score}
              </span>
              <span className="font-mono text-base text-slate-400">/ 100</span>
            </div>
            <p className="text-xs text-slate-500 mt-1">
              Based on your spending, savings, budgets, and goals.
            </p>
          </div>
          <div className="text-right shrink-0">
            <div className="text-xs text-slate-500">Status</div>
            <div
              className={`text-sm font-semibold ${
                iq.riskLevel === "Low"
                  ? "text-teal-700"
                  : iq.riskLevel === "Elevated"
                    ? "text-red-600"
                    : "text-amber-700"
              }`}
            >
              {iq.riskLevel}
            </div>
          </div>
        </div>

        <div className="space-y-3">
          {pillars.map((p) => (
            <div key={p.label} className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-slate-700">{p.label}</span>
                <span className="font-mono font-semibold text-slate-950 tabular-nums">{p.value}</span>
              </div>
              <div className="h-1.5 rounded-full bg-slate-100 overflow-hidden">
                <div
                  className="h-full rounded-full bg-teal-600 transition-all duration-300"
                  style={{ width: `${p.value}%` }}
                />
              </div>
            </div>
          ))}
        </div>

        <div className="space-y-3 pt-2 border-t border-slate-100">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-slate-800">Smart suggestions</span>
            <button
              type="button"
              onClick={onGenerateAI}
              disabled={aiLoading}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-900 hover:border-slate-900 disabled:opacity-50"
            >
              {aiLoading ? (
                <FinOrb size={18} variant="obsidian" speaking label="FIN thinking" />
              ) : (
                <FinLogo size={18} label="FIN logo" />
              )}
              <span>{aiLoading ? "FIN thinking..." : "FIN"}</span>
            </button>
          </div>
          {aiError && <p className="text-xs text-red-600">{aiError}</p>}
          <ul className="space-y-2">
            {activeSuggestions.map((tip, i) => (
              <li key={i} className="text-sm text-slate-700 bg-slate-50 border border-slate-200/80 rounded-xl px-3.5 py-2.5 leading-relaxed">
                {tip}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}

export function QuickSearchModal({
  open,
  state,
  hideBalance,
  onClose,
  onJump,
}: {
  open: boolean;
  state: DashboardState;
  hideBalance: boolean;
  onClose: () => void;
  onJump: (tab: DashboardTab) => void;
}) {
  const [queryText, setQueryText] = useState("");
  const hits = searchDashboard(state, queryText);

  useEffect(() => {
    if (open) setQueryText("");
  }, [open]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-slate-950/45 backdrop-blur-xs p-4 pt-20"
      role="dialog"
      aria-modal="true"
      aria-label="Quick search"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 px-4 py-3.5 border-b border-slate-200">
          <Search size={16} className="text-slate-400 shrink-0" />
          <input
            type="text"
            autoFocus
            value={queryText}
            onChange={(e) => setQueryText(e.target.value)}
            placeholder="Search expenses, budgets, goals, or transfers..."
            aria-label="Search expenses, budgets, goals, and wallet"
            className="w-full text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close search"
            className="text-xs font-mono text-slate-400 hover:text-slate-800 px-1.5 py-0.5 border border-slate-200 rounded"
          >
            ESC
          </button>
        </div>

        <div className="max-h-80 overflow-y-auto divide-y divide-slate-100">
          {hits.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">
              No matches for “{queryText}”. Try “food”, “macbook”, “UPI”, or an amount.
            </div>
          ) : (
            hits.map((hit) => (
              <button
                key={hit.id}
                type="button"
                onClick={() => {
                  onJump(hit.targetTab);
                  onClose();
                }}
                className="w-full flex items-center justify-between gap-4 px-4 py-3 text-left hover:bg-slate-50 transition-colors"
              >
                <div className="min-w-0">
                  <div className="text-sm font-medium text-slate-900 truncate">{hit.title}</div>
                  <div className="text-xs text-slate-500 truncate">{hit.subtitle}</div>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <span className="font-mono text-xs font-semibold tabular-nums text-slate-900">
                    {formatMoneyDisplay(hit.amount, hideBalance)}
                  </span>
                  <ArrowRight size={13} className="text-slate-400" />
                </div>
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
}

export function PinCodeInput({
  id,
  label,
  value,
  onChange,
  autoFocus = false,
  inputRef,
  ariaLabel,
}: {
  id?: string;
  label?: string;
  value: string;
  onChange: (next: string) => void;
  autoFocus?: boolean;
  inputRef?: React.RefObject<HTMLInputElement | null>;
  ariaLabel?: string;
}) {
  const localRef = useRef<HTMLInputElement>(null);
  const resolvedRef = inputRef ?? localRef;

  return (
    <label htmlFor={id} className="block text-left">
      {label && (
        <span className="block text-[13px] font-medium leading-5 text-[#1E293B] mb-2">
          {label}
        </span>
      )}
      <div
        onClick={() => resolvedRef.current?.focus()}
        className="relative flex items-center justify-center h-[58px] w-full rounded-[14px] border border-[#DDE3EA] bg-white transition-all cursor-text focus-within:border-[1.5px] focus-within:border-[#0B1115] focus-within:shadow-[0_0_0_3px_rgba(15,23,42,0.08)]"
      >
        <input
          id={id}
          ref={resolvedRef}
          type="password"
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={4}
          autoFocus={autoFocus}
          value={value}
          onChange={(e) => onChange(e.target.value.replace(/\D/g, "").slice(0, 4))}
          placeholder="••••"
          aria-label={ariaLabel ?? label ?? "4-digit PIN"}
          className="pin-input-native absolute inset-0 h-full w-full opacity-0 cursor-text z-10"
        />
        <div className="flex items-center justify-center gap-[18px] pointer-events-none" aria-hidden="true">
          {[0, 1, 2, 3].map((idx) => {
            const hasInput = value.length > 0;
            const isFilled = idx < value.length;
            return (
              <span
                key={idx}
                className={
                  !hasInput
                    ? "h-[7px] w-[7px] rounded-full bg-[#6B7280]/75 transition-all duration-150"
                    : isFilled
                      ? "h-[9px] w-[9px] rounded-full bg-[#0B1115] scale-100 transition-all duration-150"
                      : "h-[7px] w-[7px] rounded-full bg-slate-300 transition-all duration-150"
                }
              />
            );
          })}
        </div>
      </div>
    </label>
  );
}

export function WalletPinModal({
  open,
  mode,
  onClose,
  onConfirm,
}: {
  open: boolean;
  mode: "setup" | "unlock" | "change";
  onClose: () => void;
  onConfirm: (pin: string) => string | null; // returns error string if invalid, null if success
}) {
  const [pin, setPin] = useState("");
  const [confirmPin, setConfirmPin] = useState("");
  const [error, setError] = useState("");
  const confirmRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setPin("");
      setConfirmPin("");
      setError("");
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^\d{4}$/.test(pin)) {
      setError("Enter a 4-digit numeric PIN.");
      return;
    }
    if ((mode === "setup" || mode === "change") && pin !== confirmPin) {
      setError("PINs do not match.");
      return;
    }
    const err = onConfirm(pin);
    if (err) {
      setError(err);
      return;
    }
    onClose();
  };

  const needsConfirm = mode === "setup" || mode === "change";

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pin-modal-title"
    >
      <div className="w-full max-w-[424px] rounded-[24px] bg-white border border-slate-200/80 shadow-[0_28px_70px_-20px_rgba(15,23,42,0.35)] p-7 space-y-6">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3.5">
            <div className="h-11 w-11 shrink-0 rounded-[13px] bg-[#0B1115] text-white flex items-center justify-center">
              <Lock size={18} strokeWidth={1.75} />
            </div>
            <div>
              <h2
                id="pin-modal-title"
                className="text-[17px] leading-snug font-semibold tracking-tight text-[#0B1115]"
              >
                {mode === "unlock"
                  ? "Unlock with Wallet PIN"
                  : mode === "change"
                    ? "Change 4-digit Wallet PIN"
                    : "Set up 4-digit Wallet PIN"}
              </h2>
              <p className="text-[13px] leading-snug text-slate-500 mt-0.5">
                Auto-relocks after 5 minutes.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close PIN modal"
            className="h-9 w-9 shrink-0 rounded-[10px] border border-slate-200 bg-white flex items-center justify-center text-slate-500 hover:bg-slate-50 hover:text-slate-900 transition-colors"
          >
            <X size={15} strokeWidth={1.8} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5">
          <PinCodeInput
            id="wallet-pin-input"
            label="4-digit PIN"
            value={pin}
            autoFocus
            onChange={(next) => {
              const prevLen = pin.length;
              setPin(next);
              setError("");
              if (needsConfirm && prevLen < 4 && next.length === 4) {
                confirmRef.current?.focus();
              }
            }}
          />

          {needsConfirm && (
            <PinCodeInput
              id="wallet-pin-confirm-input"
              label="Confirm 4-digit PIN"
              value={confirmPin}
              inputRef={confirmRef}
              onChange={(next) => {
                setConfirmPin(next);
                setError("");
              }}
            />
          )}

          {error && (
            <p className="text-xs font-medium text-red-600" role="alert">
              {error}
            </p>
          )}

          <button
            type="submit"
            className="w-full h-[48px] rounded-[12px] bg-[#0B1115] text-white text-[14.5px] font-semibold tracking-tight hover:bg-[#172026] active:scale-[0.99] transition-all"
          >
            {mode === "unlock" ? "Unlock wallet" : "Save Wallet PIN"}
          </button>
        </form>
      </div>
    </div>
  );
}

export type ChatTurn = {
  id: string;
  role: "user" | "assistant";
  text: string;
  suggestedAction?: {
    type: string;
    label: string;
    amount?: number;
    title?: string;
  } | null;
};

export function AskFintellecDrawer({
  open,
  origin,
  messages,
  loading,
  error,
  speaking = false,
  iqScore = 89,
  idleCash = 0,
  hideBalance = false,
  tightestCategoryName,
  initialView = "chat",
  onReset,
  onClose,
  onSend,
  onExecuteAction,
}: {
  open: boolean;
  origin?: { x: number; y: number } | null;
  messages: ChatTurn[];
  loading: boolean;
  error: string;
  speaking?: boolean;
  iqScore?: number;
  idleCash?: number;
  hideBalance?: boolean;
  tightestCategoryName?: string;
  initialView?: "chat" | "voice";
  onReset?: () => void;
  onClose: () => void;
  onSend: (text: string) => void;
  onExecuteAction: (action: { type: string; label: string; amount?: number; title?: string }) => void;
}) {
  const [draft, setDraft] = useState("");
  const [typingImpulse, setTypingImpulse] = useState(0);
  const [viewMode, setViewMode] = useState<"chat" | "voice">(initialView);
  const [simSpeak, setSimSpeak] = useState(true);
  const [liveMicActive, setLiveMicActive] = useState(false);
  const [voiceCaption, setVoiceCaption] = useState(
    "Listening… Speak naturally or tap a quick voice trigger below.",
  );
  const [splitPct, setSplitPct] = useState(60);
  const [sweptTurnIds, setSweptTurnIds] = useState<Record<string, boolean>>({});

  const scrollRef = useRef<HTMLDivElement>(null);
  const micStreamRef = useRef<MediaStream | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const waveBarRefs = useRef<Array<HTMLSpanElement | null>>([]);
  const voiceLevelRef = useRef(0);

  useEffect(() => {
    if (open) {
      setViewMode(initialView);
    } else {
      micStreamRef.current?.getTracks().forEach((tr) => tr.stop());
      micStreamRef.current = null;
      analyserRef.current = null;
      setLiveMicActive(false);
    }
  }, [open, initialView]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  useEffect(() => {
    if (scrollRef.current && (messages.length > 0 || error)) {
      scrollRef.current.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
    }
  }, [messages.length, loading, error]);

  useEffect(() => {
    if (!open || viewMode !== "voice") {
      voiceLevelRef.current = 0;
      return;
    }
    let rafId = 0;
    let simTick = 0;
    let lastTick = 0;
    const bins = new Uint8Array(32);

    const tick = (now = 0) => {
      rafId = window.requestAnimationFrame(tick);
      if (typeof document !== "undefined" && document.hidden) return;
      if (lastTick !== 0 && now - lastTick < 32) return;
      lastTick = now;

      simTick += 0.14;
      if (liveMicActive && analyserRef.current) {
        analyserRef.current.getByteFrequencyData(bins);
        let sum = 0;
        for (let i = 0; i < 16; i += 1) {
          const val = (bins[i * 2] ?? 0) / 255;
          sum += val;
          const el = waveBarRefs.current[i];
          if (el) el.style.height = `${Math.max(4, Math.round(val * 28))}px`;
        }
        voiceLevelRef.current = sum / 16;
      } else if (simSpeak) {
        const envelope = Math.max(
          0,
          Math.sin(simTick * 0.9) * 0.55 + Math.sin(simTick * 2.3) * 0.35 + 0.25,
        );
        const lvl = Math.min(1, envelope * 0.78);
        for (let i = 0; i < 16; i += 1) {
          const h = Math.round(5 + Math.abs(Math.sin(simTick * 2.8 + i * 0.55)) * 22 * lvl);
          const el = waveBarRefs.current[i];
          if (el) el.style.height = `${h}px`;
        }
        voiceLevelRef.current = lvl;
      } else {
        for (let i = 0; i < 16; i += 1) {
          const el = waveBarRefs.current[i];
          if (el) el.style.height = "4px";
        }
        voiceLevelRef.current = 0;
      }
    };

    rafId = window.requestAnimationFrame(tick);
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [open, viewMode, liveMicActive, simSpeak]);

  if (!open) return null;

  const vw = typeof window !== "undefined" ? window.innerWidth : 1440;
  const vh = typeof window !== "undefined" ? window.innerHeight : 900;
  const originDx = origin ? Math.round(origin.x - vw / 2) : 0;
  const originDy = origin ? Math.round(origin.y - vh / 2) : Math.round(vh * 0.36);

  const isActiveGlow = loading || speaking || viewMode === "voice";
  const smartActions = buildFinSmartActions({
    iqScore,
    idleCash,
    tightestCategoryName,
  });

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = draft.trim();
    if (!clean || loading) return;
    onSend(clean);
    setDraft("");
  };

  const handleToggleMic = async () => {
    if (liveMicActive) {
      micStreamRef.current?.getTracks().forEach((tr) => tr.stop());
      micStreamRef.current = null;
      analyserRef.current = null;
      setLiveMicActive(false);
      setVoiceCaption("Mic paused — tap Enable Live Mic anytime.");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new AudioCtx();
      const src = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 64;
      src.connect(analyser);
      micStreamRef.current = stream;
      analyserRef.current = analyser;
      setLiveMicActive(true);
      setVoiceCaption("Microphone active — speak naturally to FIN.");
    } catch {
      setVoiceCaption(
        "Microphone permission unavailable — simulated voice reactivity remains active.",
      );
    }
  };

  const idleSummary = formatMoneyDisplay(Math.max(0, Math.round(idleCash)), hideBalance);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/72 p-3 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label="FIN"
      onClick={onClose}
    >
      <div
        data-testid="fin-circular-bubble"
        onClick={(e) => e.stopPropagation()}
        style={
          {
            "--fin-origin-x": `${originDx}px`,
            "--fin-origin-y": `${originDy}px`,
          } as React.CSSProperties
        }
        className={`fin-bubble-emerge fin-sheet-wrap w-full max-w-[680px] ${
          isActiveGlow ? "is-active-glow" : ""
        }`}
      >
        <section
          aria-label="FIN Command Sheet"
          className="relative z-10 rounded-[23px] bg-gradient-to-b from-[#101514] to-[#090c0c] text-white flex flex-col max-h-[min(640px,calc(100vh-48px))] overflow-hidden"
        >
          {/* Sheet Header */}
          <div className="px-4 sm:px-6 py-4 border-b border-white/[0.08] flex items-center justify-between gap-2 sm:gap-3 shrink-0">
            <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
              <FinOrb
                size={40}
                variant="emerald"
                mode={viewMode === "voice" ? "voice" : loading || speaking ? "thinking" : "idle"}
                impulseTick={typingImpulse}
                audioLevelGetter={() => voiceLevelRef.current}
                speaking={isActiveGlow}
                label="FIN talking animation"
              />
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h2 className="text-[15px] font-bold tracking-tight text-white">FIN</h2>
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-[#14e2a8]/12 border border-[#14e2a8]/25 px-2.5 py-0.5 text-[11px] font-semibold text-[#14e2a8]">
                    <span
                      className={`h-1.5 w-1.5 rounded-full bg-[#14e2a8] ${
                        isActiveGlow ? "animate-ping" : ""
                      }`}
                    />
                    {loading ? "Thinking" : viewMode === "voice" ? "Voice" : "Live"}
                  </span>
                </div>
                <p
                  data-testid="fin-sheet-context-pill"
                  className="font-mono text-[11.5px] text-[#889490] truncate mt-0.5"
                >
                  My Account · {idleSummary} available
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
              {messages.length > 0 && onReset && viewMode === "chat" && (
                <button
                  type="button"
                  onClick={onReset}
                  title="New thread"
                  aria-label="Reset thread"
                  className="h-9 w-9 cursor-pointer rounded-xl border border-white/[0.08] bg-white/[0.04] hover:bg-white/[0.09] flex items-center justify-center text-slate-300 hover:text-white transition-colors"
                >
                  <RotateCcw size={14} />
                </button>
              )}

              <button
                type="button"
                data-testid="fin-sheet-voice-toggle"
                onClick={() => setViewMode((v) => (v === "voice" ? "chat" : "voice"))}
                className={`h-9 px-3 sm:px-3.5 cursor-pointer rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 sm:gap-2 transition-colors ${
                  viewMode === "voice"
                    ? "bg-[#14e2a8]/15 border-[#14e2a8]/45 text-[#14e2a8]"
                    : "bg-[#161c1a] hover:bg-[#1e2623] border-white/[0.11] text-white"
                }`}
              >
                <AudioLines size={14} className="text-[#14e2a8]" />
                <span>{viewMode === "voice" ? "Chat" : "Voice"}</span>
              </button>

              <button
                type="button"
                data-testid="fin-sheet-close-btn"
                onClick={onClose}
                aria-label="Close FIN"
                className="h-9 w-9 cursor-pointer rounded-xl flex items-center justify-center text-slate-400 hover:text-white hover:bg-white/[0.08] transition-colors"
              >
                <ChevronDown size={18} />
              </button>
            </div>
          </div>

          {viewMode === "chat" ? (
            <>
              {/* View A: Smart Actions + Conversational Stream */}
              <div
                ref={scrollRef}
                className="fin-scroll flex-1 overflow-y-auto px-5 sm:px-6 py-5 space-y-4"
              >
                {messages.length === 0 ? (
                  <div className="space-y-3.5">
                    <div className="flex items-center justify-between gap-3">
                      <span className="font-mono text-[11px] uppercase tracking-[0.12em] text-[#7a8782]">
                        Smart Actions
                      </span>
                      <span className="text-xs text-[#7a8782]">Synced with your data</span>
                    </div>

                    <div
                      data-testid="fin-smart-actions-grid"
                      className="grid grid-cols-1 sm:grid-cols-2 gap-3"
                    >
                      {smartActions.map((card) => (
                        <button
                          key={card.id}
                          type="button"
                          onClick={() => onSend(card.prompt)}
                          className="group text-left rounded-2xl border border-white/[0.08] bg-[#141918] hover:border-[#14e2a8]/40 hover:bg-[#171f1d] px-4 py-3.5 transition-all flex items-start justify-between gap-3"
                        >
                          <div className="min-w-0 space-y-1">
                            <span className="block font-mono text-[10.5px] font-medium uppercase tracking-[0.1em] text-[#7a8782]">
                              {card.tag}
                            </span>
                            <span className="block text-[14.5px] font-semibold text-white leading-snug">
                              {card.title}
                            </span>
                          </div>
                          <ArrowUpRight
                            size={15}
                            className="shrink-0 mt-0.5 text-slate-500 group-hover:text-[#14e2a8] group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-all"
                          />
                        </button>
                      ))}
                    </div>
                  </div>
                ) : (
                  <div className="space-y-3.5">
                    {messages.map((m) => {
                      const showSplitWidget =
                        m.role === "assistant" &&
                        idleCash >= 500 &&
                        /split|sweep|idle|allocation|savings/i.test(m.text) &&
                        !sweptTurnIds[m.id];

                      const roundedIdle = Math.max(500, Math.round(idleCash));
                      const sipAmt = Math.round((roundedIdle * splitPct) / 100);
                      const emgAmt = roundedIdle - sipAmt;

                      return (
                        <div
                          key={m.id}
                          className={`flex flex-col ${m.role === "user" ? "items-end" : "items-start"}`}
                        >
                          <div
                            className={`max-w-[88%] rounded-2xl px-4 py-2.5 text-[13.5px] leading-relaxed ${
                              m.role === "user"
                                ? "bg-[#14e2a8] text-[#041a13] font-semibold rounded-br-sm"
                                : "bg-white/[0.04] text-slate-100 border border-white/[0.08] rounded-tl-sm"
                            }`}
                          >
                            {m.text}

                            {showSplitWidget && (
                              <div className="mt-3 p-3.5 rounded-xl bg-black/35 border border-white/[0.08] space-y-2.5">
                                <div className="flex items-center justify-between text-xs font-mono">
                                  <span className="text-slate-300">
                                    Investment: <strong className="text-white">{formatINR(sipAmt)}</strong>
                                  </span>
                                  <span className="text-slate-300">
                                    Savings: <strong className="text-white">{formatINR(emgAmt)}</strong>
                                  </span>
                                </div>
                                <input
                                  type="range"
                                  min={0}
                                  max={100}
                                  step={5}
                                  value={splitPct}
                                  onChange={(e) => setSplitPct(Number(e.target.value))}
                                  aria-label="Idle cash split percentage"
                                  className="fin-slider"
                                />
                                <button
                                  type="button"
                                  onClick={() => {
                                    onExecuteAction({
                                      type: "move_to_savings",
                                      label: "Execute split to Savings",
                                      amount: emgAmt > 0 ? emgAmt : roundedIdle,
                                    });
                                    setSweptTurnIds((prev) => ({ ...prev, [m.id]: true }));
                                  }}
                                  className="w-full py-2 rounded-xl bg-[#14e2a8] text-[#041a13] text-xs font-semibold hover:bg-[#3df0bd] transition-colors"
                                >
                                  Move {formatINR(emgAmt > 0 ? emgAmt : roundedIdle)} to Savings
                                </button>
                              </div>
                            )}
                          </div>

                          {m.suggestedAction && (
                            <button
                              type="button"
                              onClick={() => onExecuteAction(m.suggestedAction!)}
                              className="mt-2 inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#14e2a8] text-[#041a13] text-xs font-semibold hover:bg-[#3df0bd] transition-colors"
                            >
                              {m.suggestedAction.label}
                              {m.suggestedAction.amount
                                ? ` (${formatINR(m.suggestedAction.amount)})`
                                : ""}
                              <ArrowRight size={13} />
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}

                {loading && (
                  <div className="inline-flex items-center gap-2.5 text-xs text-[#14e2a8] font-medium">
                    <FinOrb size={20} variant="emerald" mode="thinking" speaking />
                    <span>FIN is checking your numbers…</span>
                  </div>
                )}

                {error && (
                  <div
                    role="alert"
                    data-testid="fin-chat-error"
                    className="text-xs text-amber-200 bg-amber-950/45 border border-amber-400/25 rounded-xl px-3.5 py-2.5 leading-relaxed"
                  >
                    {error}
                  </div>
                )}
              </div>

              {/* Keystroke-Reactive Composer */}
              <div className="px-5 sm:px-6 pb-5 pt-1 shrink-0">
                <form
                  onSubmit={submit}
                  className="flex items-center gap-2.5 rounded-2xl border border-[#14e2a8]/55 focus-within:border-[#14e2a8] bg-[#0b100f] px-4 py-2.5 shadow-[0_0_0_1px_rgba(20,226,168,0.12)] transition-colors"
                >
                  <input
                    type="text"
                    value={draft}
                    onChange={(e) => {
                      setDraft(e.target.value);
                      setTypingImpulse((n) => n + 1);
                    }}
                    placeholder="Ask FIN about budgets, savings, or spending..."
                    aria-label="Ask FIN about budgets, savings, or spending"
                    className="min-w-0 flex-1 appearance-none border-0 bg-transparent text-sm text-white placeholder:text-[#7a8489] outline-none focus:outline-none focus-visible:outline-none focus:ring-0"
                  />
                  <span className="hidden sm:inline-flex h-7 w-7 items-center justify-center rounded-lg border border-white/12 bg-white/[0.04] font-mono text-[11px] text-slate-400 shrink-0">
                    ↵
                  </span>
                  <button
                    type="submit"
                    disabled={loading || !draft.trim()}
                    aria-label="Send message"
                    className="h-9 w-9 rounded-xl bg-[#0e5a44] hover:bg-[#14e2a8] text-[#14e2a8] hover:text-[#041a13] disabled:bg-[#0c3f30] disabled:text-[#061812] flex items-center justify-center transition-colors shrink-0"
                  >
                    <ArrowRight size={16} strokeWidth={2.2} />
                  </button>
                </form>
              </div>
            </>
          ) : (
            /* View B: Live Voice Reactive Mode */
            <div
              data-testid="fin-voice-mode-view"
              className="flex flex-col items-center justify-between px-6 py-6 gap-5"
            >
              <div className="relative flex items-center justify-center w-[176px] h-[176px]">
                <div
                  aria-hidden="true"
                  className="absolute inset-4 rounded-full blur-2xl opacity-30 pointer-events-none bg-[#14e2a8]"
                />
                <FinOrb
                  size={172}
                  variant="bare"
                  mode="voice"
                  audioLevelGetter={() => voiceLevelRef.current}
                  speaking
                  label="FIN audio-reactive voice sphere"
                />
              </div>

              {/* Real-Time Waveform Bars */}
              <div className="flex items-center justify-center gap-1 h-7" aria-hidden="true">
                {Array.from({ length: 16 }, (_, idx) => (
                  <span
                    key={idx}
                    ref={(el) => {
                      waveBarRefs.current[idx] = el;
                    }}
                    className="w-1 rounded-full bg-[#14e2a8]/85 transition-all duration-75"
                    style={{ height: "6px" }}
                  />
                ))}
              </div>

              <p className="text-center text-sm text-slate-200 max-w-[420px] leading-relaxed min-h-[40px]">
                {voiceCaption}
              </p>

              <div className="w-full flex flex-col gap-3">
                <div className="flex flex-wrap items-center justify-center gap-2">
                  {smartActions.slice(0, 2).map((act) => (
                    <button
                      key={act.id}
                      type="button"
                      onClick={() => {
                        setVoiceCaption(`"${act.title}"`);
                        setViewMode("chat");
                        onSend(act.prompt);
                      }}
                      className="text-xs px-3.5 py-1.5 rounded-full border border-white/12 bg-white/[0.04] hover:border-[#14e2a8]/55 text-slate-200 transition-colors"
                    >
                      Ask: &ldquo;{act.title}&rdquo;
                    </button>
                  ))}
                </div>

                <div className="flex items-center justify-center gap-2">
                  <button
                    type="button"
                    onClick={() => void handleToggleMic()}
                    className="text-xs font-semibold px-3.5 py-1.5 rounded-full border border-white/15 bg-white/[0.06] hover:bg-white/[0.12] text-white transition-colors"
                  >
                    {liveMicActive ? "Live Mic: ON" : "Enable Live Mic"}
                  </button>
                  <button
                    type="button"
                    onClick={() => setSimSpeak((v) => !v)}
                    className="text-xs font-semibold px-3.5 py-1.5 rounded-full border border-[#14e2a8]/35 bg-[#14e2a8]/12 text-[#14e2a8] transition-colors"
                  >
                    Simulate Wave: {simSpeak ? "ON" : "OFF"}
                  </button>
                </div>
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
