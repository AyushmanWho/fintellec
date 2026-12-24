import {
  formatINR,
  getDaysUntilReset,
  type ChoicePace,
  evaluateChoiceImpact,
} from "./studentFinance";

export type PaymentMode = "UPI" | "Card" | "Cash" | "Net Banking" | "Wallet";
export const PAYMENT_MODES: readonly PaymentMode[] = [
  "UPI",
  "Card",
  "Cash",
  "Net Banking",
  "Wallet",
] as const;

export type Profession = "Student" | "Sole Proprietor" | "Business" | "Other";
export const PROFESSIONS: readonly Profession[] = [
  "Student",
  "Sole Proprietor",
  "Business",
  "Other",
] as const;

export type AvatarStyle =
  | "adventurer"
  | "avataaars"
  | "bottts"
  | "fun-emoji"
  | "lorelei"
  | "micah"
  | "miniavs"
  | "notionists"
  | "open-peeps"
  | "pixel-art";

export const AVATAR_STYLES: readonly AvatarStyle[] = [
  "adventurer",
  "avataaars",
  "bottts",
  "fun-emoji",
  "lorelei",
  "micah",
  "miniavs",
  "notionists",
  "open-peeps",
  "pixel-art",
] as const;

export const BUDGET_ICONS: readonly string[] = [
  "utensils",
  "plane",
  "book",
  "shirt",
  "film",
  "home",
  "health",
  "gift",
  "bulb",
  "cart",
  "briefcase",
  "package",
  "megaphone",
  "receipt",
  "building",
  "layers",
  "banknote",
  "car",
  "smartphone",
] as const;

export type AnalyticsWindow = "daily" | "weekly" | "monthly" | "yearly";
export type WalletBucket = "available" | "savings" | "investment" | "goalsReserve";
export type DashboardTab =
  | "dashboard"
  | "finances"
  | "wallet"
  | "analytics"
  | "reports"
  | "profile";

export type CategoryBudget = {
  id: string;
  name: string;
  icon: string;
  limit: number;
};

export type ExpenseRecord = {
  id: string;
  title: string;
  categoryId: string;
  amount: number;
  paymentMode: PaymentMode;
  date: string; // YYYY-MM-DD
  notes: string;
};

export type GoalRecord = {
  id: string;
  title: string;
  subtitle: string;
  saved: number;
  target: number;
  targetDate: string; // YYYY-MM-DD or ""
  custom: boolean;
};

export type WalletState = {
  available: number;
  savings: number;
  investment: number;
  goalsReserve: number;
  pinHash: string;
  appLockEnabled: boolean;
};

export type WalletMovementRecord = {
  id: string;
  type: "add" | "move" | "goal" | "invest";
  fromBucket: WalletBucket | "external";
  toBucket: WalletBucket;
  amount: number;
  note: string;
  date: string; // YYYY-MM-DD
};

export type NotificationRecord = {
  id: string;
  title: string;
  body: string;
  read: boolean;
  timestamp: string;
};

export type UserProfileState = {
  displayName: string;
  email: string;
  campus: string;
  profession: Profession;
  avatarStyle: AvatarStyle;
  monthlyPool: number;
  extraIncome: number;
  resetDay: number;
  hideBalance: boolean;
  currentStreak: number;
  bestStreak: number;
  activeDays: number;
  lastActiveDate: string;
  onboardingComplete: boolean;
};

export type DashboardState = {
  profile: UserProfileState;
  budgets: CategoryBudget[];
  expenses: ExpenseRecord[];
  goals: GoalRecord[];
  wallet: WalletState;
  movements: WalletMovementRecord[];
  notifications: NotificationRecord[];
};

export const DASHBOARD_STORAGE_KEY = "fintellec:dashboard-v2";

export const DEFAULT_BUDGETS: CategoryBudget[] = [
  { id: "food", name: "Food", icon: "utensils", limit: 3500 },
  { id: "travelling", name: "Travelling", icon: "plane", limit: 2800 },
  { id: "studying", name: "Studying", icon: "book", limit: 3000 },
  { id: "clothing", name: "Clothing", icon: "shirt", limit: 2700 },
  { id: "other", name: "Other", icon: "layers", limit: 1500 },
];

export function toISODate(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function addDays(base: Date, deltaDays: number): Date {
  const next = new Date(base.getFullYear(), base.getMonth(), base.getDate());
  next.setDate(next.getDate() + deltaDays);
  return next;
}

export function getMonthPrefix(date: Date = new Date()): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
}

export function formatMoneyDisplay(amount: number, hideBalance: boolean): string {
  if (hideBalance) return "₹••••";
  return formatINR(amount);
}

