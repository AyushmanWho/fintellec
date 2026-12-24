import { Component, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useNavigate, useSearchParams } from "react-router";
import {
  BarChart3,
  Bell,
  Check,
  Landmark,
  LayoutGrid,
  Lock,
  Plus,
  Search,
  User,
  Wallet,
} from "lucide-react";
import type { User as FirebaseUser } from "firebase/auth";
import { FinLogo, FinOrb } from "../ai/FinOrb";
import { FinAmbientProvider, FinAmbientStrip } from "../ai/FinAmbient";
import {
  FinApiError,
  fetchApiHealth,
  requestAiChat,
  requestAiCoach,
  requestAiNudge,
} from "../../lib/finApiClient";
import {
  buildActionFinNudge,
  buildPageFinNudge,
  type FinActionEvent,
  type FinNudge,
} from "../../lib/finAmbientEngine";
import { formatINR } from "../../lib/studentFinance";
import {
  buildDemoDashboardState,
  computeAchievementsAndCompletion,
  computeCashflow12Months,
  computeCategoryBreakdown,
  computeFinancialIQ,
  computeOverviewMetrics,
  getMonthPrefix,
  hashWalletPin,
  loadDashboardState,
  saveDashboardState,
  toISODate,
  verifyWalletPin,
  type AnalyticsWindow,
  type ChoicePace,
  type DashboardState,
  type DashboardTab,
  type ExpenseRecord,
  type GoalRecord,
  type PaymentMode,
  type WalletBucket,
  type WalletMovementRecord,
} from "../../lib/dashboardEngine";
import {
  cloudAddExpense,
  cloudAddWalletMovement,
  cloudCreateGoal,
  cloudDeleteExpense,
  cloudDeleteGoal,
  cloudSaveBudget,
  cloudUpdateGoalSaved,
  cloudUpdateProfileAction,
  loadUserDashboardFromCloud,
  signInWithGoogle,
  signOutAccount,
  subscribeAuth,
} from "../../lib/firebase";
import {
  AddBudgetModal,
  AddExpenseModal,
  AskFintellecDrawer,
  FinancialIQModal,
  QuickSearchModal,
  WalletPinModal,
  type ChatTurn,
} from "./DashboardModals";
import { DashboardOverviewTab } from "./DashboardOverviewTab";
import {
  AnalyticsView,
  FinancesView,
  ProfileView,
  StylizedAvatar,
  WalletView,
} from "./DashboardSubViews";
import { AnimatedInt } from "./DashboardMotion";

class DashboardErrorBoundary extends Component<
  { children: ReactNode },
  { hasError: boolean; message: string }
> {
  constructor(props: { children: ReactNode }) {
    super(props);
    this.state = { hasError: false, message: "" };
  }
  static getDerivedStateFromError(error: Error) {
    return { hasError: true, message: error.message || "Unexpected dashboard error." };
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="max-w-xl mx-auto my-24 rounded-2xl border border-slate-200 bg-white p-8 text-center space-y-4">
          <h2 className="text-lg font-semibold text-slate-950">Something went wrong in the dashboard</h2>
          <p className="text-xs text-slate-600 font-mono break-all">{this.state.message}</p>
          <button
            type="button"
            onClick={() => this.setState({ hasError: false, message: "" })}
            className="px-4 py-2 rounded-xl bg-slate-950 text-white text-xs font-semibold"
          >
            Reload view
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

type DockKey = "dashboard" | "finances" | "ai" | "wallet" | "analytics";

const DOCK_LEFT_ITEMS: ReadonlyArray<{
  id: Extract<DockKey, "dashboard" | "finances">;
  label: string;
  Icon: typeof LayoutGrid;
}> = [
  { id: "dashboard", label: "Dashboard", Icon: LayoutGrid },
  { id: "finances", label: "Finances", Icon: Landmark },
];

const DOCK_RIGHT_ITEMS: ReadonlyArray<{
  id: Extract<DockKey, "wallet" | "analytics">;
  label: string;
  Icon: typeof LayoutGrid;
}> = [
  { id: "wallet", label: "Wallet", Icon: Wallet },
  { id: "analytics", label: "Analytics", Icon: BarChart3 },
];

/** Custom animated eye icon that smoothly blinks and closes/opens its eyelid when toggled */
function BlinkingEyeIcon({
  closed,
  blinkTick,
  className = "w-[17px] h-[17px]",
}: {
  closed: boolean;
  blinkTick: number;
  className?: string;
}) {
  const blinkClass =
    blinkTick === 0 ? "" : blinkTick % 2 === 1 ? "eye-blink-a" : "eye-blink-b";

  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.85}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={`${className} overflow-visible ${closed ? "eye-is-closed" : ""}`}
    >
      <g className={`eye-blink-group ${blinkClass}`}>
        <path
          className="eye-lid-upper"
          d="M2.5 12 C5.2 6.5 8.6 5.2 12 5.2 C15.4 5.2 18.8 6.5 21.5 12"
        />
        <path
          className="eye-lid-lower"
          d="M2.5 12 C5.2 17.5 8.6 18.8 12 18.8 C15.4 18.8 18.8 17.5 21.5 12"
        />
        <g className="eye-pupil">
          <circle cx="12" cy="12" r="2.65" fill="currentColor" stroke="none" />
          <circle cx="13.05" cy="10.95" r="0.85" fill="#ffffff" stroke="none" opacity="0.85" />
        </g>
        <g className="eye-lashes" strokeWidth={1.6}>
          <path d="M7.2 16.3 L6.1 18.4" />
          <path d="M12 17.1 L12 19.5" />
          <path d="M16.8 16.3 L17.9 18.4" />
        </g>
      </g>
    </svg>
  );
}

