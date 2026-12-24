export type AppScreenId = "wallet" | "dashboard" | "analytics";

export interface AppShowcaseScreen {
  id: AppScreenId;
  indexLabel: string;
  tabTitle: string;
  headline: string;
  caption: string;
  statLabel: string;
  statValue: string;
  imageSrc: string;
  imageAlt: string;
  /** Subtle top offset % inside bezel so the captured phone clock is tucked neatly behind the Dynamic Island */
  cropTopPct: number;
}

export const APP_SHOWCASE_SCREENS: readonly AppShowcaseScreen[] = [
  {
    id: "wallet",
    indexLabel: "01.",
    tabTitle: "Stitched Wallet & Vaults",
    headline: "Multi-account reserve & RBI AA Sync",
    caption:
      "Separate everyday UPI Lite commutes from your protected Emergency Reserve and Wealth SIP inside a single stitched ledger.",
    statLabel: "Emergency Reserve",
    statValue: "₹3.10 L · 12.4M runway",
    imageSrc: "/assets/aistudio/WhatsApp_Image_2026-12-15_at_10.23.24_PM_743c9958.jpeg",
    imageAlt:
      "Fintellec mobile app Wallet screen displaying total Wealth SIP balance, Emergency Vault, RBI AA Sync, and sub-accounts.",
    cropTopPct: -4.2,
  },
  {
    id: "dashboard",
    indexLabel: "02.",
    tabTitle: "Dashboard & Monthly Ceiling",
    headline: "Instant quick actions & live ceiling",
    caption:
      "Log income, add an expense, or adjust a monthly budget cap above your balance—then watch remaining safe spend update live.",
    statLabel: "Budget Health",
    statValue: "Healthy · ₹15,000 left",
    imageSrc: "/assets/aistudio/WhatsApp_Image_2026-12-15_at_10.23.28_PM_0d69beb5.jpeg",
    imageAlt:
      "Fintellec mobile app Dashboard screen displaying Total Balance, quick action buttons, Accounts and Boxes switcher, and Monthly Budget Health gauge.",
    cropTopPct: -4.2,
  },
  {
    id: "analytics",
    indexLabel: "03.",
    tabTitle: "Analytics & Cashflow Trends",
    headline: "Net cashflow & 30-day trajectories",
    caption:
      "Compare income against expenses across custom windows and spot spending shifts early before your month slips off course.",
    statLabel: "30-Day Overview",
    statValue: "Income vs. Expense curves",
    imageSrc: "/assets/aistudio/WhatsApp_Image_2026-12-15_at_10.23.33_PM_c4aa39bb.jpeg",
    imageAlt:
      "Fintellec mobile app Analytics screen showing Monthly Summary metrics and Balance Overview line chart.",
    cropTopPct: -4.2,
  },
] as const;

export interface LegalClause {
  title: string;
  body: string;
}

export const TERMS_METADATA = {
  effectiveDate: "November 16, 2026",
  operatorName: "Fintellec",
  jurisdiction: "Laws of India (courts in Uttar Pradesh, India)",
  supportEmail: "support@fintellec.in",
} as const;

export const FINTELLEC_TERMS_CLAUSES: readonly LegalClause[] = [
  {
    title: "Eligibility & Account Registration",
    body: "You must be at least 18 years old to create a Fintellec account. Provide accurate registration details and keep your password, 6-digit OTPs, and device sessions confidential.",
  },
  {
    title: "Nature of Services (Not Financial Advice)",
    body: "Fintellec is a Financial Decision Intelligence Network for simulating trajectories, Goal Collision, Purchase Simulations, FCR stress tests, and Financial IQ scores. It is not a SEBI-registered investment advisor, RBI-licensed bank, or tax/legal advisor.",
  },
  {
    title: "Authentication & Security",
    body: "Fintellec enforces password rules, Argon2id credential hashing, 6-digit OTP verification, session token expiry, and temporary 15-minute lockouts after 5 consecutive failed logins. Active device sessions can be revoked anytime.",
  },
  {
    title: "User Data & Financial Inputs",
    body: "Forecasts depend on the accuracy of income, expenses, balances, and goal inputs you provide. External integrations, if enabled, are governed by their respective terms.",
  },
  {
    title: "Subscriptions & Paid Features",
    body: "Paid plans or premium features, if offered, display pricing in INR prior to purchase and can be managed or canceled through your platform account settings.",
  },
  {
    title: "Acceptable Use",
    body: "Do not use the App for unlawful activity, attempt to bypass rate limits or security controls, reverse-engineer APIs, or impersonate others.",
  },
  {
    title: "Intellectual Property",
    body: "All software code, UI assets, charts, and proprietary algorithms belong to Fintellec.",
  },
  {
    title: "Disclaimer & Limitation of Liability",
    body: "The App is provided 'AS IS' without warranties. Fintellec is not liable for indirect or consequential financial losses arising from reliance on simulations.",
  },
  {
    title: "Governing Law & Contact",
    body: "These Terms are governed by the laws of India (courts in Uttar Pradesh, India). For questions, contact support@fintellec.in.",
  },
] as const;

export function selectShowcaseScreen(
  screens: readonly AppShowcaseScreen[],
  activeId: AppScreenId,
): AppShowcaseScreen {
  return screens.find((item) => item.id === activeId) ?? screens[0];
}