/** Deterministic lightweight 4-digit PIN hash for local & Firestore storage (never stores plaintext PIN). */
export function hashWalletPin(pin: string): string {
  const clean = pin.trim();
  if (!/^\d{4}$/.test(clean)) return "";
  let h1 = 0xdeadbeef ^ clean.length;
  let h2 = 0x41c6ce57 ^ clean.length;
  const salted = `fintellec-pin-v1:${clean}`;
  for (let i = 0; i < salted.length; i += 1) {
    const ch = salted.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return `pin_${(h2 >>> 0).toString(16).padStart(8, "0")}${(h1 >>> 0).toString(16).padStart(8, "0")}`;
}

export function verifyWalletPin(pin: string, pinHash: string): boolean {
  if (!pinHash) return false;
  return hashWalletPin(pin) === pinHash;
}

export function createInitialDashboardState(now: Date = new Date()): DashboardState {
  const today = toISODate(now);
  return {
    profile: {
      displayName: "Ayushman Gupta",
      email: "ayushman@fintellec.app",
      campus: "Delhi · Semester 6",
      profession: "Student",
      avatarStyle: "notionists",
      monthlyPool: 18000,
      extraIncome: 3500,
      resetDay: 1,
      hideBalance: false,
      currentStreak: 3,
      bestStreak: 5,
      activeDays: 9,
      lastActiveDate: today,
      onboardingComplete: true,
    },
    budgets: DEFAULT_BUDGETS.map((b) => ({ ...b })),
    expenses: [
      {
        id: "exp-init-1",
        title: "Hostel mess & daily canteen",
        categoryId: "food",
        amount: 2150,
        paymentMode: "UPI",
        date: toISODate(addDays(now, -2)),
        notes: "Monthly mess top-up and chai",
      },
      {
        id: "exp-init-2",
        title: "Metro smart card & autos",
        categoryId: "travelling",
        amount: 1120,
        paymentMode: "UPI",
        date: toISODate(addDays(now, -4)),
        notes: "Campus commute recharge",
      },
      {
        id: "exp-init-3",
        title: "UI Systems & Figma cohort",
        categoryId: "studying",
        amount: 1850,
        paymentMode: "Card",
        date: toISODate(addDays(now, -5)),
        notes: "Weekend design workshop",
      },
      {
        id: "exp-init-4",
        title: "Cotton overshirt & sneakers clean",
        categoryId: "clothing",
        amount: 1290,
        paymentMode: "Card",
        date: toISODate(addDays(now, -7)),
        notes: "Fest presentation outfit",
      },
      {
        id: "exp-init-5",
        title: "Cloud storage & printouts",
        categoryId: "other",
        amount: 490,
        paymentMode: "Wallet",
        date: toISODate(addDays(now, -1)),
        notes: "Semester lab prints",
      },
    ],
    goals: [
      {
        id: "goal-trip",
        title: "Semester trip with friends",
        subtitle: "Target before exams wrap",
        saved: 11500,
        target: 18000,
        targetDate: toISODate(addDays(now, 65)),
        custom: false,
      },
      {
        id: "goal-macbook",
        title: "MacBook & desk setup",
        subtitle: "Creative tools & hardware",
        saved: 32000,
        target: 65000,
        targetDate: toISODate(addDays(now, 180)),
        custom: false,
      },
      {
        id: "goal-cushion",
        title: "Untouchable safety cushion",
        subtitle: "Breathing room for sudden bills",
        saved: 8500,
        target: 12000,
        targetDate: toISODate(addDays(now, 45)),
        custom: false,
      },
    ],
    wallet: {
      available: 6400,
      savings: 9200,
      investment: 14500,
      goalsReserve: 5200,
      pinHash: "",
      appLockEnabled: false,
    },
    movements: [
      {
        id: "mov-init-1",
        type: "add",
        fromBucket: "external",
        toBucket: "available",
        amount: 18000,
        note: "Monthly allowance deposit",
        date: toISODate(addDays(now, -6)),
      },
      {
        id: "mov-init-2",
        type: "move",
        fromBucket: "available",
        toBucket: "savings",
        amount: 4500,
        note: "Auto-ringfenced savings",
        date: toISODate(addDays(now, -5)),
      },
      {
        id: "mov-init-3",
        type: "invest",
        fromBucket: "available",
        toBucket: "investment",
        amount: 2500,
        note: "Nifty 50 Index monthly SIP",
        date: toISODate(addDays(now, -3)),
      },
      {
        id: "mov-init-4",
        type: "goal",
        fromBucket: "available",
        toBucket: "goalsReserve",
        amount: 1500,
        note: "Semester trip vault drop-in",
        date: toISODate(addDays(now, -1)),
      },
    ],
    notifications: [
      {
        id: "notif-1",
        title: "Budget headroom looking sharp",
        body: "You've used 51% of your monthly category budgets with comfortable breathing room.",
        read: false,
        timestamp: "12m ago",
      },
      {
        id: "notif-2",
        title: "3-Day tracking streak active",
        body: "Keep logging your spends daily to unlock the 7-Day Streak badge and lift your Financial IQ.",
        read: false,
        timestamp: "2h ago",
      },
    ],
  };
}

/** 6 weeks of rich realistic sample transactions for non-destructive Demo Mode preview */
export function buildDemoDashboardState(base: DashboardState, now: Date = new Date()): DashboardState {
  const demoExpenses: ExpenseRecord[] = [
    { id: "demo-e1", title: "Blue Tokai coffee & croissant", categoryId: "food", amount: 420, paymentMode: "UPI", date: toISODate(addDays(now, 0)), notes: "Morning study fuel" },
    { id: "demo-e2", title: "Hostel mess + fruit bowl", categoryId: "food", amount: 1890, paymentMode: "UPI", date: toISODate(addDays(now, -2)), notes: "Bi-weekly canteen bill" },
    { id: "demo-e3", title: "Delhi Metro + Uber split", categoryId: "travelling", amount: 860, paymentMode: "UPI", date: toISODate(addDays(now, -1)), notes: "Hackathon commute" },
    { id: "demo-e4", title: "React & Three.js ebook bundle", categoryId: "studying", amount: 1450, paymentMode: "Card", date: toISODate(addDays(now, -3)), notes: "Graphics shader reference" },
    { id: "demo-e5", title: "Late-night dosa & cold coffee", categoryId: "food", amount: 540, paymentMode: "UPI", date: toISODate(addDays(now, -4)), notes: "Pre-exam squad dinner" },
    { id: "demo-e6", title: "Uniqlo linen tee", categoryId: "clothing", amount: 1490, paymentMode: "Card", date: toISODate(addDays(now, -6)), notes: "Summer campus staple" },
    { id: "demo-e7", title: "Spotify + iCloud student plan", categoryId: "other", amount: 235, paymentMode: "Card", date: toISODate(addDays(now, -8)), notes: "Recurring subscriptions" },
    { id: "demo-e8", title: "Weekend Jaipur bus ticket", categoryId: "travelling", amount: 1240, paymentMode: "Net Banking", date: toISODate(addDays(now, -10)), notes: "Round-trip Volvo seat" },
    { id: "demo-e9", title: "Lab record binding & prints", categoryId: "studying", amount: 460, paymentMode: "Cash", date: toISODate(addDays(now, -12)), notes: "Semester submission" },
    { id: "demo-e10", title: "Zomato biryani & lassi", categoryId: "food", amount: 610, paymentMode: "UPI", date: toISODate(addDays(now, -14)), notes: "Friday night treat" },
    { id: "demo-e11", title: "Running socks & gym tee", categoryId: "clothing", amount: 890, paymentMode: "Wallet", date: toISODate(addDays(now, -18)), notes: "Morning track gear" },
    { id: "demo-e12", title: "Stationery & dotted notebook", categoryId: "studying", amount: 520, paymentMode: "Cash", date: toISODate(addDays(now, -22)), notes: "Project wireframing" },
    { id: "demo-e13", title: "Auto rickshaws & metro", categoryId: "travelling", amount: 740, paymentMode: "UPI", date: toISODate(addDays(now, -25)), notes: "Last month wrap-up" },
    { id: "demo-e14", title: "Cafe study brunch", categoryId: "food", amount: 980, paymentMode: "Card", date: toISODate(addDays(now, -30)), notes: "Design review meet" },
    { id: "demo-e15", title: "Domain renewal (.dev)", categoryId: "other", amount: 1120, paymentMode: "Card", date: toISODate(addDays(now, -35)), notes: "Portfolio website" },
    { id: "demo-e16", title: "Train ticket home", categoryId: "travelling", amount: 1650, paymentMode: "Net Banking", date: toISODate(addDays(now, -39)), notes: "Mid-sem break" },
    { id: "demo-e17", title: "Hostel groceries & oats", categoryId: "food", amount: 1340, paymentMode: "UPI", date: toISODate(addDays(now, -41)), notes: "Blinkit weekly restock" },
    { id: "demo-e18", title: "Mechanical keyboard keycaps", categoryId: "other", amount: 1250, paymentMode: "UPI", date: toISODate(addDays(now, -52)), notes: "Desk upgrade" },
    { id: "demo-e19", title: "Previous month mess bill", categoryId: "food", amount: 3100, paymentMode: "UPI", date: toISODate(addDays(now, -65)), notes: "Full month meals" },
    { id: "demo-e20", title: "Conference pass", categoryId: "studying", amount: 2400, paymentMode: "Card", date: toISODate(addDays(now, -92)), notes: "Student tech summit" },
  ];

  return {
    ...base,
    profile: {
      ...base.profile,
      monthlyPool: 22000,
      extraIncome: 6500,
      currentStreak: 7,
      bestStreak: 12,
      activeDays: 24,
    },
    expenses: demoExpenses,
    wallet: {
      ...base.wallet,
      available: 9850,
      savings: 16400,
      investment: 28000,
      goalsReserve: 11200,
    },
    goals: [
      { id: "demo-g1", title: "Goa post-exam trip", subtitle: "Flights + hostel split", saved: 14500, target: 18000, targetDate: toISODate(addDays(now, 40)), custom: false },
      { id: "demo-g2", title: "MacBook Air M4", subtitle: "Student education store", saved: 54000, target: 89000, targetDate: toISODate(addDays(now, 150)), custom: false },
      { id: "demo-g3", title: "Emergency cushion", subtitle: "3 months hostel buffer", saved: 15000, target: 15000, targetDate: toISODate(addDays(now, 10)), custom: false },
    ],
  };
}

export type OverviewMetrics = {
  totalIncome: number;
  monthlyExpense: number;
  totalBalance: number;
  expenseOfIncomePct: number;
  savings: number;
  savingsRatePct: number;
  totalBudgetLimit: number;
  budgetUsedPct: number;
  budgetHealthLabel: "Healthy" | "Watch" | "Over Budget";
  daysLeft: number;
  dailySafeSpend: number;
};

export function computeOverviewMetrics(state: DashboardState, now: Date = new Date()): OverviewMetrics {
  const monthPrefix = getMonthPrefix(now);
  const totalIncome = Math.max(1000, state.profile.monthlyPool + Math.max(0, state.profile.extraIncome));
  const monthlyExpense = state.expenses
    .filter((e) => e.date.startsWith(monthPrefix))
    .reduce((sum, e) => sum + e.amount, 0);

  const totalBalance = Math.max(0, totalIncome - monthlyExpense);
  const expenseOfIncomePct = Math.min(999, Math.round((monthlyExpense / totalIncome) * 100));
  const savings = Math.max(0, totalIncome - monthlyExpense);
  const savingsRatePct = Math.max(0, Math.min(100, Math.round((savings / totalIncome) * 100)));

  const totalBudgetLimit = state.budgets.reduce((sum, b) => sum + b.limit, 0);
  const budgetUsedPct =
    totalBudgetLimit > 0 ? Math.min(999, Math.round((monthlyExpense / totalBudgetLimit) * 100)) : 0;

  let budgetHealthLabel: OverviewMetrics["budgetHealthLabel"] = "Healthy";
  if (budgetUsedPct > 100) budgetHealthLabel = "Over Budget";
  else if (budgetUsedPct >= 80) budgetHealthLabel = "Watch";

  const daysLeft = getDaysUntilReset(state.profile.resetDay, now);
  const dailySafeSpend = Math.round(totalBalance / daysLeft);

  return {
    totalIncome,
    monthlyExpense,
    totalBalance,
    expenseOfIncomePct,
    savings,
    savingsRatePct,
    totalBudgetLimit,
    budgetUsedPct,
    budgetHealthLabel,
    daysLeft,
    dailySafeSpend,
  };
}

export type CategorySpendRow = {
  budget: CategoryBudget;
  spent: number;
  left: number;
  usedPct: number;
  status: "Healthy" | "Watch" | "Over";
  headroomMessage: string;
};

export function computeCategoryBreakdown(
  budgets: CategoryBudget[],
  expenses: ExpenseRecord[],
  monthPrefix: string,
): CategorySpendRow[] {
  const monthExpenses = expenses.filter((e) => e.date.startsWith(monthPrefix));
  return budgets.map((budget) => {
    const spent = monthExpenses
      .filter((e) => e.categoryId === budget.id)
      .reduce((sum, e) => sum + e.amount, 0);
    const left = Math.max(0, budget.limit - spent);
    const usedPct = budget.limit > 0 ? Math.round((spent / budget.limit) * 100) : 0;
    const headroomPct = Math.max(0, 100 - usedPct);

    let status: CategorySpendRow["status"] = "Healthy";
    let headroomMessage = `Comfortably within budget — ${headroomPct}% headroom.`;
    if (spent > budget.limit) {
      status = "Over";
      headroomMessage = `Exceeded by ${formatINR(spent - budget.limit)} this month.`;
    } else if (usedPct >= 80) {
      status = "Watch";
      headroomMessage = `Approaching cap — ${headroomPct}% headroom left.`;
    }

    return {
      budget,
      spent,
      left,
      usedPct,
      status,
      headroomMessage,
    };
  });
}

export type FinancialIQResult = {
  score: number;
  riskLevel: "Low" | "Moderate" | "Elevated";
  pillars: {
    spendingDiscipline: number;
    savingsConsistency: number;
    budgetHealth: number;
    spendingStability: number;
    goalMomentum: number;
  };
  suggestions: string[];
};

export function computeFinancialIQ(state: DashboardState, now: Date = new Date()): FinancialIQResult {
  const overview = computeOverviewMetrics(state, now);
  const categories = computeCategoryBreakdown(state.budgets, state.expenses, getMonthPrefix(now));

  // 1. Spending discipline (lower spend-to-income ratio = higher score)
  const spendingDiscipline = Math.max(
    10,
    Math.min(100, Math.round(100 - Math.max(0, overview.expenseOfIncomePct - 20) * 1.1)),
  );

  // 2. Savings consistency (savings rate + wallet reserves)
  const walletReserveBoost = state.wallet.savings + state.wallet.investment > 0 ? 15 : 0;
  const savingsConsistency = Math.max(
    10,
    Math.min(100, Math.round(overview.savingsRatePct * 1.1 + walletReserveBoost)),
  );

  // 3. Budget health (percentage of categories staying under cap)
  const healthyCount = categories.filter((c) => c.status === "Healthy").length;
  const watchCount = categories.filter((c) => c.status === "Watch").length;
  const budgetHealth =
    categories.length === 0
      ? 60
      : Math.round(((healthyCount + watchCount * 0.6) / categories.length) * 100);

  // 4. Spending stability (penalize single large spikes > 35% of monthly income)
  const monthPrefix = getMonthPrefix(now);
  const monthExpenses = state.expenses.filter((e) => e.date.startsWith(monthPrefix));
  const maxSingle = monthExpenses.reduce((m, e) => Math.max(m, e.amount), 0);
  const spikeRatio = overview.totalIncome > 0 ? maxSingle / overview.totalIncome : 0;
  const spendingStability =
    monthExpenses.length === 0
      ? 65
      : Math.max(25, Math.min(100, Math.round(100 - Math.max(0, spikeRatio - 0.15) * 140)));

  // 5. Goal momentum (active goals + average completion)
  const goalMomentum =
    state.goals.length === 0
      ? 0
      : Math.min(
          100,
          Math.round(
            state.goals.reduce(
              (acc, g) => acc + Math.min(1, g.target > 0 ? g.saved / g.target : 0),
              0,
            ) /
              state.goals.length *
              100,
          ),
        );

  const score = Math.round(
    spendingDiscipline * 0.25 +
      savingsConsistency * 0.2 +
      budgetHealth * 0.25 +
      spendingStability * 0.15 +
      goalMomentum * 0.15,
  );

  let riskLevel: FinancialIQResult["riskLevel"] = "Moderate";
  if (score >= 75) riskLevel = "Low";
  else if (score < 50) riskLevel = "Elevated";

  const suggestions: string[] = [];
  if (goalMomentum < 40) {
    suggestions.push("Create a goal or contribute regularly to give your savings a clear destination.");
  }
  if (budgetHealth < 80) {
    suggestions.push("Tighten categories nearing 80% usage to keep your monthly headroom intact.");
  }
  if (savingsConsistency < 60) {
    suggestions.push("Move 20% of your allowance into Wallet Savings on reset day before spending.");
  }
  if (!state.wallet.pinHash) {
    suggestions.push("Set a 4-digit Wallet PIN to protect transfers and unlock the Fortress badge.");
  }
  if (suggestions.length === 0) {
    suggestions.push("Your financial habits are well balanced — consider automating a ₹2,000 monthly SIP.");
  }

  return {
    score,
    riskLevel,
    pillars: {
      spendingDiscipline,
      savingsConsistency,
      budgetHealth,
      spendingStability,
      goalMomentum,
    },
    suggestions: suggestions.slice(0, 3),
  };
}

export type CashflowMonthPoint = {
  monthKey: string;
  label: string;
  spend: number;
  save: number;
};

const MONTH_SHORT = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"] as const;

export function computeCashflow12Months(
  expenses: ExpenseRecord[],
  monthlyIncome: number,
  now: Date = new Date(),
): CashflowMonthPoint[] {
  const safeIncome = Math.max(1000, monthlyIncome);
  const points: CashflowMonthPoint[] = [];
  for (let offset = 11; offset >= 0; offset -= 1) {
    const d = new Date(now.getFullYear(), now.getMonth() - offset, 1);
    const key = getMonthPrefix(d);
    const spend = expenses
      .filter((e) => e.date.startsWith(key))
      .reduce((sum, e) => sum + e.amount, 0);
    // Show realistic zero/active savings: if month has expenses or is current month, compute actual save;
    // otherwise keep subtle baseline savings proportional to income if user has no historical entries.
    const isCurrent = offset === 0;
    const save = spend > 0 || isCurrent ? Math.max(0, safeIncome - spend) : 0;
    points.push({
      monthKey: key,
      label: MONTH_SHORT[d.getMonth()],
      spend,
      save,
    });
  }
  return points;
}

export type AnalyticsSummary = {
  window: AnalyticsWindow;
  categoryId: string;
  series: Array<{ label: string; amount: number }>;
  categoryShares: Array<{ categoryId: string; name: string; icon: string; amount: number; pct: number }>;
  spentVsBudget: CategorySpendRow[];
  dayOfWeek: Array<{ day: string; amount: number; intensity: number }>;
  totalSpent: number;
  highestSpendingDay: string;
  averageSpend: number;
  budgetUsagePct: number;
  remainingBudget: number;
  comparedToPreviousPct: number | null;
};

const DAY_LABELS = ["MON", "TUE", "WED", "THU", "FRI", "SAT", "SUN"] as const;

export function computeAnalytics(
  state: DashboardState,
  windowType: AnalyticsWindow,
  categoryId: string,
  now: Date = new Date(),
): AnalyticsSummary {
  const todayEnd = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59);
  const windowDays =
    windowType === "daily" ? 14 : windowType === "weekly" ? 56 : windowType === "monthly" ? 365 : 1095;
  const startCurrent = addDays(now, -windowDays + 1);
  const startPrev = addDays(startCurrent, -windowDays);

  const inCategory = state.expenses.filter((e) =>
    categoryId === "all" ? true : e.categoryId === categoryId,
  );

  const parseDate = (iso: string) => {
    const [y, m, d] = iso.split("-").map(Number);
    return new Date(y || now.getFullYear(), (m || 1) - 1, d || 1);
  };

  const currentExpenses = inCategory.filter((e) => {
    const dt = parseDate(e.date);
    return dt >= startCurrent && dt <= todayEnd;
  });

  const prevExpenses = inCategory.filter((e) => {
    const dt = parseDate(e.date);
    return dt >= startPrev && dt < startCurrent;
  });

  const totalSpent = currentExpenses.reduce((sum, e) => sum + e.amount, 0);
  const prevTotal = prevExpenses.reduce((sum, e) => sum + e.amount, 0);
  const comparedToPreviousPct =
    prevTotal > 0 ? Math.round(((totalSpent - prevTotal) / prevTotal) * 100) : null;

  // Build trend series
  const series: Array<{ label: string; amount: number }> = [];
  if (windowType === "daily") {
    for (let i = 13; i >= 0; i -= 1) {
      const d = addDays(now, -i);
      const iso = toISODate(d);
      const amt = currentExpenses.filter((e) => e.date === iso).reduce((s, e) => s + e.amount, 0);
      series.push({ label: `${d.getDate()} ${MONTH_SHORT[d.getMonth()]}`, amount: amt });
    }
  } else if (windowType === "weekly") {
    for (let w = 7; w >= 0; w -= 1) {
      const wEnd = addDays(now, -w * 7);
      const wStart = addDays(wEnd, -6);
      const amt = currentExpenses
        .filter((e) => {
          const dt = parseDate(e.date);
          return dt >= wStart && dt <= wEnd;
        })
        .reduce((s, e) => s + e.amount, 0);
      series.push({ label: `W-${w === 0 ? "Now" : w}`, amount: amt });
    }
  } else if (windowType === "monthly") {
    for (let m = 11; m >= 0; m -= 1) {
      const d = new Date(now.getFullYear(), now.getMonth() - m, 1);
      const key = getMonthPrefix(d);
      const amt = currentExpenses.filter((e) => e.date.startsWith(key)).reduce((s, e) => s + e.amount, 0);
      series.push({ label: MONTH_SHORT[d.getMonth()], amount: amt });
    }
  } else {
    for (let y = 2; y >= 0; y -= 1) {
      const yr = String(now.getFullYear() - y);
      const amt = currentExpenses.filter((e) => e.date.startsWith(yr)).reduce((s, e) => s + e.amount, 0);
      series.push({ label: yr, amount: amt });
    }
  }

  // Category share across current window
  const catTotals = new Map<string, number>();
  for (const e of currentExpenses) {
    catTotals.set(e.categoryId, (catTotals.get(e.categoryId) ?? 0) + e.amount);
  }
  const categoryShares = state.budgets
    .map((b) => {
      const amount = catTotals.get(b.id) ?? 0;
      const pct = totalSpent > 0 ? Math.round((amount / totalSpent) * 100) : 0;
      return { categoryId: b.id, name: b.name, icon: b.icon, amount, pct };
    })
    .filter((c) => c.amount > 0)
    .sort((a, b) => b.amount - a.amount);

  // Day-of-week heatmap (Mon=0..Sun=6)
  const dowTotals = [0, 0, 0, 0, 0, 0, 0];
  const byExactDate = new Map<string, number>();
  for (const e of currentExpenses) {
    const dt = parseDate(e.date);
    const idx = (dt.getDay() + 6) % 7;
    dowTotals[idx] += e.amount;
    byExactDate.set(e.date, (byExactDate.get(e.date) ?? 0) + e.amount);
  }
  const maxDow = Math.max(1, ...dowTotals);
  const dayOfWeek = DAY_LABELS.map((day, idx) => ({
    day,
    amount: dowTotals[idx],
    intensity: dowTotals[idx] > 0 ? Math.max(0.18, dowTotals[idx] / maxDow) : 0,
  }));

  let highestSpendingDay = "—";
  let highestAmt = 0;
  for (const [dateStr, amt] of byExactDate.entries()) {
    if (amt > highestAmt) {
      highestAmt = amt;
      highestSpendingDay = `${dateStr} (${formatINR(amt)})`;
    }
  }

  const activeBuckets = Math.max(1, series.filter((s) => s.amount > 0).length);
  const averageSpend = Math.round(totalSpent / activeBuckets);

  const relevantBudgets =
    categoryId === "all" ? state.budgets : state.budgets.filter((b) => b.id === categoryId);
  const budgetCap = relevantBudgets.reduce((sum, b) => sum + b.limit, 0);
  const monthSpentForBudget = state.expenses
    .filter(
      (e) =>
        e.date.startsWith(getMonthPrefix(now)) &&
        (categoryId === "all" || e.categoryId === categoryId),
    )
    .reduce((sum, e) => sum + e.amount, 0);

  const budgetUsagePct = budgetCap > 0 ? Math.round((monthSpentForBudget / budgetCap) * 100) : 0;
  const remainingBudget = Math.max(0, budgetCap - monthSpentForBudget);

  return {
    window: windowType,
    categoryId,
    series,
    categoryShares,
    spentVsBudget: computeCategoryBreakdown(state.budgets, state.expenses, getMonthPrefix(now)),
    dayOfWeek,
    totalSpent,
    highestSpendingDay,
    averageSpend,
    budgetUsagePct,
    remainingBudget,
    comparedToPreviousPct,
  };
}

