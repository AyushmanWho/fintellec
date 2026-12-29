import { evaluateChoiceImpact } from "../lib/studentFinance";
import type { StoryChoicePreset } from "./journey";

export type ChoiceAutoBeatTone = "squeeze" | "tight" | "calm";

export type ChoiceAutoBeat = {
  id: string;
  stepNumber: string;
  preset: StoryChoicePreset;
  title: string;
  fullCost: number;
  pace: "now" | "split";
  modeLabel: string;
  statusLabel: string;
  tone: ChoiceAutoBeatTone;
  outflowThisMonth: number;
  remainingAfterChoice: number;
  dailyAfterChoice: number;
  weeksDelay: number;
  hookHeadline: string;
  hookDetail: string;
  selectedPath: "A" | "B";
  coinBias: number;
  panCoins: number;
  durationMs: number;
};

const BREATHING_ROOM = 8600;
const DAYS_LEFT = 14;
const AFFECTED_GOAL = "Goa trip";

const RAW_BEATS: Array<{
  id: string;
  stepNumber: string;
  preset: StoryChoicePreset;
  title: string;
  fullCost: number;
  pace: "now" | "split";
  modeLabel: string;
  statusLabel: string;
  tone: ChoiceAutoBeatTone;
  hookDetail: string;
  selectedPath: "A" | "B";
  coinBias: number;
  panCoins: number;
  durationMs: number;
}> = [
  {
    id: "headphones-now",
    stepNumber: "01",
    preset: "headphones",
    title: "Studio Headphones",
    fullCost: 8500,
    pace: "now",
    modeLabel: "Paid all at once today",
    statusLabel: "End-of-month squeeze",
    tone: "squeeze",
    hookDetail: "Goa trip pushed back ~3 weeks",
    selectedPath: "A",
    coinBias: -0.92,
    panCoins: 4,
    durationMs: 3200,
  },
  {
    id: "headphones-split",
    stepNumber: "02",
    preset: "headphones",
    title: "Studio Headphones",
    fullCost: 8500,
    pace: "split",
    modeLabel: "Same buy · 3 monthly parts of ₹2,833",
    statusLabel: "Comfortable budget left",
    tone: "calm",
    hookDetail: "Goa trip stays right on schedule",
    selectedPath: "B",
    coinBias: 0.68,
    panCoins: 1,
    durationMs: 3400,
  },
  {
    id: "goa-now",
    stepNumber: "03",
    preset: "goa-split",
    title: "Goa Weekend Split",
    fullCost: 6000,
    pace: "now",
    modeLabel: "Paid all at once today",
    statusLabel: "Tight daily limit",
    tone: "tight",
    hookDetail: "Uses 70% of money left · ₹2,600 left",
    selectedPath: "A",
    coinBias: -0.45,
    panCoins: 3,
    durationMs: 3100,
  },
  {
    id: "concert-now",
    stepNumber: "04",
    preset: "concert",
    title: "Fest & Concert Pass",
    fullCost: 2800,
    pace: "now",
    modeLabel: "Paid today · under ₹3k limit",
    statusLabel: "Plenty of room left",
    tone: "calm",
    hookDetail: "No delay · ₹5,800 still free",
    selectedPath: "B",
    coinBias: 0.52,
    panCoins: 2,
    durationMs: 3100,
  },
];

export const CHOICE_AUTO_BEATS: readonly ChoiceAutoBeat[] = RAW_BEATS.map((beat) => {
  const impact = evaluateChoiceImpact({
    title: beat.title,
    cost: beat.fullCost,
    pace: beat.pace,
    breathingRoom: BREATHING_ROOM,
    daysLeft: DAYS_LEFT,
    affectedGoal: AFFECTED_GOAL,
  });

  const hookHeadline =
    beat.pace === "now"
      ? `₹${impact.dailyAfterChoice}/day left for ${DAYS_LEFT}d`
      : `₹${impact.dailyAfterChoice}/day stays open`;

  return {
    ...beat,
    outflowThisMonth: impact.outflowThisMonth,
    remainingAfterChoice: impact.remainingAfterChoice,
    dailyAfterChoice: impact.dailyAfterChoice,
    weeksDelay: impact.weeksDelay,
    hookHeadline,
  };
});

export function getChoiceBeatAtIndex(index: number): ChoiceAutoBeat {
  const len = CHOICE_AUTO_BEATS.length;
  const normalized = ((Math.floor(index) % len) + len) % len;
  return CHOICE_AUTO_BEATS[normalized];
}

export function computeChoicePoolShare(outflowThisMonth: number): {
  buyPct: number;
  reservePct: number;
  breathingRoom: number;
} {
  const clampedOutflow = Math.max(0, Math.min(BREATHING_ROOM, outflowThisMonth));
  const buyPct = Math.round((clampedOutflow / BREATHING_ROOM) * 100);
  const reservePct = Math.max(0, 100 - buyPct);
  return {
    buyPct,
    reservePct,
    breathingRoom: BREATHING_ROOM,
  };
}
