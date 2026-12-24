export type ExpenseCategory = "living" | "learning" | "fun" | "cushion";

export type StudentExpense = {
  id: string;
  title: string;
  category: ExpenseCategory;
  amount: number;
  dateLabel: string;
};

export type GoalVault = {
  id: string;
  title: string;
  subtitle: string;
  saved: number;
  target: number;
  custom?: boolean;
};

export type PendingChoice = {
  title: string;
  cost: number;
};

export type StudentSession = {
  name: string;
  campus: string;
  monthlyPool: number;
  resetDay: number;
  signedIn: boolean;
  expenses: StudentExpense[];
  goals: GoalVault[];
  pendingChoice?: PendingChoice | null;
};

export type ChoicePace = "now" | "split" | "wait";

export const STORAGE_KEY = "fintellec:student-session-v1";

export const RESET_DAY_OPTIONS = [1, 5, 10, 15, 25] as const;

export const DEFAULT_SESSION: StudentSession = {
  name: "Ayushman Gupta",
  campus: "Delhi · Semester 6",
  monthlyPool: 25000,
  resetDay: 1,
  signedIn: false,
  expenses: [
    {
      id: "e1",
      title: "Hostel & everyday meals",
      category: "living",
      amount: 6800,
      dateLabel: "1st–15th",
    },
    {
      id: "e2",
      title: "Design & frontend cohort",
      category: "learning",
      amount: 4200,
      dateLabel: "10th",
    },
    {
      id: "e3",
      title: "Late-night orders & weekend outings",
      category: "fun",
      amount: 3400,
      dateLabel: "This week",
    },
    {
      id: "e4",
      title: "Saved in safety cushion",
      category: "cushion",
      amount: 3000,
      dateLabel: "Auto-saved",
    },
  ],
  goals: [
    {
      id: "g1",
      title: "Semester trip with friends",
      subtitle: "Target before exams end",
      saved: 11500,
      target: 18000,
    },
    {
      id: "g2",
      title: "MacBook & desk setup",
      subtitle: "Creative tools & hardware",
      saved: 32000,
      target: 65000,
    },
    {
      id: "g3",
      title: "Untouchable safety cushion",
      subtitle: "Breathing room for unexpected bills",
      saved: 8500,
      target: 12000,
    },
  ],
  pendingChoice: null,
};

export const STORY_CHAPTERS = [
  { id: "top", index: "01", label: "The Coin" },
  { id: "student-life", index: "02", label: "Monthly Pool" },
  { id: "the-choice", index: "03", label: "The Pause" },
  { id: "your-plans", index: "04", label: "Three Vaults" },
  { id: "why-fintellec", index: "05", label: "Clarity" },
  { id: "your-direction", index: "06", label: "Gullak" },
] as const;

export type StoryChapter = (typeof STORY_CHAPTERS)[number];

export function formatINR(value: number): string {
  return `₹${Math.max(0, Math.round(value)).toLocaleString("en-IN")}`;
}

export function formatOrdinalDay(day: number): string {
  const clamped = Math.max(1, Math.min(28, Math.round(day)));
  if (clamped === 1 || clamped === 21) return `${clamped}st`;
  if (clamped === 2 || clamped === 22) return `${clamped}nd`;
  if (clamped === 3 || clamped === 23) return `${clamped}rd`;
  return `${clamped}th`;
}

/**
 * Returns the exact number of calendar days from `now` until the next occurrence
 * of `resetDay` (clamped 1..28). Always returns at least 1 day.
 */
export function getDaysUntilReset(resetDay: number, now: Date = new Date()): number {
  const safeResetDay = Math.max(1, Math.min(28, Math.round(resetDay || 1)));
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  let target = new Date(now.getFullYear(), now.getMonth(), safeResetDay);
  if (target.getTime() <= startOfToday.getTime()) {
    target = new Date(now.getFullYear(), now.getMonth() + 1, safeResetDay);
  }
  const msPerDay = 24 * 60 * 60 * 1000;
  const diff = Math.round((target.getTime() - startOfToday.getTime()) / msPerDay);
  return Math.max(1, diff);
}