export type SIPInput = {
  lumpsum: number;
  monthlySip: number;
  annualReturnPct: number;
  years: number;
};

export type SIPProjection = {
  months: number;
  invested: number;
  finalValue: number;
  gain: number;
  multiplier: number;
  yearlyCurve: Array<{ year: number; invested: number; value: number }>;
};

export const SIP_PROFILES = [
  { id: "conservative", label: "Conservative", rate: 7, note: "FD / Debt" },
  { id: "balanced", label: "Balanced", rate: 12, note: "Index funds" },
  { id: "growth", label: "Growth", rate: 15, note: "Equity MF" },
  { id: "aggressive", label: "Aggressive", rate: 18, note: "Mid / Small cap" },
] as const;

export const SIP_DURATIONS = [1, 3, 5, 10, 15, 20] as const;

export function computeSIPProjection(input: SIPInput): SIPProjection {
  const lumpsum = Math.max(0, Number(input.lumpsum) || 0);
  const monthlySip = Math.max(0, Number(input.monthlySip) || 0);
  const annualRate = Math.max(0, Math.min(40, Number(input.annualReturnPct) || 0));
  const years = Math.max(1, Math.min(40, Math.round(Number(input.years) || 1)));
  const months = years * 12;
  const r = annualRate / 100 / 12;

  const valueAtMonth = (m: number) => {
    if (r === 0) return lumpsum + monthlySip * m;
    const growth = Math.pow(1 + r, m);
    const fvLump = lumpsum * growth;
    const fvSip = monthlySip * ((growth - 1) / r) * (1 + r);
    return fvLump + fvSip;
  };

  const yearlyCurve: Array<{ year: number; invested: number; value: number }> = [];
  for (let y = 1; y <= years; y += 1) {
    const m = y * 12;
    yearlyCurve.push({
      year: y,
      invested: Math.round(lumpsum + monthlySip * m),
      value: Math.round(valueAtMonth(m)),
    });
  }

  const invested = Math.round(lumpsum + monthlySip * months);
  const finalValue = Math.round(valueAtMonth(months));
  const gain = Math.max(0, finalValue - invested);
  const multiplier = invested > 0 ? Number((finalValue / invested).toFixed(2)) : 1;

  return {
    months,
    invested,
    finalValue,
    gain,
    multiplier,
    yearlyCurve,
  };
}

