import { formatINR } from "./studentFinance";
import type {
  CategorySpendRow,
  DashboardState,
  DashboardTab,
  FinancialIQResult,
  OverviewMetrics,
} from "./dashboardEngine";

export interface FinNudge {
  id: string;
  badge: string;
  headline: string;
  suggestion: string;
  askPrompt: string;
  tone?: "calm" | "watch" | "positive";
}

export type FinActionEventType =
  | "add_expense"
  | "delete_expense"
  | "add_income"
  | "add_budget"
  | "update_allowance"
  | "contribute_goal"
  | "create_goal"
  | "delete_goal"
  | "wallet_deposit"
  | "wallet_move"
  | "sip_allocate"
  | "choice_check"
  | "toggle_demo";

export interface FinActionEvent {
  type: FinActionEventType;
  label: string;
  amount?: number;
  categoryName?: string;
}

export interface FinHoverContext {
  targetId: string;
  targetTitle: string;
  state: DashboardState;
  overview: OverviewMetrics;
  categories: CategorySpendRow[];
  iq: FinancialIQResult;
  extraValue?: number;
  extraLabel?: string;
}

/**
 * Generates an instant, rupee-grounded contextual observation whenever the user
 * enters a dashboard tab/page.
 */
export function buildPageFinNudge(
  tab: DashboardTab,
  state: DashboardState,
  overview: OverviewMetrics,
  categories: CategorySpendRow[],
  iq: FinancialIQResult,
): FinNudge {
  const topCat = [...categories].sort((a, b) => b.spent - a.spent)[0];
  const overCats = categories.filter((c) => c.status === "Over");
  const activeGoal = state.goals.find((g) => g.saved < g.target) ?? state.goals[0];

  switch (tab) {
    case "dashboard": {
      if (overCats.length > 0) {
        const first = overCats[0];
        const overBy = Math.max(0, first.spent - first.budget.limit);
        return {
          id: `page-dashboard-${first.budget.id}`,
          badge: "FIN · OVERVIEW WATCH",
          headline: `${first.budget.name} crossed its cap by ${formatINR(overBy)}.`,
          suggestion: `Keep remaining spends within ${formatINR(overview.dailySafeSpend)}/day to protect your ${formatINR(overview.savings)} monthly cushion.`,
          askPrompt: `How do I recover my ${first.budget.name} budget this month?`,
          tone: "watch",
        };
      }
      return {
        id: "page-dashboard",
        badge: "FIN · LIVE OVERVIEW",
        headline: `Keeping ${overview.savingsRatePct}% (${formatINR(overview.savings)}) with ${overview.daysLeft}d left — IQ is ${iq.score}/100.`,
        suggestion:
          topCat && topCat.spent > 0
            ? `${topCat.budget.name} leads your spend (${formatINR(topCat.spent)}). Hover any card for FIN’s instant take.`
            : "Hover over any metric or chart and FIN will pop in with a sharp rupee tip.",
        askPrompt: "Give me 2 smart moves on my overview numbers right now.",
        tone: "positive",
      };
    }

    case "analytics":
    case "reports": {
      const weeklyTotal = state.expenses.slice(0, 7).reduce((s, e) => s + e.amount, 0);
      return {
        id: `page-${tab}`,
        badge: tab === "reports" ? "FIN · REPORT BRIEF" : "FIN · TREND RADAR",
        headline:
          topCat && overview.monthlyExpense > 0
            ? `${topCat.budget.name} drives ${Math.round((topCat.spent / Math.max(1, overview.monthlyExpense)) * 100)}% of your ${formatINR(overview.monthlyExpense)} monthly outflow.`
            : `Recent activity totals ${formatINR(weeklyTotal)} — hover bars to spot spike days.`,
        suggestion:
          overview.budgetHealthLabel === "Healthy"
            ? "Cap discipline is solid. Trimming your top category by 10% frees extra cash for goals."
            : `Trimming ${topCat?.budget.name ?? "top"} orders this week brings Budget Health back under 75%.`,
        askPrompt: `Analyse my ${topCat?.budget.name ?? "spending"} trend and find hidden leaks.`,
        tone: overCats.length > 0 ? "watch" : "calm",
      };
    }

    case "wallet": {
      const totalLiquid =
        state.wallet.available + state.wallet.savings + state.wallet.investment + state.wallet.goalsReserve;
      const availShare = totalLiquid > 0 ? Math.round((state.wallet.available / totalLiquid) * 100) : 0;
      const suggestedSweep = Math.max(500, Math.round((state.wallet.available * 0.25) / 100) * 100);
      return {
        id: "page-wallet",
        badge: "FIN · WALLET GUARD",
        headline: `${availShare}% (${formatINR(state.wallet.available)}) is sitting idle in Available cash.`,
        suggestion:
          state.wallet.available >= 3000
            ? `Sweep ${formatINR(suggestedSweep)} into Savings or SIP Investments so it doesn't leak casually.`
            : state.wallet.pinHash
              ? "Wallet PIN lock is active — hover any bucket to check your liquidity mix."
              : "Set up your 4-digit Wallet PIN so Savings & Investment buckets stay shielded.",
        askPrompt: `Should I move ${formatINR(suggestedSweep)} from Available to Savings right now?`,
        tone: state.wallet.available >= 4000 ? "watch" : "positive",
      };
    }

    case "finances": {
      if (activeGoal) {
        const remainingGoal = Math.max(0, activeGoal.target - activeGoal.saved);
        const monthlyTip = Math.min(remainingGoal, Math.max(500, Math.round(overview.dailySafeSpend * 2)));
        return {
          id: `page-finances-${activeGoal.id}`,
          badge: "FIN · GOALS & SIP",
          headline: `"${activeGoal.title}" needs ${formatINR(remainingGoal)} more to hit 100%.`,
          suggestion: `Redirecting ${formatINR(monthlyTip)}/mo from your ${formatINR(overview.dailySafeSpend)}/day headroom speeds this vault up cleanly.`,
          askPrompt: `Build a fast rupee plan to finish my "${activeGoal.title}" goal.`,
          tone: "calm",
        };
      }
      return {
        id: "page-finances",
        badge: "FIN · GOALS & SIP",
        headline: `Your SIP compounding base is ${formatINR(state.wallet.investment)}.`,
        suggestion: "Run a quick Choice Check before big spends or test a 5-year SIP uplift.",
        askPrompt: "How much should I allocate to SIP vs goals this month?",
        tone: "positive",
      };
    }

    case "profile": {
      const pillarList = [
        { label: "Spending discipline", value: iq.pillars.spendingDiscipline },
        { label: "Savings consistency", value: iq.pillars.savingsConsistency },
        { label: "Budget health", value: iq.pillars.budgetHealth },
        { label: "Spending stability", value: iq.pillars.spendingStability },
        { label: "Goal momentum", value: iq.pillars.goalMomentum },
      ];
      const lowestPillar = [...pillarList].sort((a, b) => a.value - b.value)[0];
      return {
        id: "page-profile",
        badge: "FIN · PROFILE COACH",
        headline: `IQ ${iq.score}/100 (${iq.riskLevel} risk) · Lowest pillar: ${lowestPillar.label} (${lowestPillar.value}%).`,
        suggestion:
          state.wallet.pinHash
            ? "Profile security looks strong. Boost your lowest pillar by funding one goal vault."
            : "Enable your 4-digit Wallet PIN below to unlock the Fortress security milestone.",
        askPrompt: `How do I lift my ${lowestPillar.label} score above 90?`,
        tone: "calm",
      };
    }
  }
}