export type MonthlySummary = {
  totals: {
    living: number;
    learning: number;
    fun: number;
    cushion: number;
    total: number;
  };
  breathingRoom: number;
  daysLeft: number;
  dailySafeSpend: number;
  percentages: {
    living: number;
    learning: number;
    fun: number;
    cushion: number;
  };
};

export function computeMonthlySummary(
  session: Pick<StudentSession, "monthlyPool" | "resetDay" | "expenses">,
  now: Date = new Date(),
): MonthlySummary {
  const pool = Math.max(1000, Math.round(session.monthlyPool || 25000));
  const totals = session.expenses.reduce(
    (acc, item) => {
      acc[item.category] += item.amount;
      acc.total += item.amount;
      return acc;
    },
    { living: 0, learning: 0, fun: 0, cushion: 0, total: 0 },
  );

  const breathingRoom = Math.max(0, pool - totals.total);
  const daysLeft = getDaysUntilReset(session.resetDay, now);
  const dailySafeSpend = Math.round(breathingRoom / daysLeft);

  return {
    totals,
    breathingRoom,
    daysLeft,
    dailySafeSpend,
    percentages: {
      living: Math.min(100, Math.round((totals.living / pool) * 100)),
      learning: Math.min(100, Math.round((totals.learning / pool) * 100)),
      fun: Math.min(100, Math.round((totals.fun / pool) * 100)),
      cushion: Math.min(100, Math.round((totals.cushion / pool) * 100)),
    },
  };
}

export type ChoiceImpactInput = {
  title: string;
  cost: number;
  pace: ChoicePace;
  breathingRoom: number;
  daysLeft: number;
  affectedGoal: string;
};

export type ChoiceImpactResult = {
  outflowThisMonth: number;
  remainingAfterChoice: number;
  dailyAfterChoice: number;
  weeksDelay: number;
  verdict: string;
};

export function evaluateChoiceImpact(input: ChoiceImpactInput): ChoiceImpactResult {
  const safeCost = Math.max(0, Math.round(input.cost || 0));
  const safeDays = Math.max(1, Math.round(input.daysLeft || 1));
  const title = input.title.trim() || "this purchase";

  const outflowThisMonth =
    input.pace === "now"
      ? safeCost
      : input.pace === "split"
        ? Math.round(safeCost / 3)
        : 0;

  const remainingAfterChoice = Math.max(0, input.breathingRoom - outflowThisMonth);
  const dailyAfterChoice = Math.round(remainingAfterChoice / safeDays);
  const weeksDelay = Math.max(1, Math.min(8, Math.round(safeCost / 2800)));

  let verdict: string;
  if (input.pace === "now") {
    verdict = `Paying ${formatINR(safeCost)} upfront leaves ${formatINR(remainingAfterChoice)} (${formatINR(dailyAfterChoice)}/day for ${safeDays}d) and slows "${input.affectedGoal}" by ~${weeksDelay} ${weeksDelay === 1 ? "week" : "weeks"}.`;
  } else if (input.pace === "split") {
    verdict = `Pacing "${title}" at ${formatINR(outflowThisMonth)}/mo keeps ${formatINR(remainingAfterChoice)} (${formatINR(dailyAfterChoice)}/day) in your pocket so "${input.affectedGoal}" stays on track.`;
  } else {
    verdict = `Waiting 15 days on "${title}" keeps all ${formatINR(input.breathingRoom)} of your breathing room intact and protects "${input.affectedGoal}".`;
  }

  return {
    outflowThisMonth,
    remainingAfterChoice,
    dailyAfterChoice,
    weeksDelay,
    verdict,
  };
}

export function getActiveStoryChapter(scrollProgress: number): StoryChapter {
  const clamped = Math.max(0, Math.min(1, scrollProgress));
  if (clamped < 0.12) return STORY_CHAPTERS[0];
  if (clamped < 0.3) return STORY_CHAPTERS[1];
  if (clamped < 0.5) return STORY_CHAPTERS[2];
  if (clamped < 0.7) return STORY_CHAPTERS[3];
  if (clamped < 0.88) return STORY_CHAPTERS[4];
  return STORY_CHAPTERS[5];
}