export type MonthlyReportSummary = {
  monthTitle: string;
  totalExpense: number;
  totalSavings: number;
  topCategory: { name: string; icon: string; spent: number };
  sixMonthComparison: CashflowMonthPoint[];
  categoryBreakdown: CategorySpendRow[];
  recommendations: string[];
};

const MONTH_FULL = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
] as const;

export function computeMonthlyReport(state: DashboardState, now: Date = new Date()): MonthlyReportSummary {
  const overview = computeOverviewMetrics(state, now);
  const monthPrefix = getMonthPrefix(now);
  const categoryBreakdown = computeCategoryBreakdown(state.budgets, state.expenses, monthPrefix);
  const sorted = [...categoryBreakdown].sort((a, b) => b.spent - a.spent);
  const top = sorted[0];
  const sixMonthComparison = computeCashflow12Months(state.expenses, overview.totalIncome, now).slice(-6);

  const recommendations: string[] = [];
  if (top && top.spent > 0) {
    recommendations.push(
      `${top.budget.name} led your month at ${formatINR(top.spent)} (${top.usedPct}% of its ${formatINR(top.budget.limit)} cap).`,
    );
  } else {
    recommendations.push("Log your daily spends to unlock category-level trend detection.");
  }
  recommendations.push(
    overview.savingsRatePct >= 20
      ? `Healthy ${overview.savingsRatePct}% savings ratio (${formatINR(overview.savings)}) — route a slice into your top goal vault or SIP.`
      : `Your savings ratio is ${overview.savingsRatePct}%. Trimming ₹1,000 from non-essential categories lifts it immediately.`,
  );
  const nearestGoal = state.goals.find((g) => g.saved < g.target);
  if (nearestGoal) {
    const gap = nearestGoal.target - nearestGoal.saved;
    const suggested = Math.min(gap, Math.max(500, Math.round(overview.savings * 0.25)));
    recommendations.push(
      `Directing ${formatINR(suggested)} toward "${nearestGoal.title}" closes the remaining ${formatINR(gap)} faster.`,
    );
  } else {
    recommendations.push("All active goals are funded — set a fresh savings target for next semester.");
  }

  return {
    monthTitle: `${MONTH_FULL[now.getMonth()]} ${now.getFullYear()}`,
    totalExpense: overview.monthlyExpense,
    totalSavings: overview.savings,
    topCategory: top
      ? { name: top.budget.name, icon: top.budget.icon, spent: top.spent }
      : { name: "Food", icon: "utensils", spent: 0 },
    sixMonthComparison,
    categoryBreakdown,
    recommendations,
  };
}

