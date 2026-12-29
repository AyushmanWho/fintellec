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
          headline: `${first.budget.name} went over its limit by ${formatINR(overBy)}.`,
          suggestion: `Keep spending under ${formatINR(overview.dailySafeSpend)}/day to protect your ${formatINR(overview.savings)} monthly savings.`,
          askPrompt: `How do I get my ${first.budget.name} budget back on track this month?`,
          tone: "watch",
        };
      }
      return {
        id: "page-dashboard",
        badge: "FIN · LIVE OVERVIEW",
        headline: `Saving ${overview.savingsRatePct}% (${formatINR(overview.savings)}) with ${overview.daysLeft}d left — Money Score is ${iq.score}/100.`,
        suggestion:
          topCat && topCat.spent > 0
            ? `${topCat.budget.name} is your top spend (${formatINR(topCat.spent)}). Hover any card for a quick tip from FIN.`
            : "Hover over any card or chart to get a quick money tip from FIN.",
        askPrompt: "Give me 2 smart tips on my money numbers right now.",
        tone: "positive",
      };
    }

    case "analytics":
    case "reports": {
      const weeklyTotal = state.expenses.slice(0, 7).reduce((s, e) => s + e.amount, 0);
      return {
        id: `page-${tab}`,
        badge: tab === "reports" ? "FIN · REPORT BRIEF" : "FIN · SPEND TRENDS",
        headline:
          topCat && overview.monthlyExpense > 0
            ? `${topCat.budget.name} makes up ${Math.round((topCat.spent / Math.max(1, overview.monthlyExpense)) * 100)}% of your ${formatINR(overview.monthlyExpense)} monthly spending.`
            : `Recent spending totals ${formatINR(weeklyTotal)} — hover bars to check busy days.`,
        suggestion:
          overview.budgetHealthLabel === "Healthy"
            ? "Your budgets are on track. Cutting your top category by 10% frees extra money for goals."
            : `Cutting back on ${topCat?.budget.name ?? "top"} spending this week keeps your budget under 75%.`,
        askPrompt: `Check my ${topCat?.budget.name ?? "spending"} trend and show where I can save.`,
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
        headline: `${availShare}% (${formatINR(state.wallet.available)}) is sitting in Ready to Spend.`,
        suggestion:
          state.wallet.available >= 3000
            ? `Move ${formatINR(suggestedSweep)} into Savings or Investments so you don't spend it casually.`
            : state.wallet.pinHash
              ? "Wallet PIN lock is on — hover any card to see how your money is split."
              : "Set a 4-digit Wallet PIN so your Savings and Investments stay protected.",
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
          badge: "FIN · GOALS & INVESTING",
          headline: `"${activeGoal.title}" needs ${formatINR(remainingGoal)} more to reach 100%.`,
          suggestion: `Saving ${formatINR(monthlyTip)}/mo from your ${formatINR(overview.dailySafeSpend)}/day budget helps you finish faster.`,
          askPrompt: `Make a simple savings plan to finish my "${activeGoal.title}" goal.`,
          tone: "calm",
        };
      }
      return {
        id: "page-finances",
        badge: "FIN · GOALS & INVESTING",
        headline: `Your total invested amount is ${formatINR(state.wallet.investment)}.`,
        suggestion: "Run a quick check before big buys or see how your savings can grow over 5 years.",
        askPrompt: "How much should I put into investments vs. goals this month?",
        tone: "positive",
      };
    }

    case "profile": {
      const pillarList = [
        { label: "Spending control", value: iq.pillars.spendingDiscipline },
        { label: "Regular saving", value: iq.pillars.savingsConsistency },
        { label: "Budget control", value: iq.pillars.budgetHealth },
        { label: "Steady spending", value: iq.pillars.spendingStability },
        { label: "Goal progress", value: iq.pillars.goalMomentum },
      ];
      const lowestPillar = [...pillarList].sort((a, b) => a.value - b.value)[0];
      return {
        id: "page-profile",
        badge: "FIN · PROFILE COACH",
        headline: `Money Score ${iq.score}/100 (${iq.riskLevel} risk) · Focus area: ${lowestPillar.label} (${lowestPillar.value}%).`,
        suggestion:
          state.wallet.pinHash
            ? "Account protection looks great. Raise your lowest score by adding a little to any goal."
            : "Turn on a 4-digit Wallet PIN below to lock transfers and unlock the PIN Lock badge.",
        askPrompt: `How do I raise my ${lowestPillar.label} score above 90?`,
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
          headline: `${event.label} (${amtText}) pushed ${catRow.budget.name} over its ${formatINR(catRow.budget.limit)} limit!`,
          suggestion: `Your safe daily limit is now ${formatINR(overview.dailySafeSpend)}/day for the next ${overview.daysLeft} days.`,
          askPrompt: `I just spent ${amtText} on ${catRow.budget.name}. Help me stay on budget this week.`,
          tone: "watch",
        };
      }
      return {
        id: `act-${Date.now()}`,
        badge: "FIN · JUST ADDED",
        headline: `Saved ${amtText} for "${event.label}" — balance left is ${formatINR(overview.totalBalance)}.`,
        suggestion: catRow
          ? `${catRow.budget.name} still has ${formatINR(Math.max(0, catRow.left))} left. Daily limit is ${formatINR(overview.dailySafeSpend)}/day.`
          : `Safe daily limit updated to ${formatINR(overview.dailySafeSpend)}/day (${overview.daysLeft}d left).`,
        askPrompt: `Was spending ${amtText} on ${event.label} within my daily limit?`,
        tone: "calm",
      };
    }

    case "delete_expense":
      return {
        id: `act-${Date.now()}`,
        badge: "FIN · UPDATED",
        headline: `Removed "${event.label}" (${amtText}) — balance left is now ${formatINR(overview.totalBalance)}.`,
        suggestion: `Your safe daily limit just increased to ${formatINR(overview.dailySafeSpend)}/day.`,
        askPrompt: "How does my budget look after removing that expense?",
        tone: "positive",
      };

    case "add_income":
    case "update_allowance":
      return {
        id: `act-${Date.now()}`,
        badge: "FIN · BUDGET UPDATED",
        headline: `Monthly budget updated (${formatINR(overview.totalIncome)} total income · ${formatINR(overview.dailySafeSpend)}/day safe limit).`,
        suggestion: "Try saving 20% of new income right away before daily expenses use it up.",
        askPrompt: `Move ${formatINR(Math.max(500, Math.round((event.amount ?? 2000) * 0.25)))} from available to savings`,
        tone: "positive",
      };

    case "contribute_goal":
      return {
        id: `act-${Date.now()}`,
        badge: "FIN · GOAL PROGRESS",
        headline: `Moved ${amtText} into "${event.label}"! You're getting closer to your goal.`,
        suggestion: `Available wallet balance is ${formatINR(state.wallet.available)} — small regular deposits add up fast.`,
        askPrompt: `When will I finish "${event.label}" at this rate?`,
        tone: "positive",
      };

    case "create_goal":
      return {
        id: `act-${Date.now()}`,
        badge: "FIN · NEW GOAL",
        headline: `Created "${event.label}" goal (${amtText}). Adding a small amount each week keeps it easy.`,
        suggestion: "Try adding ₹500 today to get a head start.",
        askPrompt: `Make a monthly savings plan for my "${event.label}" goal (${amtText}).`,
        tone: "positive",
      };

    case "wallet_deposit":
    case "wallet_move":
      return {
        id: `act-${Date.now()}`,
        badge: "FIN · WALLET UPDATED",
        headline: `${event.label} (${amtText}) done. Ready to spend: ${formatINR(state.wallet.available)} · Saved: ${formatINR(state.wallet.savings)}.`,
        suggestion: "Keep Ready to Spend under 25% of your total money to avoid impulse spending.",
        askPrompt: "Is my wallet split balanced right now?",
        tone: "positive",
      };

    case "sip_allocate":
      return {
        id: `act-${Date.now()}`,
        badge: "FIN · INVESTED",
        headline: `Added ${amtText} to long-term investments (total ${formatINR(state.wallet.investment)}).`,
        suggestion: "Keeping investments untouched helps your money grow steadily over time.",
        askPrompt: `Show how my ${formatINR(state.wallet.investment)} investment can grow over 5 years.`,
        tone: "positive",
      };

    case "choice_check":
      return {
        id: `act-${Date.now()}`,
        badge: "FIN · SPEND CHECK",
        headline: `Saved choice for "${event.label}" (${amtText}). Balance stays ${formatINR(overview.totalBalance)}.`,
        suggestion: "Checking before you buy helps prevent end-of-month surprises.",
        askPrompt: `How does "${event.label}" affect my savings this month?`,
        tone: "calm",
      };

    case "add_budget":
      return {
        id: `act-${Date.now()}`,
        badge: "FIN · NEW BUDGET",
        headline: `Added "${event.label}" budget (${amtText}/mo).`,
        suggestion: "Clear category limits make it easy to track every rupee.",
        askPrompt: "Are my category budgets balanced for my monthly income?",
        tone: "positive",
      };

    case "delete_goal":
    case "toggle_demo":
      return {
        id: `act-${Date.now()}`,
        badge: "FIN · UPDATED",
        headline: `${event.label} — tracking ${formatINR(overview.totalBalance)} left across ${categories.length} budgets.`,
        suggestion: "Hover any card or chart for a quick money tip from FIN.",
        askPrompt: "Summarise my finances in 2 simple points.",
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
    { label: "Spending control", value: iq.pillars.spendingDiscipline },
    { label: "Regular saving", value: iq.pillars.savingsConsistency },
    { label: "Budget control", value: iq.pillars.budgetHealth },
    { label: "Steady spending", value: iq.pillars.spendingStability },
    { label: "Goal progress", value: iq.pillars.goalMomentum },
  ];
  const lowestPillar = [...pillarList].sort((a, b) => a.value - b.value)[0];

  if (targetId === "kpi-balance") {
    return {
      id: targetId,
      badge: "FIN · DAILY LIMIT",
      headline: `${formatINR(overview.dailySafeSpend)}/day keeps you comfortable for ${overview.daysLeft}d.`,
      suggestion:
        overview.totalBalance < 2000
          ? "Running low — pause non-essential food and travel spends until your reset date."
          : "Looking good. Saving 10% now protects extra cash for month-end.",
      askPrompt: `How can I stretch ${formatINR(overview.totalBalance)} safely for ${overview.daysLeft} days?`,
      tone: overview.totalBalance < 2000 ? "watch" : "positive",
    };
  }

  if (targetId === "kpi-expense") {
    return {
      id: targetId,
      badge: "FIN · SPENDING CHECK",
      headline: `${overview.expenseOfIncomePct}% of your monthly income spent so far.`,
      suggestion: topCat
        ? `${topCat.budget.name} is your biggest spend at ${formatINR(topCat.spent)}.`
        : "Add your next expense to track daily spending.",
      askPrompt: "Where are my small frequent expenses going?",
      tone: overview.expenseOfIncomePct > 75 ? "watch" : "calm",
    };
  }

  if (targetId === "kpi-savings") {
    return {
      id: targetId,
      badge: "FIN · SAVINGS TIP",
      headline: `${overview.savingsRatePct}% (${formatINR(overview.savings)}) still saved.`,
      suggestion:
        state.wallet.available > 2500
          ? "Move ₹1,500 into your Savings or Goals so you don't spend it accidentally."
          : "Great saving! Saving regularly lifts your Money Score faster than income size.",
      askPrompt: "What's the best way to use my current savings?",
      tone: "positive",
    };
  }

  if (targetId === "kpi-iq") {
    return {
      id: targetId,
      badge: "FIN · SCORE BOOSTER",
      headline: `Focus area: ${lowestPillar.label} (${lowestPillar.value}/100).`,
      suggestion: "Staying under your budgets and adding ₹500 to a goal lifts your score fastest.",
      askPrompt: `Give me 3 simple steps to raise my Money Score from ${iq.score} to 95.`,
      tone: iq.score >= 75 ? "positive" : "watch",
    };
  }

  if (targetId === "chart-cashflow") {
    return {
      id: targetId,
      badge: "FIN · MONTHLY COMPARISON",
      headline: `Current split: ${overview.savingsRatePct}% saved vs. ${overview.expenseOfIncomePct}% spent.`,
      suggestion: "Compare dark Spend bars with light Save bars — aim to keep Save taller each month.",
      askPrompt: "Compare my last 6 months of spending vs. saving and show my best habit.",
      tone: "calm",
    };
  }

  if (targetId === "card-budget-health") {
    return {
      id: targetId,
      badge: "FIN · BUDGET CHECK",
      headline: `Monthly budget is ${overview.budgetUsedPct}% used (${overview.budgetHealthLabel}).`,
      suggestion:
        overview.budgetHealthLabel === "Healthy"
          ? "Right on track! You have plenty of room left across your budgets."
          : "Slow down optional spends for 3 days to bring your daily average down.",
      askPrompt: "Which category budget needs cutting back most right now?",
      tone: overview.budgetHealthLabel === "Healthy" ? "positive" : "watch",
    };
  }

  if (targetId === "card-pie-breakdown" || targetId === "card-category-share") {
    return {
      id: targetId,
      badge: "FIN · CATEGORY CHECK",
      headline: topCat
        ? `${topCat.budget.name} takes ${formatINR(topCat.spent)} (${Math.round((topCat.spent / Math.max(1, overview.monthlyExpense)) * 100)}% of spending).`
        : "Add a few expenses to see where your money goes.",
      suggestion: "If your top 2 categories take over 65% of spending, cutting there saves the most.",
      askPrompt: `Compare my ${topCat?.budget.name ?? "category"} spending with last week.`,
      tone: "calm",
    };
  }

  if (targetId === "card-recent-activity") {
    const latest = state.expenses[0];
    return {
      id: targetId,
      badge: "FIN · RECENT EXPENSES",
      headline: latest
        ? `Latest expense: ${latest.title} (${formatINR(latest.amount)} via ${latest.paymentMode}).`
        : "No expenses added yet this month.",
      suggestion: "Notice repeat small UPI spends? Cutting two weekly habits saves ₹1,000+/mo easily.",
      askPrompt: "Find patterns in my recent expenses and suggest one easy cut.",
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
      badge: "FIN · SPEND PATTERN",
      headline: `Checking ${targetTitle} from your recorded expenses.`,
      suggestion: "Check the tallest dark bars first — lowering one busy day boosts weekly savings.",
      askPrompt: `Explain the biggest spike in ${targetTitle} and how to lower it.`,
      tone: "calm",
    };
  }

  if (targetId === "card-payment-channels" || targetId === "card-day-heatmap") {
    return {
      id: targetId,
      badge: "FIN · SPENDING HABITS",
      headline: `${targetTitle} shows when and how you spend the most.`,
      suggestion: "Setting a weekly limit for quick UPI payments helps stop impulse buys.",
      askPrompt: `What pattern do you see in my ${targetTitle}?`,
      tone: "calm",
    };
  }

  if (targetId === "card-choice-check") {
    return {
      id: targetId,
      badge: "FIN · BEFORE YOU BUY",
      headline: `You have ${formatINR(overview.totalBalance)} left to spend before buying.`,
      suggestion: "Waiting 15 days or paying over 3 months keeps your category budgets safe.",
      askPrompt: "Can I afford a ₹5,000 purchase this month?",
      tone: "calm",
    };
  }

  if (targetId === "card-sip-simulator") {
    return {
      id: targetId,
      badge: "FIN · SAVINGS GROWTH",
      headline: `${formatINR(state.wallet.investment)} already growing in your investments.`,
      suggestion: "Investing a small amount every month beats waiting for a big one-time amount.",
      askPrompt: "Compare investing ₹1,500/mo vs ₹3,000/mo over 5 years.",
      tone: "positive",
    };
  }

  if (targetId.startsWith("cat-")) {
    const rem = extraValue ?? 0;
    return {
      id: targetId,
      badge: "FIN · BUDGET LEFT",
      headline: `${targetTitle}: ${extraLabel ?? `${formatINR(rem)} left`}.`,
      suggestion:
        rem <= 0
          ? "Limit reached — pause this category or shift budget from Other."
          : "Try to stay under 80% of this limit until the last week of the month.",
      askPrompt: `How should I pace my ${targetTitle} spending for the rest of the month?`,
      tone: rem <= 0 ? "watch" : "calm",
    };
  }

  if (targetId.startsWith("bucket-")) {
    const amt = extraValue ?? 0;
    return {
      id: targetId,
      badge: "FIN · WALLET TIP",
      headline: `${targetTitle}: ${formatINR(amt)} currently kept here.`,
      suggestion:
        targetId === "bucket-available" && amt > 2500
          ? "Move ₹1,000+ to Savings or Investments so extra cash isn't spent by mistake."
          : "Looking balanced — keep your transfers PIN-protected.",
      askPrompt: `How should I manage my ${targetTitle} (${formatINR(amt)}) right now?`,
      tone: "calm",
    };
  }

  if (targetId.startsWith("goal-")) {
    const rem = extraValue ?? 0;
    return {
      id: targetId,
      badge: "FIN · GOAL TARGET",
      headline: `${targetTitle}: ${formatINR(rem)} left (${extraLabel ?? "active goal"}).`,
      suggestion: rem === 0 ? "Goal reached! Start a new goal or move extra money to investments." : "Even adding ₹500 today helps you reach your goal weeks sooner.",
      askPrompt: `What's the fastest way to reach "${targetTitle}"?`,
      tone: rem === 0 ? "positive" : "calm",
    };
  }

  return {
    id: targetId,
    badge: "FIN · QUICK TIP",
    headline: `Checking ${targetTitle} against your ${formatINR(overview.totalBalance)} balance.`,
    suggestion: `Safe daily spend stays ${formatINR(overview.dailySafeSpend)}/day across ${overview.daysLeft}d left.`,
    askPrompt: `What matters most about ${targetTitle} right now?`,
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
  const idleLabel = roundedIdle >= 500 ? `${formatINR(roundedIdle)} extra cash` : "my current savings";

  return [
    {
      id: "smart-iq",
      tag: "IQ",
      title: `Raise my Money Score from ${safeIq} to ${nextIq}`,
      prompt: `Raise my Money Score from ${safeIq} to ${nextIq}`,
    },
    {
      id: "smart-cash",
      tag: "CASH",
      title: `Best way to split ${idleLabel}`,
      prompt: `Suggest the best way to split ${idleLabel}`,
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
        ? `Lower my ${tightestCategoryName} limit or keep going?`
        : "Which category limit needs lowering most?",
      prompt: tightestCategoryName
        ? `Should I lower my ${tightestCategoryName} limit or keep my current spending?`
        : "Which category limit needs lowering most?",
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
      contextLabel: speaking ? "FIN · Listening" : "FIN · Ready",
    };
  }
  return {
    isHighlighted: false,
    isAnimated: false,
    contextLabel: "FIN · Ready",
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

  if (/split|idle|sweep|available|cash|allocation|extra/.test(q) && roundedIdle >= 500) {
    const sipPart = Math.round((roundedIdle * 0.6) / 50) * 50;
    const emgPart = roundedIdle - sipPart;
    return {
      reply: `You have ${formatINR(roundedIdle)} ready to spend. A balanced move is ${formatINR(sipPart)} toward Investments and ${formatINR(emgPart)} into Savings so impulse UPI spends stay under control.`,
      suggestedAction: {
        type: "move_to_savings",
        label: "Move to Savings",
        amount: Math.max(500, emgPart),
      },
    };
  }

  if (/iq|score|pillar|lift|raise/.test(q)) {
    const weakest = [
      { name: "Spending control", val: iq.pillars.spendingDiscipline },
      { name: "Regular saving", val: iq.pillars.savingsConsistency },
      { name: "Budget control", val: iq.pillars.budgetHealth },
      { name: "Steady spending", val: iq.pillars.spendingStability },
      { name: "Goal progress", val: iq.pillars.goalMomentum },
    ].sort((a, b) => a.val - b.val)[0];

    return {
      reply: `Your Money Score is ${iq.score}/100 (${iq.riskLevel} risk). Lifting your lowest area — ${weakest.name} at ${weakest.val}/100 — with a small ₹500 goal deposit or staying under category limits moves you toward ${Math.min(100, iq.score + 1)}/100.`,
      suggestedAction: null,
    };
  }

  if (/cap|limit|budget|tight|overspend|category/.test(q) && tightest) {
    return {
      reply: `${tightest.budget.name} is your closest limit at ${Math.round(tightest.usedPct)}% (${formatINR(tightest.spent)} of ${formatINR(tightest.budget.limit)}). Keeping daily spends under ${formatINR(overview.dailySafeSpend)}/day protects your ${formatINR(overview.savings)} monthly savings.`,
      suggestedAction: null,
    };
  }

  return {
    reply: `You're saving ${overview.savingsRatePct}% (${formatINR(overview.savings)}) with ${overview.daysLeft}d left and a safe daily spend of ${formatINR(overview.dailySafeSpend)}/day.${topCat ? ` ${topCat.budget.name} is your highest spend so far at ${formatINR(topCat.spent)}.` : ""}`,
    suggestedAction: null,
  };
}