/**
 * Generates an instant contextual reaction whenever the user triggers an action
 * (logs an expense, moves wallet cash, funds a goal, edits pool, etc.).
 */
export function buildActionFinNudge(
  event: FinActionEvent,
  state: DashboardState,
  overview: OverviewMetrics,
  categories: CategorySpendRow[],
): FinNudge {
  const amtText = event.amount ? formatINR(event.amount) : "";
  const catRow = event.categoryName
    ? categories.find((c) => c.budget.name === event.categoryName || c.budget.id === event.categoryName)
    : undefined;

  switch (event.type) {
    case "add_expense": {
      if (catRow && catRow.status === "Over") {
        return {
          id: `act-${Date.now()}`,
          badge: "FIN · SPEND ALERT",
          headline: `${event.label} (${amtText}) pushed ${catRow.budget.name} over its ${formatINR(catRow.budget.limit)} cap!`,
          suggestion: `New safe daily pace is ${formatINR(overview.dailySafeSpend)}/day for the next ${overview.daysLeft} days.`,
          askPrompt: `I just logged ${amtText} on ${catRow.budget.name}. Help me rebalance this week.`,
          tone: "watch",
        };
      }
      return {
        id: `act-${Date.now()}`,
        badge: "FIN · JUST LOGGED",
        headline: `Tracked ${amtText} for "${event.label}" — balance is now ${formatINR(overview.totalBalance)}.`,
        suggestion: catRow
          ? `${catRow.budget.name} still has ${formatINR(Math.max(0, catRow.left))} headroom. Daily pace sits at ${formatINR(overview.dailySafeSpend)}/day.`
          : `Daily safe spend updated to ${formatINR(overview.dailySafeSpend)}/day (${overview.daysLeft}d left).`,
        askPrompt: `Was my ${amtText} spend on ${event.label} within safe pace?`,
        tone: "calm",
      };
    }

    case "delete_expense":
      return {
        id: `act-${Date.now()}`,
        badge: "FIN · LEDGER ADJUSTED",
        headline: `Removed "${event.label}" (${amtText}) — reclaimed balance is ${formatINR(overview.totalBalance)}.`,
        suggestion: `Your safe daily spend just improved to ${formatINR(overview.dailySafeSpend)}/day.`,
        askPrompt: "What does my updated budget look like after removing that expense?",
        tone: "positive",
      };

    case "add_income":
    case "update_allowance":
      return {
        id: `act-${Date.now()}`,
        badge: "FIN · POOL UPDATED",
        headline: `Monthly pool updated (${formatINR(overview.totalIncome)} total income · ${formatINR(overview.dailySafeSpend)}/day safe pace).`,
        suggestion: "Consider parking 20% of fresh inflow straight into Savings before recurring spends eat it.",
        askPrompt: `Move ${formatINR(Math.max(500, Math.round((event.amount ?? 2000) * 0.25)))} from available to savings`,
        tone: "positive",
      };

    case "contribute_goal":
      return {
        id: `act-${Date.now()}`,
        badge: "FIN · GOAL MOMENTUM",
        headline: `Moved ${amtText} into "${event.label}"! Your Goal Momentum pillar just got stronger.`,
        suggestion: `Available wallet cash is ${formatINR(state.wallet.available)} — steady small boosts beat rare lump sums.`,
        askPrompt: `When will I finish "${event.label}" at this pace?`,
        tone: "positive",
      };

    case "create_goal":
      return {
        id: `act-${Date.now()}`,
        badge: "FIN · NEW VAULT",
        headline: `Created "${event.label}" target (${amtText}). Locking a weekly micro-transfer keeps it effortless.`,
        suggestion: "Try funding ₹500 today so the streak starts immediately.",
        askPrompt: `Create a monthly savings plan for my "${event.label}" goal (${amtText}).`,
        tone: "positive",
      };

    case "wallet_deposit":
    case "wallet_move":
      return {
        id: `act-${Date.now()}`,
        badge: "FIN · WALLET SHIFT",
        headline: `${event.label} (${amtText}) completed. Available: ${formatINR(state.wallet.available)} · Saved: ${formatINR(state.wallet.savings)}.`,
        suggestion: "Keep Available lean (under 25% of total cash) to curb impulse UPI taps.",
        askPrompt: "Check if my wallet bucket split is balanced right now.",
        tone: "positive",
      };

    case "sip_allocate":
      return {
        id: `act-${Date.now()}`,
        badge: "FIN · SIP ALLOCATED",
        headline: `Deployed ${amtText} into long-term SIP investments (total ${formatINR(state.wallet.investment)}).`,
        suggestion: "Compounding works best when untouched — great move for Financial IQ stability.",
        askPrompt: `Project how my ${formatINR(state.wallet.investment)} investment grows over 5 years.`,
        tone: "positive",
      };

    case "choice_check":
      return {
        id: `act-${Date.now()}`,
        badge: "FIN · CHOICE VERDICT",
        headline: `Recorded decision on "${event.label}" (${amtText}). Balance stays ${formatINR(overview.totalBalance)}.`,
        suggestion: "Checking before paying keeps budget surprises near zero.",
        askPrompt: `Review how "${event.label}" impacts my month-end surplus.`,
        tone: "calm",
      };

    case "add_budget":
      return {
        id: `act-${Date.now()}`,
        badge: "FIN · NEW CAP",
        headline: `Added "${event.label}" ceiling (${amtText}/mo).`,
        suggestion: "Caps give every rupee a boundary before the month slips.",
        askPrompt: "Is my category budget split balanced against my monthly pool?",
        tone: "positive",
      };

    case "delete_goal":
    case "toggle_demo":
      return {
        id: `act-${Date.now()}`,
        badge: "FIN · UPDATED",
        headline: `${event.label} — watching ${formatINR(overview.totalBalance)} remaining across ${categories.length} caps.`,
        suggestion: "Hover any card or chart to hear FIN's quick rupee take.",
        askPrompt: "Summarise this view in 2 sharp bullet points.",
        tone: "calm",
      };
  }
}