export type AchievementItem = {
  id: string;
  icon: string;
  title: string;
  description: string;
  earned: boolean;
};

export type ProfileCompletionItem = {
  key: string;
  label: string;
  done: boolean;
};

export function computeAchievementsAndCompletion(
  state: DashboardState,
  now: Date = new Date(),
): {
  achievements: AchievementItem[];
  earnedCount: number;
  completionPct: number;
  completionItems: ProfileCompletionItem[];
} {
  const overview = computeOverviewMetrics(state, now);
  const achievements: AchievementItem[] = [
    {
      id: "first-expense",
      icon: "gem",
      title: "First Expense",
      description: "Logged your first expense.",
      earned: state.expenses.length >= 1,
    },
    {
      id: "tracker-pro",
      icon: "trophy",
      title: "Tracker Pro",
      description: "Logged 10+ expenses.",
      earned: state.expenses.length >= 10,
    },
    {
      id: "budget-master",
      icon: "target",
      title: "Budget Master",
      description: "Stayed under 80% budget this month.",
      earned: overview.totalBudgetLimit > 0 && overview.budgetUsedPct < 80,
    },
    {
      id: "smart-saver",
      icon: "leaf",
      title: "Smart Saver",
      description: "Saved over 20% of income.",
      earned: overview.savingsRatePct >= 20,
    },
    {
      id: "all-set",
      icon: "check-circle",
      title: "All Set",
      description: "Completed onboarding.",
      earned: state.profile.onboardingComplete,
    },
    {
      id: "streak-3",
      icon: "flame",
      title: "3-Day Streak",
      description: "Tracked expenses for 3 days in a row.",
      earned: state.profile.bestStreak >= 3 || state.profile.currentStreak >= 3,
    },
    {
      id: "streak-7",
      icon: "zap",
      title: "7-Day Streak",
      description: "Tracked expenses for a full week.",
      earned: state.profile.bestStreak >= 7 || state.profile.currentStreak >= 7,
    },
    {
      id: "fortress",
      icon: "shield",
      title: "Fortress",
      description: "Secured your wallet with a PIN.",
      earned: Boolean(state.wallet.pinHash),
    },
    {
      id: "goal-getter",
      icon: "award",
      title: "Goal Getter",
      description: "Reached a savings goal.",
      earned: state.goals.some((g) => g.saved >= g.target && g.target > 0),
    },
  ];

  const completionItems: ProfileCompletionItem[] = [
    { key: "avatar", label: "Avatar", done: Boolean(state.profile.avatarStyle) },
    { key: "profession", label: "Profession", done: Boolean(state.profile.profession) },
    { key: "budgets", label: "Budgets", done: state.budgets.length > 0 },
    { key: "expenses", label: "Expenses", done: state.expenses.length > 0 },
    { key: "wallet-pin", label: "Wallet PIN", done: Boolean(state.wallet.pinHash) },
    { key: "goal", label: "Goal", done: state.goals.length > 0 },
  ];

  const doneCount = completionItems.filter((c) => c.done).length;
  const completionPct = Math.round((doneCount / completionItems.length) * 100);

  return {
    achievements,
    earnedCount: achievements.filter((a) => a.earned).length,
    completionPct,
    completionItems,
  };
}