function DashboardWorkspaceInner() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [realState, setRealState] = useState<DashboardState>(() => loadDashboardState());
  const [isDemoMode, setIsDemoMode] = useState(false);
  const [demoState, setDemoState] = useState<DashboardState | null>(null);
  const [activeTab, setActiveTab] = useState<DashboardTab>("dashboard");
  const [dockTicks, setDockTicks] = useState<Record<DockKey, number>>({
    dashboard: 0,
    finances: 0,
    ai: 0,
    wallet: 0,
    analytics: 0,
  });

  const triggerDockAnim = (key: DockKey) => {
    setDockTicks((prev) => ({ ...prev, [key]: prev[key] + 1 }));
  };

  const getDockAnimClass = (key: DockKey) => {
    const tick = dockTicks[key];
    if (tick === 0) return "";
    return tick % 2 === 1 ? `dock-anim-${key}-a` : `dock-anim-${key}-b`;
  };
  const [eyeBlinkTick, setEyeBlinkTick] = useState(0);

  // Firebase Auth state
  const [cloudUser, setCloudUser] = useState<FirebaseUser | null>(null);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState("");

  // Active state pointer (Demo mode never mutates realState!)
  const state = isDemoMode && demoState ? demoState : realState;
  const updateState = (updater: (prev: DashboardState) => DashboardState) => {
    if (isDemoMode) {
      setDemoState((prev) => (prev ? updater(prev) : prev));
    } else {
      setRealState(updater);
    }
  };

  // Persist real state locally
  useEffect(() => {
    saveDashboardState(realState);
  }, [realState]);

  // Auto-launch onboarding for newly created / incomplete accounts unless previewing demo mode
  useEffect(() => {
    if (realState.profile.onboardingComplete === false && !isDemoMode && searchParams.get("demo") !== "1") {
      navigate("/onboarding", { replace: true });
    }
  }, [realState.profile.onboardingComplete, isDemoMode, searchParams, navigate]);

  // Subscribe to Firebase Auth & hydrate Firestore when signed in
  useEffect(() => {
    const unsub = subscribeAuth((user) => {
      setCloudUser(user);
      if (user) {
        loadUserDashboardFromCloud(user)
          .then((cloudState) => {
            setRealState(cloudState);
            setAuthError("");
          })
          .catch((err) => {
            setAuthError(err instanceof Error ? err.message : "Failed to sync cloud data.");
          });
      }
    });
    return unsub;
  }, []);

  // Modals & Popovers
  const [addExpenseOpen, setAddExpenseOpen] = useState(false);
  const [addBudgetOpen, setAddBudgetOpen] = useState(false);
  const [iqOpen, setIqOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [askOpen, setAskOpen] = useState(false);
  const [askInitialView, setAskInitialView] = useState<"chat" | "voice">("chat");
  const [finBubbleOrigin, setFinBubbleOrigin] = useState<{ x: number; y: number } | null>(null);

  const openFinBubbleFrom = (
    target?: EventTarget | null,
    initialView: "chat" | "voice" = "chat",
  ) => {
    const el =
      target instanceof HTMLElement
        ? target
        : document.activeElement instanceof HTMLElement
          ? document.activeElement
          : null;
    if (el) {
      const r = el.getBoundingClientRect();
      setFinBubbleOrigin({ x: r.left + r.width / 2, y: r.top + r.height / 2 });
    } else {
      setFinBubbleOrigin(null);
    }
    setAskInitialView(initialView);
    setAskOpen(true);
  };

  // PIN & App Lock state (auto-relock after 5 minutes)
  const [pinModal, setPinModal] = useState<{
    open: boolean;
    mode: "setup" | "unlock" | "change";
    afterUnlock?: () => void;
  }>({ open: false, mode: "setup" });
  const [pinUnlocked, setPinUnlocked] = useState(false);
  const [appLocked, setAppLocked] = useState(
    () => Boolean(realState.wallet.pinHash && realState.wallet.appLockEnabled),
  );
  const [appLockPin, setAppLockPin] = useState("");
  const [appLockErr, setAppLockErr] = useState("");
  const pinTimerRef = useRef<number | null>(null);

  const unlockPinFor5Min = () => {
    setPinUnlocked(true);
    if (pinTimerRef.current !== null) window.clearTimeout(pinTimerRef.current);
    pinTimerRef.current = window.setTimeout(() => {
      setPinUnlocked(false);
    }, 5 * 60 * 1000);
  };

  useEffect(() => {
    return () => {
      if (pinTimerRef.current !== null) window.clearTimeout(pinTimerRef.current);
    };
  }, []);

  // Global Cmd+K / Ctrl+K Quick Search shortcut
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
      } else if (e.key === "Escape") {
        setSearchOpen(false);
        setNotifOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  // Toast with Undo
  const [toast, setToast] = useState<{ message: string; undo?: DashboardState } | null>(null);
  const toastTimer = useRef<number | null>(null);
  const showToast = (message: string, undo?: DashboardState) => {
    if (toastTimer.current !== null) window.clearTimeout(toastTimer.current);
    setToast({ message, undo });
    toastTimer.current = window.setTimeout(() => setToast(null), 5000);
  };

  // Derived analytics & metrics
  const overview = useMemo(() => computeOverviewMetrics(state), [state]);
  const categories = useMemo(
    () => computeCategoryBreakdown(state.budgets, state.expenses, getMonthPrefix()),
    [state.budgets, state.expenses],
  );
  const cashflow12 = useMemo(
    () => computeCashflow12Months(state.expenses, overview.totalIncome),
    [state.expenses, overview.totalIncome],
  );
  const iq = useMemo(() => computeFinancialIQ(state), [state]);
  const { achievements, earnedCount, completionPct, completionItems } = useMemo(
    () => computeAchievementsAndCompletion(state),
    [state],
  );
  const unreadNotifs = state.notifications.filter((n) => !n.read).length;

  // AI states
  const [coachState, setCoachState] = useState<{
    tag: string;
    headline: string;
    tips: string[];
    loading: boolean;
    error: string;
  }>({
    tag: "SAVINGS ON TRACK",
    headline: "Healthy savings ratio this month — keep your daily pace steady.",
    tips: [
      "Click FIN to get tailored recommendations from your live rupee ledger.",
    ],
    loading: false,
    error: "",
  });
  const [iqAiTips, setIqAiTips] = useState<string[] | null>(null);
  const [iqAiLoading, setIqAiLoading] = useState(false);
  const [iqAiError, setIqAiError] = useState("");

  const [analyticsAi, setAnalyticsAi] = useState<{ headline: string; tips: string[] } | null>(null);
  const [analyticsAiLoading, setAnalyticsAiLoading] = useState(false);
  const [analyticsAiError, setAnalyticsAiError] = useState("");

  const [goalsAiTips, setGoalsAiTips] = useState<string[] | null>(null);
  const [goalsAiLoading, setGoalsAiLoading] = useState(false);
  const [goalsAiError, setGoalsAiError] = useState("");

  const [reportAi, setReportAi] = useState<{ headline: string; tips: string[] } | null>(null);
  const [reportAiLoading, setReportAiLoading] = useState(false);
  const [reportAiError, setReportAiError] = useState("");

  const [chatTurns, setChatTurns] = useState<ChatTurn[]>([]);
  const [chatLoading, setChatLoading] = useState(false);
  const [chatError, setChatError] = useState("");
  const [finSpeaking, setFinSpeaking] = useState(false);
  const finSpeakTimerRef = useRef<number | null>(null);

  // Ambient FIN companion state: pokes in on every tab visit and every user action
  const [ambientNudge, setAmbientNudge] = useState<FinNudge>(() =>
    buildPageFinNudge("dashboard", state, overview, categories, iq),
  );
  const [ambientPulse, setAmbientPulse] = useState(false);
  const ambientPulseTimerRef = useRef<number | null>(null);
  const ambientSeqRef = useRef(0);
  const pendingFinActionRef = useRef<FinActionEvent | null>(null);
  const lastTabRef = useRef<DashboardTab>(activeTab);
  const aiUnavailableRef = useRef(false);

  useEffect(() => {
    let active = true;
    void fetchApiHealth()
      .then((h) => {
        if (active && !h.aiConfigured) {
          aiUnavailableRef.current = true;
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const pulseAmbientOrb = () => {
    setAmbientPulse(true);
    if (ambientPulseTimerRef.current !== null) window.clearTimeout(ambientPulseTimerRef.current);
    ambientPulseTimerRef.current = window.setTimeout(() => setAmbientPulse(false), 1800);
  };

  const requestAmbientGeminiUpgrade = (
    triggerType: "page" | "action",
    targetTitle: string,
    actionSummary: string,
    seq: number,
  ) => {
    if (aiUnavailableRef.current) return;
    void requestAiNudge({
      triggerType,
      targetTitle,
      actionSummary,
      context: {
        profession: state.profile.profession,
        monthlyPool: state.profile.monthlyPool,
        totalIncome: overview.totalIncome,
        monthlyExpense: overview.monthlyExpense,
        totalBalance: overview.totalBalance,
        savingsRatePct: overview.savingsRatePct,
        dailySafeSpend: overview.dailySafeSpend,
        daysLeft: overview.daysLeft,
        iqScore: iq.score,
        topCategories: categories.slice(0, 4).map((c) => ({
          name: c.budget.name,
          spent: c.spent,
          limit: c.budget.limit,
          status: c.status,
        })),
      },
    })
      .then((json) => {
        if (seq !== ambientSeqRef.current) return;
        if (json && typeof json.headline === "string" && json.headline.trim()) {
          setAmbientNudge((prev) => ({
            ...prev,
            headline: json.headline.trim(),
            suggestion:
              typeof json.suggestion === "string" && json.suggestion.trim()
                ? json.suggestion.trim()
                : prev.suggestion,
            askPrompt:
              typeof json.askPrompt === "string" && json.askPrompt.trim()
                ? json.askPrompt.trim()
                : prev.askPrompt,
          }));
        }
      })
      .catch((err) => {
        if (
          err instanceof FinApiError &&
          (err.code === "AI_NOT_CONFIGURED" || err.code === "AI_KEY_INVALID")
        ) {
          aiUnavailableRef.current = true;
        }
      });
  };

  // React immediately whenever an action mutates dashboard state
  useEffect(() => {
    const pending = pendingFinActionRef.current;
    if (!pending) return;
    pendingFinActionRef.current = null;
    ambientSeqRef.current += 1;
    const seq = ambientSeqRef.current;
    const next = buildActionFinNudge(pending, state, overview, categories);
    setAmbientNudge(next);
    pulseAmbientOrb();
    requestAmbientGeminiUpgrade("action", pending.label, `${pending.type}: ${pending.label}`, seq);
  }, [state, overview, categories]);

  // React immediately whenever user switches tabs
  useEffect(() => {
    if (lastTabRef.current === activeTab) return;
    lastTabRef.current = activeTab;
    ambientSeqRef.current += 1;
    const seq = ambientSeqRef.current;
    const next = buildPageFinNudge(activeTab, state, overview, categories, iq);
    setAmbientNudge(next);
    pulseAmbientOrb();
    requestAmbientGeminiUpgrade("page", `${activeTab} tab`, `Navigated to ${activeTab}`, seq);
  }, [activeTab, state, overview, categories, iq]);

  useEffect(() => {
    return () => {
      if (finSpeakTimerRef.current !== null) window.clearTimeout(finSpeakTimerRef.current);
      if (ambientPulseTimerRef.current !== null) window.clearTimeout(ambientPulseTimerRef.current);
    };
  }, []);

  const buildAiContext = () => ({
    profession: state.profile.profession,
    monthlyPool: state.profile.monthlyPool,
    extraIncome: state.profile.extraIncome,
    totalIncome: overview.totalIncome,
    monthlyExpense: overview.monthlyExpense,
    totalBalance: overview.totalBalance,
    savings: overview.savings,
    savingsRatePct: overview.savingsRatePct,
    dailySafeSpend: overview.dailySafeSpend,
    daysLeft: overview.daysLeft,
    financialIQ: iq,
    wallet: {
      available: state.wallet.available,
      savings: state.wallet.savings,
      investment: state.wallet.investment,
      goalsReserve: state.wallet.goalsReserve,
    },
    categories: categories.map((c) => ({
      name: c.budget.name,
      spent: c.spent,
      limit: c.budget.limit,
      status: c.status,
    })),
    goals: state.goals.map((g) => ({ title: g.title, saved: g.saved, target: g.target })),
    recentExpenses: state.expenses.slice(0, 8).map((e) => ({
      title: e.title,
      amount: e.amount,
      paymentMode: e.paymentMode,
      date: e.date,
    })),
  });

  const callAiCoach = (
    mode: "dashboard" | "analytics" | "iq" | "report" | "goals",
    extra?: Record<string, unknown>,
  ) =>
    requestAiCoach({
      mode,
      context: { ...buildAiContext(), ...(extra ?? {}) },
    });

  const handleGenerateDashboardCoach = async () => {
    setCoachState((p) => ({ ...p, loading: true, error: "" }));
    try {
      const data = await callAiCoach("dashboard");
      setCoachState({
        tag: data.tag,
        headline: data.headline,
        tips: data.tips,
        loading: false,
        error: "",
      });
    } catch (err) {
      setCoachState((p) => ({
        ...p,
        loading: false,
        error: err instanceof Error ? err.message : "Could not reach AI Money Coach.",
      }));
    }
  };

  const handleGenerateIqAi = async () => {
    setIqAiLoading(true);
    setIqAiError("");
    try {
      const data = await callAiCoach("iq");
      setIqAiTips(data.tips);
    } catch (err) {
      setIqAiError(err instanceof Error ? err.message : "Could not reach AI suggestions.");
    } finally {
      setIqAiLoading(false);
    }
  };

  const handleGenerateAnalyticsAi = async (windowType: AnalyticsWindow, categoryId: string) => {
    setAnalyticsAiLoading(true);
    setAnalyticsAiError("");
    try {
      const data = await callAiCoach("analytics", { windowType, categoryId });
      setAnalyticsAi({ headline: data.headline, tips: data.tips });
    } catch (err) {
      setAnalyticsAiError(err instanceof Error ? err.message : "Could not reach AI analytics.");
    } finally {
      setAnalyticsAiLoading(false);
    }
  };

  const handleGenerateGoalsAi = async () => {
    setGoalsAiLoading(true);
    setGoalsAiError("");
    try {
      const data = await callAiCoach("goals");
      setGoalsAiTips([data.headline, ...data.tips]);
    } catch (err) {
      setGoalsAiError(err instanceof Error ? err.message : "Could not generate pace tips.");
    } finally {
      setGoalsAiLoading(false);
    }
  };

  const handleGenerateReportAi = async () => {
    setReportAiLoading(true);
    setReportAiError("");
    try {
      const data = await callAiCoach("report");
      setReportAi({ headline: data.headline, tips: data.tips });
    } catch (err) {
      setReportAiError(err instanceof Error ? err.message : "Could not generate AI report.");
    } finally {
      setReportAiLoading(false);
    }
  };

  const handleSendChat = async (text: string) => {
    const userTurn: ChatTurn = { id: `u-${Date.now()}`, role: "user", text };
    const nextHistory = [...chatTurns, userTurn];
    setChatTurns(nextHistory);
    setChatLoading(true);
    setChatError("");
    try {
      const data = await requestAiChat({
        message: text,
        history: nextHistory.slice(-6).map((t) => ({ role: t.role, text: t.text })),
        context: buildAiContext(),
      });
      setChatTurns((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: "assistant",
          text: data.reply,
          suggestedAction: data.suggestedAction ?? null,
        },
      ]);
      setFinSpeaking(true);
      if (finSpeakTimerRef.current !== null) window.clearTimeout(finSpeakTimerRef.current);
      finSpeakTimerRef.current = window.setTimeout(() => setFinSpeaking(false), 3200);
    } catch (err) {
      if (
        err instanceof FinApiError &&
        (err.code === "AI_NOT_CONFIGURED" || err.code === "AI_KEY_INVALID")
      ) {
        aiUnavailableRef.current = true;
      }
      setChatError(err instanceof Error ? err.message : "Failed to reach Fin.");
    } finally {
      setChatLoading(false);
    }
  };

  const handleAskFinFromAmbient = (prompt: string, sourceEl?: HTMLElement | null) => {
    openFinBubbleFrom(sourceEl, "chat");
    void handleSendChat(prompt);
  };

  // Mutation handlers (all support cloud sync when signed in & not in demo mode)
  const handleAddExpense = (payload: {
    title: string;
    categoryId: string;
    amount: number;
    paymentMode: PaymentMode;
    date: string;
    notes: string;
  }) => {
    const prevSnapshot = state;
    const newExp: ExpenseRecord = {
      id: `exp-${Date.now()}`,
      ...payload,
    };
    const today = toISODate();
    updateState((prev) => {
      const isNewDay = prev.profile.lastActiveDate !== today;
      const nextStreak = isNewDay ? prev.profile.currentStreak + 1 : Math.max(1, prev.profile.currentStreak);
      return {
        ...prev,
        profile: {
          ...prev.profile,
          currentStreak: nextStreak,
          bestStreak: Math.max(prev.profile.bestStreak, nextStreak),
          activeDays: isNewDay ? prev.profile.activeDays + 1 : prev.profile.activeDays,
          lastActiveDate: today,
        },
        expenses: [newExp, ...prev.expenses],
      };
    });
    if (!isDemoMode && cloudUser) {
      void cloudAddExpense(cloudUser.uid, newExp).catch(() => {});
    }
    const catName = state.budgets.find((b) => b.id === payload.categoryId)?.name ?? payload.categoryId;
    pendingFinActionRef.current = {
      type: "add_expense",
      label: payload.title,
      amount: payload.amount,
      categoryName: catName,
    };
    showToast(`Logged ${formatINR(newExp.amount)} (${newExp.title}) via ${newExp.paymentMode}`, prevSnapshot);
  };

  const handleDeleteExpense = (id: string) => {
    const target = state.expenses.find((e) => e.id === id);
    if (!target) return;
    const prevSnapshot = state;
    updateState((prev) => ({
      ...prev,
      expenses: prev.expenses.filter((e) => e.id !== id),
    }));
    if (!isDemoMode && cloudUser) {
      void cloudDeleteExpense(cloudUser.uid, id).catch(() => {});
    }
    pendingFinActionRef.current = {
      type: "delete_expense",
      label: target.title,
      amount: target.amount,
    };
    showToast(`Deleted "${target.title}" (${formatINR(target.amount)})`, prevSnapshot);
  };

  const handleAddExtraIncome = (amount: number, note: string) => {
    const prevSnapshot = state;
    const nextExtra = state.profile.extraIncome + amount;
    updateState((prev) => ({
      ...prev,
      profile: { ...prev.profile, extraIncome: prev.profile.extraIncome + amount },
    }));
    if (!isDemoMode && cloudUser) {
      void cloudUpdateProfileAction(cloudUser.uid, { extraIncome: nextExtra }).catch(() => {});
    }
    pendingFinActionRef.current = {
      type: "add_income",
      label: note,
      amount,
    };
    showToast(`Added ${formatINR(amount)} extra income (${note})`, prevSnapshot);
  };

  const handleAddBudget = (payload: { name: string; limit: number; icon: string }) => {
    const id = payload.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "") || `cat-${Date.now()}`;
    const uniqueId = state.budgets.some((b) => b.id === id) ? `${id}-${Date.now().toString().slice(-3)}` : id;
    const nextBudget = { id: uniqueId, ...payload };
    updateState((prev) => ({
      ...prev,
      budgets: [...prev.budgets, nextBudget],
    }));
    if (!isDemoMode && cloudUser) {
      void cloudSaveBudget(cloudUser.uid, nextBudget).catch(() => {});
    }
    pendingFinActionRef.current = {
      type: "add_budget",
      label: payload.name,
      amount: payload.limit,
    };
    showToast(`Added ${payload.icon} ${payload.name} budget (${formatINR(payload.limit)}/mo)`);
  };

  const handleUpdateAllowance = (patch: {
    monthlyPool?: number;
    extraIncome?: number;
    resetDay?: number;
  }) => {
    updateState((prev) => ({
      ...prev,
      profile: { ...prev.profile, ...patch },
    }));
    if (!isDemoMode && cloudUser) {
      void cloudUpdateProfileAction(cloudUser.uid, patch).catch(() => {});
    }
    pendingFinActionRef.current = {
      type: "update_allowance",
      label: "Allowance & income settings",
      amount: patch.monthlyPool ?? patch.extraIncome,
    };
  };

  const handleContributeGoal = (goalId: string, amount: number) => {
    const target = state.goals.find((g) => g.id === goalId);
    if (!target) return;
    const prevSnapshot = state;
    const nextSaved = Math.min(target.target, target.saved + amount);
    const mov: WalletMovementRecord = {
      id: `mov-${Date.now()}`,
      type: "goal",
      fromBucket: "available",
      toBucket: "goalsReserve",
      amount,
      note: `Contributed to ${target.title}`,
      date: toISODate(),
    };
    const nextAvail = Math.max(0, state.wallet.available - amount);
    const nextGoalsRes = state.wallet.goalsReserve + amount;
    updateState((prev) => ({
      ...prev,
      goals: prev.goals.map((g) => (g.id === goalId ? { ...g, saved: nextSaved } : g)),
      wallet: {
        ...prev.wallet,
        available: nextAvail,
        goalsReserve: nextGoalsRes,
      },
      movements: [mov, ...prev.movements].slice(0, 30),
    }));
    if (!isDemoMode && cloudUser) {
      void cloudUpdateGoalSaved(cloudUser.uid, goalId, nextSaved).catch(() => {});
      void cloudAddWalletMovement(cloudUser.uid, mov).catch(() => {});
      void cloudUpdateProfileAction(cloudUser.uid, {
        walletAvailable: nextAvail,
        walletGoalsReserve: nextGoalsRes,
      }).catch(() => {});
    }
    pendingFinActionRef.current = {
      type: "contribute_goal",
      label: target.title,
      amount,
    };
    showToast(`Moved ${formatINR(amount)} into ${target.title}`, prevSnapshot);
  };

  const handleCreateGoal = (payload: {
    title: string;
    subtitle: string;
    target: number;
    targetDate: string;
  }) => {
    const newGoal: GoalRecord = {
      id: `goal-${Date.now()}`,
      title: payload.title,
      subtitle: payload.subtitle,
      saved: 0,
      target: payload.target,
      targetDate: payload.targetDate,
      custom: true,
    };
    updateState((prev) => ({
      ...prev,
      goals: [...prev.goals, newGoal],
    }));
    if (!isDemoMode && cloudUser) {
      void cloudCreateGoal(cloudUser.uid, newGoal).catch(() => {});
    }
    pendingFinActionRef.current = {
      type: "create_goal",
      label: newGoal.title,
      amount: newGoal.target,
    };
    showToast(`Created goal "${newGoal.title}" (${formatINR(newGoal.target)})`);
  };

  const handleDeleteGoal = (goalId: string) => {
    const target = state.goals.find((g) => g.id === goalId);
    if (!target) return;
    const prevSnapshot = state;
    updateState((prev) => ({
      ...prev,
      goals: prev.goals.filter((g) => g.id !== goalId),
    }));
    if (!isDemoMode && cloudUser) {
      void cloudDeleteGoal(cloudUser.uid, goalId).catch(() => {});
    }
    pendingFinActionRef.current = {
      type: "delete_goal",
      label: `Removed goal "${target.title}"`,
    };
    showToast(`Removed goal "${target.title}"`, prevSnapshot);
  };

  const handleCommitChoice = (payload: {
    title: string;
    amount: number;
    pace: ChoicePace;
    goalId: string;
  }) => {
    if (payload.pace === "wait") {
      if (payload.goalId) handleContributeGoal(payload.goalId, 500);
      return;
    }
    handleAddExpense({
      title: payload.pace === "split" ? `${payload.title} (Month 1 of 3)` : payload.title,
      categoryId: "other",
      amount: payload.amount,
      paymentMode: "UPI",
      date: toISODate(),
      notes: "Logged from 5-second choice check",
    });
    pendingFinActionRef.current = {
      type: "choice_check",
      label: payload.title,
      amount: payload.amount,
    };
  };

  const handleWalletAddFunds = (amount: number, bucket: WalletBucket, note: string) => {
    const mov: WalletMovementRecord = {
      id: `mov-${Date.now()}`,
      type: "add",
      fromBucket: "external",
      toBucket: bucket,
      amount,
      note,
      date: toISODate(),
    };
    const nextWallet = { ...state.wallet, [bucket]: state.wallet[bucket] + amount };
    updateState((prev) => ({
      ...prev,
      wallet: nextWallet,
      movements: [mov, ...prev.movements].slice(0, 30),
    }));
    if (!isDemoMode && cloudUser) {
      void cloudAddWalletMovement(cloudUser.uid, mov).catch(() => {});
      void cloudUpdateProfileAction(cloudUser.uid, {
        walletAvailable: nextWallet.available,
        walletSavings: nextWallet.savings,
        walletInvestment: nextWallet.investment,
        walletGoalsReserve: nextWallet.goalsReserve,
      }).catch(() => {});
    }
    pendingFinActionRef.current = {
      type: "wallet_deposit",
      label: `Deposited to ${bucket}`,
      amount,
    };
    showToast(`Deposited ${formatINR(amount)} to Wallet`);
  };

  const handleWalletMoveFunds = (
    from: WalletBucket,
    to: WalletBucket,
    amount: number,
    note: string,
  ): string | null => {
    if (state.wallet[from] < amount) {
      return `Insufficient balance in ${from} (${formatINR(state.wallet[from])} available).`;
    }
    const mov: WalletMovementRecord = {
      id: `mov-${Date.now()}`,
      type: to === "investment" ? "invest" : "move",
      fromBucket: from,
      toBucket: to,
      amount,
      note,
      date: toISODate(),
    };
    const nextWallet = {
      ...state.wallet,
      [from]: state.wallet[from] - amount,
      [to]: state.wallet[to] + amount,
    };
    updateState((prev) => ({
      ...prev,
      wallet: nextWallet,
      movements: [mov, ...prev.movements].slice(0, 30),
    }));
    if (!isDemoMode && cloudUser) {
      void cloudAddWalletMovement(cloudUser.uid, mov).catch(() => {});
      void cloudUpdateProfileAction(cloudUser.uid, {
        walletAvailable: nextWallet.available,
        walletSavings: nextWallet.savings,
        walletInvestment: nextWallet.investment,
        walletGoalsReserve: nextWallet.goalsReserve,
      }).catch(() => {});
    }
    pendingFinActionRef.current = {
      type: "wallet_move",
      label: `${from} → ${to}`,
      amount,
    };
    showToast(`Moved ${formatINR(amount)} (${from} → ${to})`);
    return null;
  };

  const handleAllocateInvestment = (amount: number): string | null => {
    const err = handleWalletMoveFunds("available", "investment", amount, "Allocated to Investment");
    if (!err) {
      pendingFinActionRef.current = {
        type: "sip_allocate",
        label: "Allocated to SIP Investment",
        amount,
      };
    }
    return err;
  };

  const handleToggleDemo = () => {
    if (isDemoMode) {
      setIsDemoMode(false);
      setDemoState(null);
      pendingFinActionRef.current = { type: "toggle_demo", label: "Switched back to your live ledger" };
      showToast("Returned to your real ledger");
    } else {
      setDemoState(buildDemoDashboardState(realState));
      setIsDemoMode(true);
      pendingFinActionRef.current = { type: "toggle_demo", label: "Previewing 6-week sample ledger" };
      showToast("Sample data active — real expenses untouched");
    }
  };

  const handleToggleHideBalance = () => {
    const next = !state.profile.hideBalance;
    setEyeBlinkTick((n) => n + 1);
    updateState((prev) => ({
      ...prev,
      profile: { ...prev.profile, hideBalance: next },
    }));
    if (!isDemoMode && cloudUser) {
      void cloudUpdateProfileAction(cloudUser.uid, { hideBalance: next }).catch(() => {});
    }
  };

  const handleMarkAllNotifsRead = () => {
    updateState((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) => ({ ...n, read: true })),
    }));
  };

  const handleExecuteChatAction = (action: {
    type: string;
    label: string;
    amount?: number;
    title?: string;
  }) => {
    if (action.type === "move_to_savings") {
      const amt = action.amount && action.amount > 0 ? action.amount : 2000;
      const err = handleWalletMoveFunds("available", "savings", amt, "Fin transfer");
      if (err) showToast(err);
      setAskOpen(false);
    } else if (action.type === "create_goal") {
      handleCreateGoal({
        title: action.title || "New savings goal",
        subtitle: "Created via Fin",
        target: action.amount && action.amount >= 500 ? action.amount : 25000,
        targetDate: "",
      });
      setActiveTab("finances");
      setAskOpen(false);
    } else if (action.type === "add_expense") {
      setAddExpenseOpen(true);
      setAskOpen(false);
    }
  };

  const handleSignInGoogle = async () => {
    setAuthLoading(true);
    setAuthError("");
    try {
      await signInWithGoogle();
      showToast("Signed in with Google — cloud sync active");
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : "Google sign-in failed.");
    } finally {
      setAuthLoading(false);
    }
  };

  const handleSignOut = async () => {
    setAuthLoading(true);
    try {
      await signOutAccount();
      showToast("Signed out — local mode active");
    } finally {
      setAuthLoading(false);
    }
  };

  // App Lock Gate when enabled
  if (appLocked && realState.wallet.pinHash) {
    return (
      <main className="min-h-[82vh] flex items-center justify-center px-4 pt-24 pb-16" id="main-content">
        <div className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-7 space-y-5 text-center shadow-sm">
          <div className="h-12 w-12 rounded-2xl bg-slate-950 text-white flex items-center justify-center mx-auto">
            <Lock size={20} />
          </div>
          <div>
            <h1 className="text-xl font-semibold text-slate-950">Dashboard locked</h1>
            <p className="text-xs text-slate-500 mt-1">
              Enter your 4-digit Wallet PIN to unlock Fintellec.
            </p>
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (verifyWalletPin(appLockPin, realState.wallet.pinHash)) {
                setAppLocked(false);
                unlockPinFor5Min();
                setAppLockPin("");
                setAppLockErr("");
              } else {
                setAppLockErr("Incorrect PIN. Try again.");
              }
            }}
            className="space-y-3"
          >
            <input
              type="password"
              inputMode="numeric"
              maxLength={4}
              autoFocus
              value={appLockPin}
              onChange={(e) => {
                setAppLockPin(e.target.value.replace(/\D/g, "").slice(0, 4));
                setAppLockErr("");
              }}
              placeholder="••••"
              aria-label="Enter 4-digit PIN to unlock dashboard"
              className="w-full rounded-xl border border-slate-200 px-4 py-3 text-center font-mono text-2xl tracking-[0.5em]"
            />
            {appLockErr && (
              <p className="text-xs text-red-600" role="alert">
                {appLockErr}
              </p>
            )}
            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-slate-950 text-white text-sm font-semibold hover:bg-slate-800"
            >
              Unlock dashboard
            </button>
          </form>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen pt-24 pb-32 px-4 sm:px-6 lg:px-10 max-w-[1260px] mx-auto" id="main-content">
      {/* Clean Workspace Utility Bar */}
      <header className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-6 mb-6 border-b border-slate-200/90">
        <div className="flex items-center gap-3.5 sm:gap-4">
          <button
            type="button"
            data-testid="dashboard-profile-trigger"
            onClick={() => {
              setActiveTab("profile");
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
            aria-label="Open profile settings"
            aria-pressed={activeTab === "profile"}
            title="Profile & settings"
            className={`group relative shrink-0 rounded-2xl p-0.5 transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 ${
              activeTab === "profile"
                ? "ring-2 ring-teal-600 shadow-md"
                : "hover:scale-[1.03] active:scale-[0.98] shadow-xs hover:shadow-md"
            }`}
          >
            <StylizedAvatar
              style={state.profile.avatarStyle}
              name={state.profile.displayName}
              className="h-12 w-12 rounded-[14px] shrink-0"
            />
            <span
              className={`absolute -bottom-1 -right-1 inline-flex h-5 w-5 items-center justify-center rounded-full border-2 border-[#f7f9f8] shadow-xs transition-colors ${
                activeTab === "profile"
                  ? "bg-teal-600 text-white"
                  : "bg-slate-900 text-white group-hover:bg-teal-600"
              }`}
              aria-hidden="true"
            >
              <User size={10} strokeWidth={2.4} />
            </span>
          </button>

          <div className="space-y-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
              <span>{state.profile.profession}</span>
              <span aria-hidden="true">·</span>
              <span>{state.profile.campus}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono text-slate-800 font-medium">
                {state.profile.currentStreak}d streak
              </span>
              <span aria-hidden="true">·</span>
              <button
                type="button"
                onClick={() => setIqOpen(true)}
                className="font-mono font-semibold text-teal-700 hover:text-teal-900 underline-offset-2 hover:underline tabular-nums"
              >
                IQ <AnimatedInt value={iq.score} />/100
              </button>
            </div>
            <h1 className="text-2xl sm:text-3xl font-semibold text-slate-950 tracking-[-0.015em] leading-snug">
              {state.profile.displayName.split(" ")[0]}’s money,{" "}
              <em className="editorial-serif font-normal text-3xl sm:text-4xl">in one view.</em>
            </h1>
          </div>
        </div>

        <div
          data-testid="workspace-command-rail"
          className="flex flex-wrap items-center gap-2.5"
        >
          {/* Tier 1: Unified Recessed Utility Instrument Pod (Search · Privacy Shutter · Alerts) */}
          <div
            role="toolbar"
            aria-label="Workspace utilities"
            className="inline-flex items-center h-10 p-1 rounded-2xl bg-[#f1f4f2] border border-slate-200/90 shadow-[inset_0_1px_2px_rgba(15,23,42,0.04)]"
          >
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              aria-label="Quick search (Command K)"
              className="group inline-flex items-center gap-2 h-8 px-2.5 rounded-xl text-xs font-medium text-slate-600 hover:bg-white hover:text-slate-950 hover:shadow-[0_1px_3px_rgba(15,23,42,0.08)] active:scale-[0.98] transition-all duration-150 whitespace-nowrap shrink-0"
            >
              <Search
                size={13}
                className="text-slate-500 group-hover:text-teal-700 transition-colors"
              />
              <span className="hidden sm:inline">Search</span>
              <kbd className="font-mono text-[10px] leading-none text-slate-500 bg-white border border-slate-200/90 rounded-md px-1.5 py-1 shadow-[0_1px_0_#cbd5e1] group-hover:translate-y-[0.5px] group-hover:shadow-none transition-all">
                ⌘K
              </kbd>
            </button>

            <span aria-hidden="true" className="h-4 w-px bg-slate-300/60 mx-0.5 shrink-0" />

            <button
              type="button"
              onClick={handleToggleHideBalance}
              aria-pressed={state.profile.hideBalance}
              aria-label={state.profile.hideBalance ? "Show balances" : "Hide balances"}
              title={state.profile.hideBalance ? "Show balances" : "Hide balances"}
              data-testid="privacy-eye-toggle"
              className={`group inline-flex items-center justify-center w-9 h-8 rounded-xl active:scale-[0.94] transition-all duration-200 shrink-0 ${
                state.profile.hideBalance
                  ? "bg-slate-950 text-teal-300 shadow-[0_2px_6px_rgba(15,23,42,0.22)]"
                  : "text-slate-600 hover:bg-white hover:text-slate-950 hover:shadow-[0_1px_3px_rgba(15,23,42,0.08)]"
              }`}
            >
              <BlinkingEyeIcon closed={state.profile.hideBalance} blinkTick={eyeBlinkTick} />
            </button>

            <span aria-hidden="true" className="h-4 w-px bg-slate-300/60 mx-0.5 shrink-0" />

            {/* Notifications Bell + Popover */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen((v) => !v)}
                aria-expanded={notifOpen}
                aria-label={`Notifications (${unreadNotifs} unread)`}
                className={`group relative h-8 px-2.5 rounded-xl inline-flex items-center gap-1.5 text-xs font-medium active:scale-[0.98] transition-all duration-150 whitespace-nowrap shrink-0 ${
                  notifOpen
                    ? "bg-white text-slate-950 shadow-[0_1px_3px_rgba(15,23,42,0.1)] ring-1 ring-slate-900/10"
                    : "text-slate-600 hover:bg-white hover:text-slate-950 hover:shadow-[0_1px_3px_rgba(15,23,42,0.08)]"
                }`}
              >
                <Bell
                  size={13}
                  className="text-slate-600 group-hover:text-slate-950 group-hover:-rotate-12 transition-transform duration-200"
                />
                {unreadNotifs > 0 && (
                  <span className="min-w-[18px] h-[18px] px-1 rounded-md bg-teal-700 text-white font-mono text-[10px] font-semibold inline-flex items-center justify-center tabular-nums">
                    {unreadNotifs}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div
                  role="dialog"
                  aria-label="Notifications list"
                  className="fixed sm:absolute left-4 right-4 sm:left-auto sm:right-0 mt-2.5 sm:w-80 rounded-2xl border border-slate-200 bg-white shadow-xl z-40 overflow-hidden"
                >
                  <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-950">
                      Notifications ({unreadNotifs} unread)
                    </span>
                    {unreadNotifs > 0 && (
                      <button
                        type="button"
                        onClick={handleMarkAllNotifsRead}
                        className="text-xs font-medium text-teal-700 hover:text-teal-900"
                      >
                        Mark all read
                      </button>
                    )}
                  </div>
                  <ul className="divide-y divide-slate-100 max-h-72 overflow-y-auto">
                    {state.notifications.map((n) => (
                      <li
                        key={n.id}
                        className={`px-4 py-3 text-xs space-y-1 ${n.read ? "opacity-65" : "bg-teal-50/30"}`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <strong className="text-slate-900 font-semibold">{n.title}</strong>
                          <span className="text-[10px] text-slate-400 font-mono">{n.timestamp}</span>
                        </div>
                        <p className="text-slate-600 leading-relaxed">{n.body}</p>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </div>

          {/* Tier 2: FIN Assistant Trigger — FinLogo rests cleanly, morphs into 3D particle sphere when talking/active */}
          <button
            type="button"
            data-testid="ask-fin-header-btn"
            aria-label="Open FIN"
            onClick={(e) => openFinBubbleFrom(e.currentTarget)}
            className="group inline-flex items-center gap-2 h-10 pl-1.5 pr-3.5 rounded-2xl border border-teal-700/20 bg-gradient-to-b from-white to-[#edf6f3] text-xs font-semibold text-slate-900 shadow-[0_1px_2px_rgba(13,148,136,0.08)] hover:border-teal-700/45 hover:-translate-y-0.5 hover:shadow-[0_10px_22px_-10px_rgba(13,148,136,0.34)] active:translate-y-0 active:scale-[0.98] transition-all duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] whitespace-nowrap shrink-0"
          >
            {chatLoading || finSpeaking ? (
              <FinOrb
                size={26}
                variant="obsidian"
                speaking
                label="FIN talking animation"
              />
            ) : (
              <FinLogo size={26} label="FIN logo" />
            )}
            <span className="tracking-wide">FIN</span>
          </button>

          {/* Tier 3: Signature Obsidian Hardware Primary Action */}
          <button
            type="button"
            onClick={() => setAddExpenseOpen(true)}
            className="group inline-flex items-center gap-2 h-10 pl-2.5 pr-4 rounded-2xl bg-gradient-to-b from-[#1d2523] to-[#0b0e0d] text-white border border-white/10 text-xs font-semibold shadow-[inset_0_1px_0_rgba(255,255,255,0.16),0_8px_18px_-8px_rgba(11,14,13,0.52)] hover:-translate-y-0.5 hover:shadow-[inset_0_1px_0_rgba(255,255,255,0.22),0_14px_26px_-10px_rgba(11,14,13,0.62)] active:translate-y-0 active:scale-[0.98] transition-all duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] whitespace-nowrap shrink-0"
          >
            <span className="h-5 w-5 rounded-md bg-teal-400/18 text-teal-300 flex items-center justify-center group-hover:bg-teal-400 group-hover:text-slate-950 transition-colors duration-200">
              <Plus
                size={13}
                strokeWidth={2.5}
                className="transition-transform duration-200 group-hover:rotate-90"
              />
            </span>
            <span>Add Expense</span>
          </button>
        </div>
      </header>

      {/* Toast with Undo */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="mb-6 flex items-center justify-between gap-4 rounded-xl border border-slate-200 bg-slate-950 text-white px-4 py-2.5 text-xs"
        >
          <div className="flex items-center gap-2">
            <Check size={14} className="text-teal-400 shrink-0" />
            <span>{toast.message}</span>
          </div>
          {toast.undo && (
            <button
              type="button"
              onClick={() => {
                if (!toast.undo) return;
                if (isDemoMode) setDemoState(toast.undo);
                else setRealState(toast.undo);
                setToast(null);
              }}
              className="font-semibold text-teal-300 hover:text-white underline"
            >
              Undo
            </button>
          )}
        </div>
      )}

      {/* Ambient Gemini-like FIN Companion Strip + Hover Peek Provider across every page */}
      <FinAmbientProvider
        state={state}
        overview={overview}
        categories={categories}
        iq={iq}
        onAskFin={handleAskFinFromAmbient}
      >
        <FinAmbientStrip
          nudge={ambientNudge}
          speaking={ambientPulse || chatLoading || finSpeaking}
          onAskFin={handleAskFinFromAmbient}
          onOpenChat={(el) => openFinBubbleFrom(el, "chat")}
          onOpenVoice={(el) => openFinBubbleFrom(el, "voice")}
        />

        {/* Active View Content */}
        <div key={activeTab === "reports" ? "analytics" : activeTab} className="dash-tab-enter">
          {activeTab === "dashboard" && (
            <DashboardOverviewTab
              state={state}
              overview={overview}
              categories={categories}
              cashflow12={cashflow12}
              iq={iq}
              earnedBadgesCount={earnedCount}
              totalBadgesCount={achievements.length}
              isDemoMode={isDemoMode}
              coachState={coachState}
              onToggleDemo={handleToggleDemo}
              onOpenIQ={() => setIqOpen(true)}
              onOpenAddExpense={() => setAddExpenseOpen(true)}
              onDeleteExpense={handleDeleteExpense}
              onUpdateAllowance={handleUpdateAllowance}
              onGenerateCoach={handleGenerateDashboardCoach}
              onNavigateTab={setActiveTab}
            />
          )}

          {(activeTab === "analytics" || activeTab === "reports") && (
            <AnalyticsView
              state={state}
              initialMode={activeTab === "reports" ? "report" : "analytics"}
              aiInsight={analyticsAi}
              aiLoading={analyticsAiLoading}
              aiError={analyticsAiError}
              onGenerateAI={handleGenerateAnalyticsAi}
              aiReport={reportAi}
              reportLoading={reportAiLoading}
              reportError={reportAiError}
              onGenerateReport={handleGenerateReportAi}
            />
          )}

          {activeTab === "wallet" && (
            <WalletView
              state={state}
              categories={categories}
              pinUnlocked={pinUnlocked}
              onOpenPinSetup={() =>
                setPinModal({ open: true, mode: state.wallet.pinHash ? "change" : "setup" })
              }
              onRequireUnlock={(afterUnlock) =>
                setPinModal({ open: true, mode: "unlock", afterUnlock })
              }
              onOpenAddBudget={() => setAddBudgetOpen(true)}
              onAddFunds={handleWalletAddFunds}
              onMoveFunds={handleWalletMoveFunds}
            />
          )}

          {activeTab === "finances" && (
            <FinancesView
              state={state}
              overview={overview}
              aiTips={goalsAiTips}
              aiLoading={goalsAiLoading}
              aiError={goalsAiError}
              pinUnlocked={pinUnlocked}
              onContributeGoal={handleContributeGoal}
              onCreateGoal={handleCreateGoal}
              onDeleteGoal={handleDeleteGoal}
              onCommitChoice={handleCommitChoice}
              onGenerateAI={handleGenerateGoalsAi}
              onRequireUnlock={(afterUnlock) =>
                setPinModal({ open: true, mode: "unlock", afterUnlock })
              }
              onOpenPinSetup={() =>
                setPinModal({ open: true, mode: state.wallet.pinHash ? "change" : "setup" })
              }
              onAllocateInvestment={handleAllocateInvestment}
            />
          )}

        {activeTab === "profile" && (
          <ProfileView
            state={state}
            iq={iq}
            achievements={achievements}
            completionPct={completionPct}
            completionItems={completionItems}
            cloudUser={cloudUser}
            authLoading={authLoading}
            authError={authError}
            onSignInGoogle={handleSignInGoogle}
            onSignOut={handleSignOut}
            onUpdateProfile={(patch) => {
              updateState((prev) => ({
                ...prev,
                profile: { ...prev.profile, ...patch },
              }));
              if (!isDemoMode && cloudUser) {
                void cloudUpdateProfileAction(cloudUser.uid, patch).catch(() => {});
              }
            }}
            onOpenPinSetup={() =>
              setPinModal({ open: true, mode: state.wallet.pinHash ? "change" : "setup" })
            }
            onRemovePin={() => {
              updateState((prev) => ({
                ...prev,
                wallet: { ...prev.wallet, pinHash: "", appLockEnabled: false },
              }));
              setPinUnlocked(false);
              if (!isDemoMode && cloudUser) {
                void cloudUpdateProfileAction(cloudUser.uid, {
                  walletPinHash: "",
                  appLockEnabled: false,
                }).catch(() => {});
              }
              showToast("Wallet PIN removed");
            }}
            onToggleAppLock={(enabled) => {
              updateState((prev) => ({
                ...prev,
                wallet: { ...prev.wallet, appLockEnabled: enabled },
              }));
              if (!isDemoMode && cloudUser) {
                void cloudUpdateProfileAction(cloudUser.uid, { appLockEnabled: enabled }).catch(() => {});
              }
              showToast(enabled ? "App Lock enabled" : "App Lock disabled");
            }}
            onReplayOnboarding={() => navigate("/onboarding?replay=1")}
          />
        )}
        </div>
      </FinAmbientProvider>

      {/* Unified Floating Bottom Dashboard Dock: Dashboard · Finances · AI · Wallet · Analytics */}
      <nav
        aria-label="Dashboard sections"
        className="fixed bottom-4 left-1/2 -translate-x-1/2 z-40 max-w-[calc(100vw-20px)]"
      >
        <div className="flex items-center gap-1 p-1.5 rounded-2xl bg-[#0b0e0d]/95 backdrop-blur-md border border-white/12 shadow-[0_18px_40px_rgba(11,14,13,0.32)]">
          {DOCK_LEFT_ITEMS.map(({ id, label, Icon }) => {
            const isActive = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => {
                  triggerDockAnim(id);
                  setActiveTab(id);
                  window.scrollTo({ top: 0, behavior: "smooth" });
                }}
                aria-current={isActive ? "page" : undefined}
                aria-label={label}
                className={`dash-dock-btn inline-flex items-center justify-center gap-1.5 min-h-[42px] px-3 sm:px-3.5 py-2 rounded-xl text-xs font-medium whitespace-nowrap shrink-0 ${
                  isActive
                    ? "bg-white text-[#0b0e0d] font-semibold shadow-xs"
                    : "text-slate-300 hover:text-white hover:bg-white/10"
                }`}
              >
                <span className={`inline-flex shrink-0 ${getDockAnimClass(id)}`}>
                  <Icon size={15} aria-hidden="true" />
                </span>
                <span className={isActive ? "inline" : "hidden sm:inline"}>{label}</span>
              </button>
            );
          })}

          {/* Center AI Action Button seated seamlessly inside the unified dock */}
          <div className="relative shrink-0">
            {dockTicks.ai > 0 && (
              <span
                aria-hidden="true"
                className={`pointer-events-none absolute inset-0 rounded-xl border-2 border-teal-400/70 ${
                  dockTicks.ai % 2 === 1 ? "dock-ai-burst-a" : "dock-ai-burst-b"
                }`}
              />
            )}
            <button
              type="button"
              data-testid="dock-fin-btn"
              onClick={(e) => {
                triggerDockAnim("ai");
                openFinBubbleFrom(e.currentTarget);
              }}
              aria-label="Open FIN"
              title="FIN"
              className="dock-ai-btn relative inline-flex items-center justify-center gap-1.5 min-h-[42px] pl-2 pr-3 py-1.5 rounded-xl bg-[radial-gradient(circle_at_30%_25%,#134e4a_0%,#0b1917_60%,#050908_100%)] text-white border border-teal-300/35 shadow-[0_8px_22px_-6px_rgba(20,184,166,0.48),inset_0_1px_0_rgba(255,255,255,0.22)] hover:border-teal-300/60"
            >
              <span className={`inline-flex shrink-0 ${getDockAnimClass("ai")}`}>
                {chatLoading || finSpeaking ? (
                  <FinOrb
                    size={26}
                    variant="bare"
                    speaking
                    label="FIN talking animation"
                  />
                ) : (
                  <FinLogo size={24} label="FIN logo" />
                )}
              </span>
              <span className="text-xs font-bold tracking-wider">FIN</span>
            </button>
          </div>

          {DOCK_RIGHT_ITEMS.map(({ id, label, Icon }) => {
            const isActive =
              activeTab === id || (id === "analytics" && activeTab === "reports");
            return (
              <button
                key={id}
                type="button"
                onClick={() => {
                  triggerDockAnim(id);
                  setActiveTab(id);
                  window.scrollTo({ top: 0, behavior: "smooth" });
                }}
                aria-current={isActive ? "page" : undefined}
                aria-label={label}
                className={`dash-dock-btn inline-flex items-center justify-center gap-1.5 min-h-[42px] px-3 sm:px-3.5 py-2 rounded-xl text-xs font-medium whitespace-nowrap shrink-0 ${
                  isActive
                    ? "bg-white text-[#0b0e0d] font-semibold shadow-xs"
                    : "text-slate-300 hover:text-white hover:bg-white/10"
                }`}
              >
                <span className={`inline-flex shrink-0 ${getDockAnimClass(id)}`}>
                  <Icon size={15} aria-hidden="true" />
                </span>
                <span className={isActive ? "inline" : "hidden sm:inline"}>{label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Modals & Drawers */}
      <AddExpenseModal
        open={addExpenseOpen}
        budgets={state.budgets}
        onClose={() => setAddExpenseOpen(false)}
        onAddExpense={handleAddExpense}
        onAddExtraIncome={handleAddExtraIncome}
      />

      <AddBudgetModal
        open={addBudgetOpen}
        onClose={() => setAddBudgetOpen(false)}
        onAddBudget={handleAddBudget}
      />

      <FinancialIQModal
        open={iqOpen}
        iq={iq}
        aiTips={iqAiTips}
        aiLoading={iqAiLoading}
        aiError={iqAiError}
        onGenerateAI={handleGenerateIqAi}
        onClose={() => setIqOpen(false)}
      />

      <QuickSearchModal
        open={searchOpen}
        state={state}
        hideBalance={state.profile.hideBalance}
        onClose={() => setSearchOpen(false)}
        onJump={(tab) => setActiveTab(tab)}
      />

      <WalletPinModal
        open={pinModal.open}
        mode={pinModal.mode}
        onClose={() => setPinModal((p) => ({ ...p, open: false }))}
        onConfirm={(pin) => {
          if (pinModal.mode === "unlock") {
            if (!verifyWalletPin(pin, state.wallet.pinHash)) {
              return "Incorrect 4-digit PIN.";
            }
            unlockPinFor5Min();
            pinModal.afterUnlock?.();
            showToast("Wallet unlocked for 5 minutes");
            return null;
          }
          const hashed = hashWalletPin(pin);
          updateState((prev) => ({
            ...prev,
            wallet: { ...prev.wallet, pinHash: hashed },
          }));
          unlockPinFor5Min();
          if (!isDemoMode && cloudUser) {
            void cloudUpdateProfileAction(cloudUser.uid, { walletPinHash: hashed }).catch(() => {});
          }
          showToast("4-digit Wallet PIN saved — Fortress badge unlocked");
          return null;
        }}
      />

      <AskFintellecDrawer
        open={askOpen}
        origin={finBubbleOrigin}
        messages={chatTurns}
        loading={chatLoading}
        error={chatError}
        speaking={finSpeaking}
        iqScore={iq.score}
        idleCash={state.wallet.available}
        hideBalance={state.profile.hideBalance}
        tightestCategoryName={[...categories].sort((a, b) => b.usedPct - a.usedPct)[0]?.budget.name}
        initialView={askInitialView}
        onReset={() => {
          setChatTurns([]);
          setChatError("");
        }}
        onClose={() => setAskOpen(false)}
        onSend={handleSendChat}
        onExecuteAction={handleExecuteChatAction}
      />
    </main>
  );
}

export function DashboardWorkspace() {
  return (
    <DashboardErrorBoundary>
      <DashboardWorkspaceInner />
    </DashboardErrorBoundary>
  );
}