/**
 * Generates targeted micro-insight when the user hovers any specific dashboard
 * card, KPI, chart, category budget, wallet bucket, or goal vault.
 */
export function buildHoverFinNudge(ctx: FinHoverContext): FinNudge {
  const { targetId, targetTitle, state, overview, categories, iq, extraValue, extraLabel } = ctx;
  const topCat = [...categories].sort((a, b) => b.spent - a.spent)[0];
  const pillarList = [
    { label: "Spending discipline", value: iq.pillars.spendingDiscipline },
    { label: "Savings consistency", value: iq.pillars.savingsConsistency },
    { label: "Budget health", value: iq.pillars.budgetHealth },
    { label: "Spending stability", value: iq.pillars.spendingStability },
    { label: "Goal momentum", value: iq.pillars.goalMomentum },
  ];
  const lowestPillar = [...pillarList].sort((a, b) => a.value - b.value)[0];

  if (targetId === "kpi-balance") {
    return {
      id: targetId,
      badge: "FIN · PACE CHECK",
      headline: `${formatINR(overview.dailySafeSpend)}/day keeps you stress-free for ${overview.daysLeft}d.`,
      suggestion:
        overview.totalBalance < 2000
          ? "Running tight — hold non-essential food & travel spends until reset."
          : "Healthy buffer. Auto-saving 10% locks in a surplus before month-end.",
      askPrompt: `How can I stretch ${formatINR(overview.totalBalance)} safely for ${overview.daysLeft} days?`,
      tone: overview.totalBalance < 2000 ? "watch" : "positive",
    };
  }

  if (targetId === "kpi-expense") {
    return {
      id: targetId,
      badge: "FIN · OUTFLOW SCAN",
      headline: `${overview.expenseOfIncomePct}% of monthly income used so far.`,
      suggestion: topCat
        ? `${topCat.budget.name} is your largest slice at ${formatINR(topCat.spent)}.`
        : "Log your next receipt to track daily velocity.",
      askPrompt: "Where are my highest-frequency small expenses going?",
      tone: overview.expenseOfIncomePct > 75 ? "watch" : "calm",
    };
  }

  if (targetId === "kpi-savings") {
    return {
      id: targetId,
      badge: "FIN · SURPLUS TIP",
      headline: `${overview.savingsRatePct}% (${formatINR(overview.savings)}) kept unspent.`,
      suggestion:
        state.wallet.available > 2500
          ? "Move ₹1,500 into your Savings or Goal Reserve so it stays protected."
          : "Strong retention! Consistency lifts your Financial IQ faster than income size.",
      askPrompt: "Suggest the smartest split for my current savings.",
      tone: "positive",
    };
  }

  if (targetId === "kpi-iq") {
    return {
      id: targetId,
      badge: "FIN · IQ BOOSTER",
      headline: `Weakest pillar: ${lowestPillar.label} (${lowestPillar.value}/100).`,
      suggestion: "Staying under all category caps + contributing ₹500 to a goal lifts your score fastest.",
      askPrompt: `Give me 3 concrete steps to lift my IQ from ${iq.score} to 95.`,
      tone: iq.score >= 75 ? "positive" : "watch",
    };
  }

  if (targetId === "chart-cashflow") {
    return {
      id: targetId,
      badge: "FIN · B&W CASHFLOW READ",
      headline: `Current keep ratio: ${overview.savingsRatePct}% saved vs ${overview.expenseOfIncomePct}% spent.`,
      suggestion: "Compare black Spend bars against white Save bars — keep Save taller each month.",
      askPrompt: "Compare my last 6 months of Spend vs Save and spot my best habit.",
      tone: "calm",
    };
  }

  if (targetId === "card-budget-health") {
    return {
      id: targetId,
      badge: "FIN · CEILING GUARD",
      headline: `Budget ceiling is ${overview.budgetUsedPct}% used (${overview.budgetHealthLabel}).`,
      suggestion:
        overview.budgetHealthLabel === "Healthy"
          ? "Right on track! You have comfortable headroom across caps."
          : "Slow discretionary taps for 3 days to cool your 7-day daily average.",
      askPrompt: "Which category cap needs tightening most right now?",
      tone: overview.budgetHealthLabel === "Healthy" ? "positive" : "watch",
    };
  }

  if (targetId === "card-pie-breakdown" || targetId === "card-category-share") {
    return {
      id: targetId,
      badge: "FIN · SLICE CHECK",
      headline: topCat
        ? `${topCat.budget.name} holds ${formatINR(topCat.spent)} (${Math.round((topCat.spent / Math.max(1, overview.monthlyExpense)) * 100)}% of spend).`
        : "Log a few spends to inspect category concentration.",
      suggestion: "Check whether your top 2 slices exceed 65% of outflow — that's your fastest trim lever.",
      askPrompt: `Break down my ${topCat?.budget.name ?? "category"} spending vs last week.`,
      tone: "calm",
    };
  }

  if (targetId === "card-recent-activity") {
    const latest = state.expenses[0];
    return {
      id: targetId,
      badge: "FIN · RECEIPT RADAR",
      headline: latest
        ? `Latest tap: ${latest.title} (${formatINR(latest.amount)} via ${latest.paymentMode}).`
        : "No spends logged yet this month.",
      suggestion: "Spot repeat small UPI spends? Flagging two weekly habits saves ₹1,000+/mo cleanly.",
      askPrompt: "Find patterns in my recent transactions and suggest one cut.",
      tone: "calm",
    };
  }

  if (
    targetId === "chart-analytics-trend" ||
    targetId === "chart-weekly-pulse" ||
    targetId === "chart-six-month" ||
    targetId === "card-spent-vs-budget"
  ) {
    return {
      id: targetId,
      badge: "FIN · BAR PATTERN",
      headline: `Inspecting ${targetTitle} across your real rupee ledger.`,
      suggestion: "Scan the tallest black bars first — curbing one peak day lifts weekly savings fast.",
      askPrompt: `Explain the biggest spike in ${targetTitle} and how to smooth it.`,
      tone: "calm",
    };
  }

  if (targetId === "card-payment-channels" || targetId === "card-day-heatmap") {
    return {
      id: targetId,
      badge: "FIN · HABIT PULSE",
      headline: `${targetTitle} reveals when and how rupees leave fastest.`,
      suggestion: "Shifting recurring UPI taps onto a weekly allowance envelope slows impulse buys.",
      askPrompt: `What hidden habit do you see in my ${targetTitle}?`,
      tone: "calm",
    };
  }

  if (targetId === "card-choice-check") {
    return {
      id: targetId,
      badge: "FIN · PAUSE CHECK",
      headline: `You have ${formatINR(overview.totalBalance)} room before today's purchase decision.`,
      suggestion: "Choosing Wait 15d or 3-month split keeps your category caps green.",
      askPrompt: "Help me decide if I can afford a ₹5,000 upgrade this month.",
      tone: "calm",
    };
  }

  if (targetId === "card-sip-simulator") {
    return {
      id: targetId,
      badge: "FIN · COMPOUNDING EDGE",
      headline: `${formatINR(state.wallet.investment)} already compounding in your SIP bucket.`,
      suggestion: "Adding even ₹500/month consistently beats waiting for a big lump sum.",
      askPrompt: "Compare ₹1,500/mo vs ₹3,000/mo SIP outcomes over 5 years for me.",
      tone: "positive",
    };
  }

  if (targetId.startsWith("cat-")) {
    const rem = extraValue ?? 0;
    return {
      id: targetId,
      badge: "FIN · CAP HEADROOM",
      headline: `${targetTitle}: ${extraLabel ?? `${formatINR(rem)} left`}.`,
      suggestion:
        rem <= 0
          ? "Cap reached — pause this category or borrow headroom from Other."
          : "Keep under 80% of this cap until the final week of the cycle.",
      askPrompt: `How should I pace my ${targetTitle} spending for the rest of the month?`,
      tone: rem <= 0 ? "watch" : "calm",
    };
  }

  if (targetId.startsWith("bucket-")) {
    const amt = extraValue ?? 0;
    return {
      id: targetId,
      badge: "FIN · BUCKET ADVICE",
      headline: `${targetTitle}: ${formatINR(amt)} currently parked here.`,
      suggestion:
        targetId === "bucket-available" && amt > 2500
          ? "Sweep ₹1,000+ to Savings or SIP so idle spending cash shrinks safely."
          : "Balanced bucket — keep transfers intentional and PIN-protected.",
      askPrompt: `How should I optimize my ${targetTitle} (${formatINR(amt)}) right now?`,
      tone: "calm",
    };
  }

  if (targetId.startsWith("goal-")) {
    const rem = extraValue ?? 0;
    return {
      id: targetId,
      badge: "FIN · VAULT PROJECTION",
      headline: `${targetTitle}: ${formatINR(rem)} left (${extraLabel ?? "active vault"}).`,
      suggestion: rem === 0 ? "Goal funded! Celebrate or roll surplus into SIP." : "Even a ₹500 boost today cuts weeks off the timeline.",
      askPrompt: `Calculate the fastest way to complete "${targetTitle}".`,
      tone: rem === 0 ? "positive" : "calm",
    };
  }

  return {
    id: targetId,
    badge: "FIN · INSTANT TAKE",
    headline: `Checking ${targetTitle} against your ${formatINR(overview.totalBalance)} balance.`,
    suggestion: `Safe pace stays ${formatINR(overview.dailySafeSpend)}/day across ${overview.daysLeft}d left.`,
    askPrompt: `Tell me what matters most about ${targetTitle} right now.`,
    tone: "calm",
  };
}