export type QuickSearchHit = {
  id: string;
  kind: "expense" | "budget" | "goal" | "wallet";
  title: string;
  subtitle: string;
  amount: number;
  targetTab: DashboardTab;
};

export function searchDashboard(state: DashboardState, rawQuery: string): QuickSearchHit[] {
  const q = rawQuery.trim().toLowerCase();
  const hits: QuickSearchHit[] = [];

  for (const exp of state.expenses) {
    const budget = state.budgets.find((b) => b.id === exp.categoryId);
    const hay = `${exp.title} ${budget?.name ?? ""} ${exp.paymentMode} ${exp.notes} ${exp.amount}`.toLowerCase();
    if (!q || hay.includes(q)) {
      hits.push({
        id: `exp:${exp.id}`,
        kind: "expense",
        title: exp.title,
        subtitle: `${budget?.name ?? "Expense"} · ${exp.paymentMode} · ${exp.date}`,
        amount: exp.amount,
        targetTab: "dashboard",
      });
    }
  }

  for (const b of state.budgets) {
    const hay = `${b.name} budget ${b.limit}`.toLowerCase();
    if (!q || hay.includes(q)) {
      hits.push({
        id: `bud:${b.id}`,
        kind: "budget",
        title: `${b.icon} ${b.name} budget`,
        subtitle: `Monthly cap`,
        amount: b.limit,
        targetTab: "analytics",
      });
    }
  }

  for (const g of state.goals) {
    const hay = `${g.title} ${g.subtitle} goal ${g.target} ${g.saved}`.toLowerCase();
    if (!q || hay.includes(q)) {
      hits.push({
        id: `goal:${g.id}`,
        kind: "goal",
        title: g.title,
        subtitle: `${formatINR(g.saved)} of ${formatINR(g.target)}`,
        amount: g.target,
        targetTab: "finances",
      });
    }
  }

  for (const m of state.movements) {
    const hay = `${m.note} ${m.type} ${m.fromBucket} ${m.toBucket} ${m.amount}`.toLowerCase();
    if (!q || hay.includes(q)) {
      hits.push({
        id: `mov:${m.id}`,
        kind: "wallet",
        title: m.note,
        subtitle: `${m.fromBucket} → ${m.toBucket} · ${m.date}`,
        amount: m.amount,
        targetTab: "wallet",
      });
    }
  }

  return hits.slice(0, 14);
}

