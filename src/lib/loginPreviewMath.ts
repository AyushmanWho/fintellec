export interface RunwayPoint {
  day: number;
  label: string;
  disciplinedBalance: number;
  driftBalance: number;
}

export interface RunwayPreview {
  monthlyPool: number;
  plannedSavings: number;
  spendBudget: number;
  safeDailyPace: number;
  safeDailyAfterPurchase: number;
  endSavingsAfterPurchase: number;
  verdict: "Comfortable" | "Tight" | "Over target";
  verdictDetail: string;
  points: RunwayPoint[];
}

export function computeRunwayPreview(
  monthlyPoolRaw: number,
  targetSavePctRaw = 30,
  testPurchaseRaw = 1200,
): RunwayPreview {
  const monthlyPool = Math.max(1000, Math.round(Number.isFinite(monthlyPoolRaw) ? monthlyPoolRaw : 20000));
  const targetSavePct = Math.min(60, Math.max(10, Math.round(targetSavePctRaw)));
  const testPurchase = Math.max(0, Math.round(Number.isFinite(testPurchaseRaw) ? testPurchaseRaw : 0));

  const plannedSavings = Math.round((monthlyPool * targetSavePct) / 100);
  const spendBudget = Math.max(0, monthlyPool - plannedSavings);
  const safeDailyPace = Math.round(spendBudget / 30);

  const remainingBudgetAfter = spendBudget - testPurchase;
  const safeDailyAfterPurchase = Math.max(0, Math.round(remainingBudgetAfter / 29));
  const endSavingsAfterPurchase = Math.max(0, monthlyPool - (spendBudget + Math.max(0, testPurchase - spendBudget * 0.15)));

  let verdict: RunwayPreview["verdict"] = "Comfortable";
  let verdictDetail = `Keeps ₹${safeDailyAfterPurchase.toLocaleString("en-IN")}/day across the next 29 days.`;

  if (testPurchase > spendBudget * 0.4) {
    verdict = "Over target";
    verdictDetail = `Eats ${Math.round((testPurchase / Math.max(1, spendBudget)) * 100)}% of your spendable budget — consider splitting or waiting 15d.`;
  } else if (testPurchase > spendBudget * 0.2) {
    verdict = "Tight";
    verdictDetail = `Trims daily room by ₹${Math.max(0, safeDailyPace - safeDailyAfterPurchase).toLocaleString("en-IN")}/day — still protects your savings goal.`;
  }

  const milestones = [1, 6, 12, 18, 24, 30];
  const points: RunwayPoint[] = milestones.map((day) => {
    const progress = (day - 1) / 29;
    const disciplinedSpend = spendBudget * progress;
    const driftSpend = Math.min(monthlyPool, monthlyPool * 0.96 * Math.pow(progress, 0.85) + testPurchase * (day > 1 ? 0.45 : 0));
    return {
      day,
      label: `D${day}`,
      disciplinedBalance: Math.max(plannedSavings, Math.round(monthlyPool - disciplinedSpend)),
      driftBalance: Math.max(0, Math.round(monthlyPool - driftSpend)),
    };
  });

  return {
    monthlyPool,
    plannedSavings,
    spendBudget,
    safeDailyPace,
    safeDailyAfterPurchase,
    endSavingsAfterPurchase: Math.round(endSavingsAfterPurchase),
    verdict,
    verdictDetail,
    points,
  };
}

export interface HookPreset {
  id: "hostel" | "dayscholar" | "intern";
  label: string;
  campusHint: string;
  monthlyPool: number;
  defaultSavePct: number;
  firstGoal: string;
}

export const HOOK_PRESETS: HookPreset[] = [
  {
    id: "hostel",
    label: "Hostel student",
    campusHint: "North Campus · Hostel Block",
    monthlyPool: 18000,
    defaultSavePct: 28,
    firstGoal: "Goa post-exam trip",
  },
  {
    id: "dayscholar",
    label: "Day scholar",
    campusHint: "Delhi · Semester 6",
    monthlyPool: 12000,
    defaultSavePct: 32,
    firstGoal: "Emergency cushion",
  },
  {
    id: "intern",
    label: "Paid intern",
    campusHint: "Bengaluru · Summer Intern",
    monthlyPool: 35000,
    defaultSavePct: 40,
    firstGoal: "MacBook Air upgrade",
  },
];

export interface HookProjection {
  monthlyPool: number;
  savePct: number;
  monthlySave: number;
  safeDailyPace: number;
  oneYearCash: number;
  threeYearInvested: number;
  threeYearSipValue: number;
  threeYearGain: number;
}

export function computeHookProjection(monthlyPoolRaw: number, savePctRaw: number): HookProjection {
  const monthlyPool = Math.max(1000, Math.round(Number.isFinite(monthlyPoolRaw) ? monthlyPoolRaw : 18000));
  const savePct = Math.min(65, Math.max(10, Math.round(savePctRaw)));
  const monthlySave = Math.round((monthlyPool * savePct) / 100);
  const safeDailyPace = Math.round((monthlyPool - monthlySave) / 30);
  const oneYearCash = monthlySave * 12;

  const months = 36;
  const r = 0.12 / 12; // 12% p.a. equity index benchmark
  const threeYearInvested = monthlySave * months;
  const threeYearSipValue = Math.round(
    monthlySave * (((Math.pow(1 + r, months) - 1) / r) * (1 + r)),
  );
  const threeYearGain = Math.max(0, threeYearSipValue - threeYearInvested);

  return {
    monthlyPool,
    savePct,
    monthlySave,
    safeDailyPace,
    oneYearCash,
    threeYearInvested,
    threeYearSipValue,
    threeYearGain,
  };
}

export function validateAuthSubmission(params: {
  mode: "signin" | "signup";
  name: string;
  email: string;
  monthlyPool: number;
}): string | null {
  if (params.mode === "signin") {
    const hasEmailOrName = params.email.trim().length > 0 || params.name.trim().length > 0;
    if (!hasEmailOrName) {
      return "Enter your email or name to unlock your Fintellec dashboard.";
    }
    if (params.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(params.email.trim())) {
      return "Enter a valid email address (for example, name@college.edu).";
    }
    return null;
  }

  if (params.name.trim().length < 2) {
    return "Enter your name (at least 2 characters) to personalise your monthly map.";
  }
  if (params.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(params.email.trim())) {
    return "Enter a valid email address or leave it blank for instant local mode.";
  }
  if (!Number.isFinite(params.monthlyPool) || params.monthlyPool < 1000) {
    return "Set a monthly allowance or stipend of at least ₹1,000.";
  }
  return null;
}