export function loadSession(): StudentSession {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_SESSION;
    const parsed = JSON.parse(raw) as Partial<StudentSession>;
    return {
      ...DEFAULT_SESSION,
      ...parsed,
      resetDay:
        typeof parsed.resetDay === "number" && Number.isFinite(parsed.resetDay)
          ? Math.max(1, Math.min(28, Math.round(parsed.resetDay)))
          : DEFAULT_SESSION.resetDay,
      expenses: Array.isArray(parsed.expenses) ? parsed.expenses : DEFAULT_SESSION.expenses,
      goals: Array.isArray(parsed.goals) ? parsed.goals : DEFAULT_SESSION.goals,
      pendingChoice: parsed.pendingChoice ?? null,
    };
  } catch {
    return DEFAULT_SESSION;
  }
}

export function saveSession(session: StudentSession) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(session));
  } catch {
    /* Private browsing fallback */
  }
}

export function savePendingChoice(choice: PendingChoice) {
  const current = loadSession();
  saveSession({
    ...current,
    pendingChoice: {
      title: choice.title.trim(),
      cost: Math.max(100, Math.round(choice.cost)),
    },
  });
}

/* ============================================================================
   Homepage Interactive Story Models (Hero Coins, Day 1-30 Scrubber, Vaults)
   ============================================================================ */

export type HeroHookTruth = {
  id: string;
  lead: string;
  twist: string;
};

/** Relatable 1st-vs-25th student truths cycling in the homepage opening hook. */
export const HERO_HOOK_TRUTHS: readonly HeroHookTruth[] = [
  {
    id: "day-24",
    lead: "1st of the month: ₹18,000",
    twist: "24th of the month: ₹412 left",
  },
  {
    id: "just-350",
    lead: "“It’s just ₹350”",
    twist: "said 19 times before mid-sems",
  },
  {
    id: "save-whats-left",
    lead: "“I’ll save what’s left”",
    twist: "nothing was left",
  },
] as const;

export function getNextHeroHookIndex(current: number, total: number = HERO_HOOK_TRUTHS.length): number {
  if (total <= 0) return 0;
  return ((Math.floor(current) + 1) % total + total) % total;
}

export type HeroCoinMoment = {
  index: number;
  amount: number;
  label: string;
  category: string;
};

/** 11 real student-life spends/allocations mapped 1:1 to the 11 hero arch coins. */
export const HERO_COIN_MOMENTS: readonly HeroCoinMoment[] = [
  { index: 0, amount: 220, label: "Campus coffee", category: "Everyday" },
  { index: 1, amount: 650, label: "Late-night dinner", category: "Outings" },
  { index: 2, amount: 1200, label: "Metro & auto pass", category: "Transit" },
  { index: 3, amount: 2400, label: "Fest concert pass", category: "Events" },
  { index: 4, amount: 4200, label: "Design cohort", category: "Learn" },
  { index: 5, amount: 6000, label: "Goa split", category: "Explore" },
  { index: 6, amount: 3000, label: "Safety cushion", category: "Keep back" },
  { index: 7, amount: 1850, label: "Books & lab prints", category: "Learn" },
  { index: 8, amount: 4800, label: "Hostel mess fee", category: "Living" },
  { index: 9, amount: 900, label: "Weekend bowling", category: "Outings" },
  { index: 10, amount: 1500, label: "Cloud & study tools", category: "Tools" },
] as const;

export const MONTH_POOL_TOTAL = 18000;

export type MonthTimelineEvent = {
  day: number;
  title: string;
  amount: number;
  category: "living" | "learning" | "fun" | "explore";
};

export const MONTH_TIMELINE_EVENTS: readonly MonthTimelineEvent[] = [
  { day: 2, title: "Hostel mess & pantry stock", amount: 4800, category: "living" },
  { day: 5, title: "Metro card & campus coffee", amount: 1400, category: "living" },
  { day: 9, title: "New course & laptop upgrade", amount: 2800, category: "learning" },
  { day: 13, title: "Cafe run & studio headphones", amount: 1650, category: "fun" },
  { day: 17, title: "College fest & concert pass", amount: 2400, category: "fun" },
  { day: 21, title: "Weekend trip & stay split", amount: 2600, category: "explore" },
  { day: 25, title: "Lab prints & grocery refill", amount: 1210, category: "living" },
  { day: 28, title: "Exam-week coffee & autos", amount: 720, category: "living" },
] as const;