export function loadDashboardState(): DashboardState {
  const fallback = createInitialDashboardState();
  try {
    const raw = localStorage.getItem(DASHBOARD_STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<DashboardState>;
    return {
      profile: { ...fallback.profile, ...(parsed.profile ?? {}) },
      budgets: Array.isArray(parsed.budgets) && parsed.budgets.length > 0 ? parsed.budgets : fallback.budgets,
      expenses: Array.isArray(parsed.expenses) ? parsed.expenses : fallback.expenses,
      goals: Array.isArray(parsed.goals) ? parsed.goals : fallback.goals,
      wallet: { ...fallback.wallet, ...(parsed.wallet ?? {}) },
      movements: Array.isArray(parsed.movements) ? parsed.movements : fallback.movements,
      notifications: Array.isArray(parsed.notifications) ? parsed.notifications : fallback.notifications,
    };
  } catch {
    return fallback;
  }
}

export function saveDashboardState(state: DashboardState) {
  try {
    localStorage.setItem(DASHBOARD_STORAGE_KEY, JSON.stringify(state));
  } catch {
    /* private browsing fallback */
  }
}

export type PieSliceItem = {
  id: string;
  label: string;
  icon?: string;
  amount: number;
  pct: number;
  secondary?: string;
  color: string;
};

const EDITORIAL_PIE_PALETTE = [
  "#0f172a", // obsidian
  "#0d9488", // deep teal
  "#14b8a6", // fresh mint
  "#334155", // slate 700
  "#d97706", // warm amber
  "#0f766e", // forest teal
  "#64748b", // cool slate
];

export function computeCategoryPieSlices(categories: CategorySpendRow[]): PieSliceItem[] {
  const active = categories
    .filter((row) => row.spent > 0)
    .sort((a, b) => b.spent - a.spent);
  const total = active.reduce((sum, r) => sum + r.spent, 0);
  if (total <= 0) return [];
  return active.map((row, idx) => ({
    id: row.budget.id,
    label: row.budget.name,
    icon: row.budget.icon,
    amount: row.spent,
    pct: Math.round((row.spent / total) * 100),
    secondary: `${formatINR(row.left)} left of ${formatINR(row.budget.limit)}`,
    color: EDITORIAL_PIE_PALETTE[idx % EDITORIAL_PIE_PALETTE.length],
  }));
}

export function computeWalletMixSlices(wallet: WalletState): PieSliceItem[] {
  const raw = [
    { id: "available", label: "Available", amount: Math.max(0, wallet.available), secondary: "Ready to spend or route", color: "#0f172a" },
    { id: "savings", label: "Savings", amount: Math.max(0, wallet.savings), secondary: "Protected monthly reserve", color: "#0d9488" },
    { id: "investment", label: "Investment", amount: Math.max(0, wallet.investment), secondary: "Allocated to SIPs & funds", color: "#14b8a6" },
    { id: "goalsReserve", label: "Goals Reserve", amount: Math.max(0, wallet.goalsReserve), secondary: "Earmarked for goal vaults", color: "#475569" },
  ].filter((b) => b.amount > 0);
  const total = raw.reduce((sum, b) => sum + b.amount, 0);
  if (total <= 0) return [];
  return raw.map((b) => ({
    ...b,
    pct: Math.round((b.amount / total) * 100),
  }));
}

export type PaymentModeShare = {
  mode: PaymentMode;
  amount: number;
  pct: number;
  count: number;
  color: string;
};

const PAYMENT_MODE_COLORS: Record<PaymentMode, string> = {
  UPI: "#0d9488",
  Card: "#0f172a",
  Wallet: "#14b8a6",
  Cash: "#d97706",
  "Net Banking": "#475569",
};

export function computePaymentModeBreakdown(
  expenses: ExpenseRecord[],
  referenceDate: Date = new Date(),
): PaymentModeShare[] {
  const currMonthKey = `${referenceDate.getFullYear()}-${String(referenceDate.getMonth() + 1).padStart(2, "0")}`;
  const currentMonth = expenses.filter((e) => e.date.startsWith(currMonthKey));
  const pool = currentMonth.length > 0 ? currentMonth : expenses;
  const total = pool.reduce((s, e) => s + e.amount, 0);
  if (total <= 0) return [];

  const grouped = new Map<PaymentMode, { amount: number; count: number }>();
  for (const exp of pool) {
    const prev = grouped.get(exp.paymentMode) ?? { amount: 0, count: 0 };
    grouped.set(exp.paymentMode, {
      amount: prev.amount + exp.amount,
      count: prev.count + 1,
    });
  }

  return Array.from(grouped.entries())
    .map(([mode, stats]) => ({
      mode,
      amount: stats.amount,
      count: stats.count,
      pct: Math.round((stats.amount / total) * 100),
      color: PAYMENT_MODE_COLORS[mode],
    }))
    .sort((a, b) => b.amount - a.amount);
}

export type DailyPulsePoint = {
  iso: string;
  dayLabel: string;
  shortLabel: string;
  amount: number;
  isToday: boolean;
};

const SHORT_WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;

export function computeLast7DaysPulse(
  expenses: ExpenseRecord[],
  referenceDate: Date = new Date(),
): DailyPulsePoint[] {
  const byIso = new Map<string, number>();
  for (const exp of expenses) {
    byIso.set(exp.date, (byIso.get(exp.date) ?? 0) + exp.amount);
  }
  const points: DailyPulsePoint[] = [];
  for (let offset = 6; offset >= 0; offset -= 1) {
    const d = new Date(
      referenceDate.getFullYear(),
      referenceDate.getMonth(),
      referenceDate.getDate() - offset,
    );
    const iso = toISODate(d);
    const weekday = SHORT_WEEKDAYS[d.getDay()];
    points.push({
      iso,
      dayLabel: weekday,
      shortLabel: weekday[0],
      amount: byIso.get(iso) ?? 0,
      isToday: offset === 0,
    });
  }
  return points;
}

export { evaluateChoiceImpact, type ChoicePace };