export interface FinSmartAction {
  id: string;
  tag: string;
  title: string;
  prompt: string;
}

export function buildFinSmartActions({
  iqScore,
  idleCash,
  tightestCategoryName,
}: {
  iqScore: number;
  idleCash: number;
  tightestCategoryName?: string;
}): FinSmartAction[] {
  const safeIq = Math.max(1, Math.min(99, Math.round(iqScore)));
  const nextIq = Math.min(100, safeIq + 1);
  const roundedIdle = Math.max(0, Math.round(idleCash));
  const idleLabel = roundedIdle >= 500 ? `${formatINR(roundedIdle)} idle cash` : "my current savings";

  return [
    {
      id: "smart-iq",
      tag: "IQ",
      title: `Lift my Financial IQ from ${safeIq} to ${nextIq}`,
      prompt: `Lift my Financial IQ from ${safeIq} to ${nextIq}`,
    },
    {
      id: "smart-cash",
      tag: "CASH",
      title: `Suggest the smartest split for ${idleLabel}`,
      prompt: `Suggest the smartest split for ${idleLabel}`,
    },
    {
      id: "smart-trend",
      tag: "TREND",
      title: "Compare my last 6 months of Spend vs Save",
      prompt: "Compare my last 6 months of Spend vs Save",
    },
    {
      id: "smart-caps",
      tag: "CAPS",
      title: tightestCategoryName
        ? `Tighten my ${tightestCategoryName} cap or hold pace?`
        : "Which category cap needs tightening most?",
      prompt: tightestCategoryName
        ? `Should I tighten my ${tightestCategoryName} cap or hold my current pace?`
        : "Which category cap needs tightening most?",
    },
  ];
}

