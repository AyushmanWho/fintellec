import type { AvatarStyle, Profession } from "./dashboardEngine";

export type OnboardingSlideId = "mystery" | "fin" | "mode" | "reveal";

export interface OnboardingSlide {
  id: OnboardingSlideId;
  stepNumber: number;
  totalSlides: number;
  headline: string;
  subtitle: string;
  ctaLabel: string;
  textPlacement: "top" | "bottom";
  progressFraction: number;
  fillCta?: boolean;
  artworkSrc: string;
  artworkAlt: string;
}

export const ONBOARDING_SLIDES: readonly OnboardingSlide[] = [
  {
    id: "mystery",
    stepNumber: 1,
    totalSlides: 4,
    headline: "₹50 Here. ₹200\nThere. ₹0 Left.",
    subtitle: "Small spends, big mystery. Let's solve it.",
    ctaLabel: "Find Out →",
    textPlacement: "bottom",
    progressFraction: 0.25,
    artworkSrc: "/assets/aistudio/onboarding-walk.png",
    artworkAlt: "Person walking while checking daily spending on a phone beside a calendar",
  },
  {
    id: "fin",
    stepNumber: 2,
    totalSlides: 4,
    headline: "Ask Your Money\nAnything.",
    subtitle: "Meet FIN — explains your spending in plain English.",
    ctaLabel: "Ask Away →",
    textPlacement: "top",
    progressFraction: 0.5,
    artworkSrc: "/assets/aistudio/onboarding-rocket.png",
    artworkAlt: "Explorer riding a mint and coral rocket through clouds",
  },
  {
    id: "mode",
    stepNumber: 3,
    totalSlides: 4,
    headline: "Choose Your Money\nMode.",
    subtitle: "Pick one. We'll shape your space around it.",
    ctaLabel: "Activate My Mode →",
    textPlacement: "bottom",
    progressFraction: 0.75,
    artworkSrc: "/assets/aistudio/onboarding-mode.png",
    artworkAlt: "Explorer planting a milestone flag on a hill beside a globe",
  },
  {
    id: "reveal",
    stepNumber: 4,
    totalSlides: 4,
    headline: "One Expense. One Big\nReveal.",
    subtitle: "Add it and see what your money's been hiding.",
    ctaLabel: "Reveal It →",
    textPlacement: "top",
    progressFraction: 1,
    fillCta: true,
    artworkSrc: "/assets/aistudio/onboarding-rocket.png",
    artworkAlt: "Explorer blasting ahead to uncover clear spending insights",
  },
] as const;

export interface MoneyModeOption {
  profession: Profession;
  tagline: string;
  defaultPool: number;
  defaultCampus: string;
  defaultAvatar: AvatarStyle;
}

export const MONEY_MODE_OPTIONS: readonly MoneyModeOption[] = [
  {
    profession: "Student",
    tagline: "Allowance, hostel, trips & study goals",
    defaultPool: 18000,
    defaultCampus: "Delhi · Semester 6",
    defaultAvatar: "adventurer",
  },
  {
    profession: "Sole Proprietor",
    tagline: "Freelance retainers & steady runway",
    defaultPool: 45000,
    defaultCampus: "Independent Studio",
    defaultAvatar: "notionists",
  },
  {
    profession: "Business",
    tagline: "Operating cashflow & growth caps",
    defaultPool: 85000,
    defaultCampus: "Founder Desk",
    defaultAvatar: "avataaars",
  },
  {
    profession: "Other",
    tagline: "Custom personal budget & flexible pace",
    defaultPool: 25000,
    defaultCampus: "Personal Ledger",
    defaultAvatar: "bottts",
  },
] as const;

export interface QuickRevealExpense {
  id: string;
  title: string;
  amount: number;
  categoryId: string;
  categoryLabel: string;
}

export const REVEAL_QUICK_EXPENSES: readonly QuickRevealExpense[] = [
  { id: "food", title: "Late-night takeout", amount: 320, categoryId: "food", categoryLabel: "Food" },
  { id: "coffee", title: "Iced coffee & snack", amount: 180, categoryId: "food", categoryLabel: "Food" },
  { id: "ride", title: "Metro / cab ride", amount: 240, categoryId: "travelling", categoryLabel: "Travelling" },
  { id: "books", title: "Course notes & prints", amount: 650, categoryId: "studying", categoryLabel: "Studying" },
] as const;

export interface BigRevealInsight {
  expenseAmount: number;
  monthlyPool: number;
  remainingPool: number;
  safeDailyBefore: number;
  safeDailyAfter: number;
  dailyDrop: number;
  shareOfMonthlyPct: number;
  repeat15DayProjection: number;
  repeat30DaySharePct: number;
  finSummary: string;
}

export function computeBigRevealInsight(
  monthlyPoolRaw: number,
  expenseAmountRaw: number,
  titleRaw = "This spend",
): BigRevealInsight {
  const monthlyPool = Math.max(1000, Math.round(Number.isFinite(monthlyPoolRaw) ? monthlyPoolRaw : 18000));
  const expenseAmount = Math.max(1, Math.round(Number.isFinite(expenseAmountRaw) ? expenseAmountRaw : 250));
  const remainingPool = Math.max(0, monthlyPool - expenseAmount);

  const safeDailyBefore = Math.round(monthlyPool / 30);
  const safeDailyAfter = Math.round(remainingPool / 29);
  const dailyDrop = Math.max(0, safeDailyBefore - safeDailyAfter);
  const shareOfMonthlyPct = Math.min(100, Math.max(1, Math.round((expenseAmount / monthlyPool) * 100)));

  // Shows what a routine small spend quietly compounds to over 15 similar moments in a month
  const repeat15DayProjection = expenseAmount * 15;
  const repeat30DaySharePct = Math.min(100, Math.round((repeat15DayProjection / monthlyPool) * 100));
  const label = titleRaw.trim() || "This spend";

  const finSummary =
    repeat30DaySharePct >= 25
      ? `${label} looks small once, yet doing this 15 times consumes ${repeat30DaySharePct}% (₹${repeat15DayProjection.toLocaleString("en-IN")}) of your month.`
      : `${label} trims your safe daily pace to ₹${safeDailyAfter.toLocaleString("en-IN")}/day, leaving ₹${remainingPool.toLocaleString("en-IN")} protected for the month.`;

  return {
    expenseAmount,
    monthlyPool,
    remainingPool,
    safeDailyBefore,
    safeDailyAfter,
    dailyDrop,
    shareOfMonthlyPct,
    repeat15DayProjection,
    repeat30DaySharePct,
    finSummary,
  };
}

export function validateOnboardingStepOne(input: {
  fullName: string;
  email: string;
  mobile: string;
}): string | null {
  const name = input.fullName.trim();
  const email = input.email.trim();
  const mobileDigits = input.mobile.replace(/\D/g, "");

  if (name.length < 2) {
    return "Enter your full name (at least 2 characters) to continue.";
  }
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return "Enter a valid email address or leave it blank.";
  }
  if (mobileDigits.length > 0 && mobileDigits.length < 8) {
    return "Enter a valid mobile number (at least 8 digits) or leave it blank.";
  }
  return null;
}