export type MonthDaySnapshot = {
  day: number;
  pool: number;
  spent: number;
  remaining: number;
  daysRemaining: number;
  dailyPace: number;
  remainingPct: number;
  utilizationPct: number;
  latestEvent: MonthTimelineEvent | null;
  triggeredEvents: MonthTimelineEvent[];
  statusTone: "calm" | "tight" | "squeeze";
  statusLabel: string;
};

export function computeMonthDaySnapshot(day: number): MonthDaySnapshot {
  const safeDay = Math.max(1, Math.min(30, Math.round(day || 1)));
  const triggeredEvents = MONTH_TIMELINE_EVENTS.filter((event) => event.day <= safeDay);
  const spent = triggeredEvents.reduce((sum, event) => sum + event.amount, 0);
  const remaining = Math.max(0, MONTH_POOL_TOTAL - spent);
  const daysRemaining = Math.max(1, 31 - safeDay);
  const dailyPace = Math.round(remaining / daysRemaining);
  const remainingPct = Math.round((remaining / MONTH_POOL_TOTAL) * 100);
  const utilizationPct = Math.min(100, Math.round((spent / MONTH_POOL_TOTAL) * 100));
  const latestEvent = triggeredEvents.length > 0 ? triggeredEvents[triggeredEvents.length - 1] : null;

  let statusTone: MonthDaySnapshot["statusTone"];
  let statusLabel: string;
  if (remainingPct >= 50) {
    statusTone = "calm";
    statusLabel = "Plenty of breathing room";
  } else if (remainingPct >= 20) {
    statusTone = "tight";
    statusLabel = "Pace tightening";
  } else {
    statusTone = "squeeze";
    statusLabel = "End-of-month squeeze";
  }

  return {
    day: safeDay,
    pool: MONTH_POOL_TOTAL,
    spent,
    remaining,
    daysRemaining,
    dailyPace,
    remainingPct,
    utilizationPct,
    latestEvent,
    triggeredEvents,
    statusTone,
    statusLabel,
  };
}

export type MonthCategoryShare = {
  id: MonthTimelineEvent["category"];
  label: string;
  amount: number;
  pctOfPool: number;
  color: string;
};

export const MONTH_CATEGORY_COLORS: Record<MonthTimelineEvent["category"], string> = {
  living: "#475569",
  learning: "#2b4c7e",
  fun: "#9c7a4c",
  explore: "#1c7c6a",
};

const MONTH_CATEGORY_META: ReadonlyArray<{
  id: MonthTimelineEvent["category"];
  label: string;
  color: string;
}> = [
  { id: "living", label: "Living", color: MONTH_CATEGORY_COLORS.living },
  { id: "learning", label: "Learning", color: MONTH_CATEGORY_COLORS.learning },
  { id: "fun", label: "Outings", color: MONTH_CATEGORY_COLORS.fun },
  { id: "explore", label: "Explore", color: MONTH_CATEGORY_COLORS.explore },
];

export function computeMonthCategoryShares(snapshot: MonthDaySnapshot): MonthCategoryShare[] {
  const safePool = Math.max(1, snapshot.pool);
  return MONTH_CATEGORY_META.map((meta) => {
    const amount = snapshot.triggeredEvents
      .filter((event) => event.category === meta.id)
      .reduce((sum, event) => sum + event.amount, 0);
    return {
      id: meta.id,
      label: meta.label,
      amount,
      pctOfPool: Math.round((amount / safePool) * 1000) / 10,
      color: meta.color,
    };
  });
}

export function getNextAutoMonthStep(currentDay: number): {
  nextDay: number;
  restartsCycle: boolean;
  delayMs: number;
} {
  const safeDay = Math.max(1, Math.min(30, Math.round(currentDay || 1)));
  if (safeDay >= 30) {
    return { nextDay: 1, restartsCycle: true, delayMs: 1700 };
  }
  const hasEventToday = MONTH_TIMELINE_EVENTS.some((ev) => ev.day === safeDay);
  const delayMs = safeDay === 1 ? 650 : hasEventToday ? 820 : 320;
  return { nextDay: safeDay + 1, restartsCycle: false, delayMs };
}