export interface FinBarPresentation {
  isHighlighted: boolean;
  isAnimated: boolean;
  contextLabel: string;
}

export function resolveFinBarPresentation({
  speaking,
  focused,
  hoveredTitle,
  hoveredPhase,
}: {
  speaking: boolean;
  focused: boolean;
  hoveredTitle?: string;
  hoveredPhase?: "logo" | "loading" | "ready";
}): FinBarPresentation {
  if (hoveredTitle && hoveredPhase) {
    return {
      isHighlighted: true,
      isAnimated: hoveredPhase === "loading" || speaking,
      contextLabel: `FIN · ${hoveredTitle}`,
    };
  }
  if (focused || speaking) {
    return {
      isHighlighted: true,
      isAnimated: speaking,
      contextLabel: speaking ? "FIN · Listening" : "FIN · Live Ledger",
    };
  }
  return {
    isHighlighted: false,
    isAnimated: false,
    contextLabel: "FIN · Live Ledger",
  };
}

export function buildLocalLedgerChatReply({
  question,
  overview,
  categories,
  iq,
  idleCash,
}: {
  question: string;
  overview: OverviewMetrics;
  categories: CategorySpendRow[];
  iq: FinancialIQResult;
  idleCash: number;
}): {
  reply: string;
  suggestedAction: { type: string; label: string; amount?: number; title?: string } | null;
} {
  const q = question.toLowerCase();
  const topCat = [...categories].sort((a, b) => b.spent - a.spent)[0];
  const tightest = [...categories].sort((a, b) => b.usedPct - a.usedPct)[0];
  const roundedIdle = Math.max(0, Math.round(idleCash));

  if (/split|idle|sweep|available|cash|allocation/.test(q) && roundedIdle >= 500) {
    const sipPart = Math.round((roundedIdle * 0.6) / 50) * 50;
    const emgPart = roundedIdle - sipPart;
    return {
      reply: `You have ${formatINR(roundedIdle)} idle in Available. A balanced move is ${formatINR(sipPart)} toward SIP Investments and ${formatINR(emgPart)} into your emergency Savings bucket so impulse UPI taps stay capped.`,
      suggestedAction: {
        type: "move_to_savings",
        label: "Move to Savings",
        amount: Math.max(500, emgPart),
      },
    };
  }

  if (/iq|score|pillar|lift/.test(q)) {
    const weakest = [
      { name: "Spending discipline", val: iq.pillars.spendingDiscipline },
      { name: "Savings consistency", val: iq.pillars.savingsConsistency },
      { name: "Budget health", val: iq.pillars.budgetHealth },
      { name: "Spending stability", val: iq.pillars.spendingStability },
      { name: "Goal momentum", val: iq.pillars.goalMomentum },
    ].sort((a, b) => a.val - b.val)[0];

    return {
      reply: `Your Financial IQ stands at ${iq.score}/100 (${iq.riskLevel} risk). Lifting your lowest pillar — ${weakest.name} at ${weakest.val}/100 — via a small ₹500 goal contribution or staying under category caps moves you toward ${Math.min(100, iq.score + 1)}/100.`,
      suggestedAction: null,
    };
  }

  if (/cap|budget|tight|overspend|category/.test(q) && tightest) {
    return {
      reply: `${tightest.budget.name} is your tightest cap at ${Math.round(tightest.usedPct)}% (${formatINR(tightest.spent)} of ${formatINR(tightest.budget.limit)}). Holding discretionary taps to ${formatINR(overview.dailySafeSpend)}/day protects your ${formatINR(overview.savings)} monthly surplus.`,
      suggestedAction: null,
    };
  }

  return {
    reply: `You're keeping ${overview.savingsRatePct}% (${formatINR(overview.savings)}) with ${overview.daysLeft}d left and a safe pace of ${formatINR(overview.dailySafeSpend)}/day.${topCat ? ` ${topCat.budget.name} is currently your top outlay at ${formatINR(topCat.spent)}.` : ""}`,
    suggestedAction: null,
  };
}

