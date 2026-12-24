import React, { useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router";
import { ArrowLeft, Check, ChevronRight } from "lucide-react";
import { FinLogo, FinOrb } from "../ai/FinOrb";
import { CARTOON_AVATAR_META, StylizedAvatar } from "../dashboard/DashboardSubViews";
import {
  AVATAR_STYLES,
  loadDashboardState,
  saveDashboardState,
  toISODate,
  type AvatarStyle,
  type ExpenseRecord,
  type Profession,
} from "../../lib/dashboardEngine";
import {
  auth,
  cloudAddExpense,
  cloudUpdateProfileAction,
  loadUserDashboardFromCloud,
  signInWithGoogle,
} from "../../lib/firebase";
import {
  MONEY_MODE_OPTIONS,
  ONBOARDING_SLIDES,
  REVEAL_QUICK_EXPENSES,
  computeBigRevealInsight,
  validateOnboardingStepOne,
} from "../../lib/onboardingEngine";
import { formatINR, loadSession, saveSession } from "../../lib/studentFinance";

type OnboardingPhase =
  | { kind: "slide"; index: number }
  | { kind: "step"; step: 1 | 2 | 3 };

function GoogleMark({ className = "h-4 w-4 shrink-0" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.51h6.47a5.54 5.54 0 0 1-2.4 3.63v3h3.88c2.27-2.09 3.54-5.17 3.54-8.87Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.07 7.94-2.86l-3.88-3c-1.07.72-2.45 1.15-4.06 1.15-3.12 0-5.77-2.11-6.72-4.95H1.28v3.1A12 12 0 0 0 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.28 14.34a7.2 7.2 0 0 1 0-4.68v-3.1H1.28a12 12 0 0 0 0 10.88l4-3.1Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.71c1.76 0 3.34.61 4.58 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.28 6.56l4 3.1C6.23 6.82 8.88 4.71 12 4.71Z"
      />
    </svg>
  );
}

/** Sweeping mint-teal ribbon wave sitting behind the 3D onboarding illustrations */
function MintWaveRibbon({ slideIndex }: { slideIndex: number }) {
  const pathVariants = [
    "M -40 165 C 280 230, 610 190, 960 125 C 1220 76, 1380 96, 1500 132 L 1500 245 C 1340 206, 1180 185, 920 228 C 580 284, 260 302, -40 248 Z",
    "M -40 192 C 240 112, 590 148, 920 208 C 1180 256, 1360 196, 1500 142 L 1500 248 C 1320 296, 1140 318, 880 282 C 560 236, 260 202, -40 278 Z",
    "M -40 170 C 310 108, 660 228, 1010 194 C 1240 172, 1390 136, 1500 112 L 1500 218 C 1360 244, 1190 276, 950 282 C 620 290, 290 212, -40 256 Z",
    "M -40 205 C 260 255, 600 138, 960 112 C 1210 94, 1380 118, 1500 156 L 1500 264 C 1350 222, 1180 198, 930 220 C 590 250, 280 328, -40 292 Z",
  ];
  const d = pathVariants[slideIndex % pathVariants.length];

  return (
    <svg
      viewBox="0 0 1440 340"
      preserveAspectRatio="none"
      aria-hidden="true"
      className="pointer-events-none absolute inset-x-0 top-1/2 -translate-y-1/2 w-full h-[210px] sm:h-[260px] transition-all duration-500"
    >
      <defs>
        <linearGradient id={`wave-mint-${slideIndex}`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#1bc4a4" />
          <stop offset="55%" stopColor="#14b898" />
          <stop offset="100%" stopColor="#1fd0ae" />
        </linearGradient>
      </defs>
      <path d={d} fill={`url(#wave-mint-${slideIndex})`} />
    </svg>
  );
}

/** Rounded-square CTA button with animated SVG progress ring matching the reference video */
function ProgressSquareCta({
  progressFraction,
  filled,
  label,
  onClick,
}: {
  progressFraction: number;
  filled?: boolean;
  label: string;
  onClick: () => void;
}) {
  // Perimeter of rounded rect (width 72, height 72, rx 20)
  // Straight sides: 4 * (72 - 40) = 128, corners: 2 * pi * 20 ≈ 125.66 => total ≈ 254
  const perimeter = 254;
  const dashOffset = Math.round(perimeter * (1 - Math.min(1, Math.max(0.05, progressFraction))));

  return (
    <div className="flex flex-col items-center gap-2.5">
      <button
        type="button"
        data-testid="onboarding-next"
        onClick={onClick}
        aria-label={label}
        className="group relative h-[84px] w-[84px] flex items-center justify-center rounded-[24px] focus-visible:outline-2 focus-visible:outline-teal-600 cursor-pointer transition-transform duration-200 hover:scale-[1.04] active:scale-[0.97]"
      >
        {/* Soft outer aura */}
        <span
          aria-hidden="true"
          className="absolute inset-0 rounded-[24px] bg-teal-500/10 blur-md group-hover:bg-teal-500/20 transition-colors"
        />

        {/* Animated Progress Ring */}
        <svg
          viewBox="0 0 84 84"
          className="absolute inset-0 w-full h-full -rotate-90"
          aria-hidden="true"
        >
          <rect
            x="6"
            y="6"
            width="72"
            height="72"
            rx="20"
            fill="none"
            stroke="#e2e8f0"
            strokeWidth="3"
          />
          <rect
            x="6"
            y="6"
            width="72"
            height="72"
            rx="20"
            fill="none"
            stroke="#16b89a"
            strokeWidth="3.5"
            strokeLinecap="round"
            strokeDasharray={perimeter}
            strokeDashoffset={dashOffset}
            className="transition-[stroke-dashoffset] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]"
          />
        </svg>

        {/* Center Dark / Mint Rounded Tile */}
        <span
          className={`relative z-10 h-[58px] w-[58px] rounded-[16px] flex items-center justify-center shadow-[0_10px_24px_-8px_rgba(15,23,42,0.45)] transition-colors duration-300 ${
            filled
              ? "bg-[#16b89a] text-white group-hover:bg-[#119c82]"
              : "bg-[#0d0e0e] text-white group-hover:bg-[#1b2220]"
          }`}
        >
          <ChevronRight size={24} strokeWidth={2.4} />
        </span>
      </button>

      <button
        type="button"
        onClick={onClick}
        className="text-xs font-semibold text-slate-800 hover:text-teal-700 transition-colors"
      >
        {label}
      </button>
    </div>
  );
}

export function NewUserOnboarding() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const isReplay = searchParams.get("replay") === "1";

  const initialDash = useMemo(() => loadDashboardState(), []);
  const initialSession = useMemo(() => loadSession(), []);

  const [phase, setPhase] = useState<OnboardingPhase>({ kind: "slide", index: 0 });

  // Form & workspace customization state carried smoothly across slides & steps
  const [fullName, setFullName] = useState(
    initialDash.profile.displayName || initialSession.name || "",
  );
  const [email, setEmail] = useState(
    initialDash.profile.email && initialDash.profile.email !== "ayushman@fintellec.app"
      ? initialDash.profile.email
      : "",
  );
  const [mobile, setMobile] = useState("");
  const [profession, setProfession] = useState<Profession>(initialDash.profile.profession || "Student");
  const [campus, setCampus] = useState(initialDash.profile.campus || "Delhi · Semester 6");
  const [monthlyPool, setMonthlyPool] = useState<number>(initialDash.profile.monthlyPool || 18000);
  const [avatarStyle, setAvatarStyle] = useState<AvatarStyle>(
    initialDash.profile.avatarStyle || "adventurer",
  );

  // Step 3 Reveal Expense state
  const [selectedPresetId, setSelectedPresetId] = useState<string>(REVEAL_QUICK_EXPENSES[0].id);
  const [expenseTitle, setExpenseTitle] = useState<string>(REVEAL_QUICK_EXPENSES[0].title);
  const [expenseAmount, setExpenseAmount] = useState<number>(REVEAL_QUICK_EXPENSES[0].amount);
  const [expenseCategoryId, setExpenseCategoryId] = useState<string>(REVEAL_QUICK_EXPENSES[0].categoryId);
  const [logFirstExpense, setLogFirstExpense] = useState(true);

  const [stepError, setStepError] = useState("");
  const [busyGoogle, setBusyGoogle] = useState(false);
  const [finTeaserReply, setFinTeaserReply] = useState(
    "You spent ₹1,800 across 4 small food orders — trimming 2 keeps ₹900/mo free for Goa.",
  );
  const [finTeaserActive, setFinTeaserActive] = useState(false);

  const revealInsight = useMemo(
    () => computeBigRevealInsight(monthlyPool, expenseAmount, expenseTitle),
    [monthlyPool, expenseAmount, expenseTitle],
  );

  const selectMode = (modeProfession: Profession) => {
    setProfession(modeProfession);
    const preset = MONEY_MODE_OPTIONS.find((m) => m.profession === modeProfession);
    if (preset) {
      setMonthlyPool(preset.defaultPool);
      setCampus(preset.defaultCampus);
      setAvatarStyle(preset.defaultAvatar);
    }
  };

  const commitAndFinish = (opts?: { includeExpense?: boolean; skipSetup?: boolean }) => {
    const cleanName = fullName.trim() || initialDash.profile.displayName || "Ayushman Gupta";
    const cleanEmail = email.trim() || initialDash.profile.email || "ayushman@fintellec.app";
    const cleanCampus = campus.trim() || "Campus Edition";
    const cleanPool = Math.max(1000, Math.round(monthlyPool));

    const current = loadDashboardState();
    const shouldAddExpense = Boolean(opts?.includeExpense && expenseAmount > 0 && expenseTitle.trim());

    let nextExpenses = current.expenses;
    let addedExp: ExpenseRecord | null = null;
    if (shouldAddExpense) {
      addedExp = {
        id: `exp-onb-${Date.now()}`,
        title: expenseTitle.trim().slice(0, 80),
        categoryId: current.budgets.some((b) => b.id === expenseCategoryId)
          ? expenseCategoryId
          : current.budgets[0]?.id ?? "other",
        amount: Math.max(1, Math.round(expenseAmount)),
        paymentMode: "UPI",
        date: toISODate(),
        notes: "First reveal expense logged during onboarding",
      };
      nextExpenses = [addedExp, ...current.expenses];
    }

    saveSession({
      ...initialSession,
      name: cleanName,
      campus: cleanCampus,
      monthlyPool: cleanPool,
      signedIn: true,
    });

    saveDashboardState({
      ...current,
      profile: {
        ...current.profile,
        displayName: cleanName,
        email: cleanEmail,
        campus: cleanCampus,
        profession,
        avatarStyle,
        monthlyPool: cleanPool,
        onboardingComplete: true,
      },
      expenses: nextExpenses,
    });

    // If signed in with Firebase, sync using strict Firestore security rule key groups
    const activeUser = auth.currentUser;
    if (activeUser) {
      void cloudUpdateProfileAction(activeUser.uid, {
        displayName: cleanName.slice(0, 80),
        campus: cleanCampus.slice(0, 100),
        profession,
        avatarStyle,
        hideBalance: current.profile.hideBalance,
        onboardingComplete: true,
      }).catch(() => {});

      void cloudUpdateProfileAction(activeUser.uid, {
        monthlyPool: cleanPool,
        extraIncome: current.profile.extraIncome,
        resetDay: current.profile.resetDay,
      }).catch(() => {});

      if (addedExp) {
        void cloudAddExpense(activeUser.uid, addedExp).catch(() => {});
      }
    }

    navigate("/dashboard");
  };

  const handleSkip = () => {
    commitAndFinish({ skipSetup: true });
  };

  const handleNextSlide = () => {
    if (phase.kind !== "slide") return;
    if (phase.index < ONBOARDING_SLIDES.length - 1) {
      setPhase({ kind: "slide", index: phase.index + 1 });
    } else {
      setPhase({ kind: "step", step: 1 });
    }
  };

  const handleBack = () => {
    setStepError("");
    if (phase.kind === "step") {
      if (phase.step === 3) setPhase({ kind: "step", step: 2 });
      else if (phase.step === 2) setPhase({ kind: "step", step: 1 });
      else setPhase({ kind: "slide", index: 3 });
    } else if (phase.index > 0) {
      setPhase({ kind: "slide", index: phase.index - 1 });
    }
  };

  const handleStepOneContinue = (e: React.FormEvent) => {
    e.preventDefault();
    const err = validateOnboardingStepOne({ fullName, email, mobile });
    if (err) {
      setStepError(err);
      return;
    }
    setStepError("");
    setPhase({ kind: "step", step: 2 });
  };

  const handleGoogleContinue = async () => {
    setStepError("");
    setBusyGoogle(true);
    try {
      const user = await signInWithGoogle();
      if (user) {
        const cloud = await loadUserDashboardFromCloud(user);
        saveDashboardState(cloud);
        setFullName(user.displayName || cloud.profile.displayName || fullName);
        setEmail(user.email || cloud.profile.email || email);
        if (cloud.profile.onboardingComplete && !isReplay) {
          navigate("/dashboard");
          return;
        }
        setPhase({ kind: "step", step: 2 });
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : "";
      if (!msg.includes("popup-closed-by-user")) {
        setStepError("Could not finish Google sign-in. Continue with your name below.");
      }
    } finally {
      setBusyGoogle(false);
    }
  };

  /* ==========================================================================
     STORY SLIDES 1–4 (Matching Video Look + Enhanced Interactive Elements)
     ========================================================================== */
  if (phase.kind === "slide") {
    const slide = ONBOARDING_SLIDES[phase.index];
    const isTopText = slide.textPlacement === "top";

    return (
      <main
        id="main-content"
        data-testid={`onboarding-slide-${slide.id}`}
        className="relative min-h-screen bg-white text-slate-950 flex flex-col justify-between overflow-hidden select-none"
      >
        {/* Top Utility Row */}
        <header className="relative z-30 w-full max-w-6xl mx-auto px-5 sm:px-8 pt-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            {phase.index > 0 ? (
              <button
                type="button"
                data-testid="onboarding-back"
                onClick={handleBack}
                aria-label="Previous intro slide"
                className="h-9 w-9 rounded-full border border-slate-200 bg-white flex items-center justify-center text-slate-700 hover:border-slate-900 transition-colors"
              >
                <ArrowLeft size={16} />
              </button>
            ) : (
              <img
                src="/assets/aistudio/last_logo-01_501bcca2.png"
                alt="Fintellec"
                className="h-6 w-auto object-contain"
              />
            )}
            <span className="hidden sm:inline-block font-mono text-[11px] text-slate-400 tabular-nums">
              0{slide.stepNumber} / 0{slide.totalSlides}
            </span>
          </div>

          <button
            type="button"
            data-testid="onboarding-skip"
            onClick={handleSkip}
            className="px-3 py-1.5 rounded-lg text-sm font-medium text-slate-700 hover:text-slate-950 hover:bg-slate-100 transition-colors"
          >
            Skip
          </button>
        </header>

        {/* Center Sweeping Wave + Character Stage + Editorial Typography */}
        <div className="relative flex-1 flex flex-col justify-between w-full">
          {/* Sweeping Mint Wave Ribbon behind Center Illustration */}
          <div
            className={`relative flex-1 flex flex-col items-center justify-center py-4 ${
              isTopText ? "gap-4 sm:gap-6" : "gap-3 sm:gap-5"
            }`}
          >
            {isTopText && (
              <div className="relative z-20 max-w-xl mx-auto px-6 text-center space-y-2.5">
                <h1 className="text-[30px] sm:text-5xl font-bold tracking-[-0.025em] leading-[1.08] text-slate-950 whitespace-pre-line">
                  {slide.headline}
                </h1>
                <p className="text-sm sm:text-base text-slate-500 max-w-md mx-auto">
                  {slide.subtitle}
                </p>

                {/* Slide 2 Interactive Bonus: Live 'FIN' Assistant Teaser */}
                {slide.id === "fin" && (
                  <div className="mt-4 inline-flex flex-col sm:flex-row items-center gap-3 rounded-2xl bg-[#0d1110] text-white px-4 py-3 text-left shadow-xl border border-white/10 max-w-md mx-auto">
                    {finTeaserActive ? (
                      <FinOrb
                        size={38}
                        variant="emerald"
                        speaking
                        label="FIN talking animation"
                      />
                    ) : (
                      <FinLogo size={36} label="FIN logo" />
                    )}
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-[11px] font-bold tracking-wide text-teal-300">
                          FIN · Your money copilot
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setFinTeaserActive(true);
                            setFinTeaserReply(
                              "At ₹18,000/mo, keeping ₹385/day protects ₹5,440 automatically.",
                            );
                            window.setTimeout(() => setFinTeaserActive(false), 2600);
                          }}
                          className="text-[10px] font-mono px-2 py-0.5 rounded-md bg-white/10 hover:bg-white/20 text-white transition-colors"
                        >
                          Trigger FIN →
                        </button>
                      </div>
                      <p className="text-xs text-slate-200 leading-snug">{finTeaserReply}</p>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Mint Wave Ribbon + Floating 3D Character */}
            <div className="relative w-full flex items-center justify-center min-h-[240px] sm:min-h-[300px]">
              <MintWaveRibbon slideIndex={phase.index} />
              <img
                key={slide.id}
                src={slide.artworkSrc}
                alt={slide.artworkAlt}
                className="relative z-10 h-[230px] sm:h-[290px] lg:h-[320px] w-auto object-contain drop-shadow-[0_22px_28px_rgba(15,23,42,0.18)] dash-tab-enter"
              />
            </div>

            {!isTopText && (
              <div className="relative z-20 max-w-xl mx-auto px-6 text-center space-y-2.5">
                <h1 className="text-[30px] sm:text-5xl font-bold tracking-[-0.025em] leading-[1.08] text-slate-950 whitespace-pre-line">
                  {slide.headline}
                </h1>
                <p className="text-sm sm:text-base text-slate-500 max-w-md mx-auto">
                  {slide.subtitle}
                </p>

                {/* Slide 3 Interactive Bonus: Live Money Mode Selector Tiles */}
                {slide.id === "mode" && (
                  <div
                    className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-3 max-w-xl mx-auto"
                    role="radiogroup"
                    aria-label="Choose your money mode"
                  >
                    {MONEY_MODE_OPTIONS.map((opt) => {
                      const active = profession === opt.profession;
                      return (
                        <button
                          key={opt.profession}
                          type="button"
                          role="radio"
                          aria-checked={active}
                          data-testid={`onboarding-mode-${opt.profession}`}
                          onClick={() => selectMode(opt.profession)}
                          className={`rounded-xl border px-3 py-2.5 text-left transition-all cursor-pointer ${
                            active
                              ? "border-teal-600 bg-teal-50/80 shadow-xs ring-1 ring-teal-500/40"
                              : "border-slate-200 bg-white hover:border-slate-400"
                          }`}
                        >
                          <div className="text-xs font-semibold text-slate-950 truncate">
                            {opt.profession}
                          </div>
                          <div className="font-mono text-[11px] text-teal-700 mt-0.5 tabular-nums">
                            {formatINR(opt.defaultPool)}/mo
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Bottom Signature Rounded-Square Progress CTA */}
          <footer className="relative z-20 pb-8 pt-2 flex flex-col items-center justify-center">
            <ProgressSquareCta
              progressFraction={slide.progressFraction}
              filled={slide.fillCta}
              label={slide.ctaLabel}
              onClick={handleNextSlide}
            />
          </footer>
        </div>
      </main>
    );
  }

  /* ==========================================================================
     SETUP STEPS 1 OF 3 .. 3 OF 3 (Mint Top Glow Canvas)
     ========================================================================== */
  const currentStep = phase.step;

  return (
    <main
      id="main-content"
      data-testid={`onboarding-step-${currentStep}`}
      className="min-h-screen text-slate-950 flex flex-col"
      style={{
        background:
          "radial-gradient(ellipse 90% 42% at 50% 0%, #c6f3e8 0%, rgba(198,243,232,0.34) 36%, #ffffff 74%)",
      }}
    >
      {/* Top Bar: Circular Back + Step Indicator + Skip */}
      <header className="w-full max-w-5xl mx-auto px-5 sm:px-8 pt-6 pb-4 flex items-center justify-between gap-4">
        <button
          type="button"
          data-testid="onboarding-back"
          onClick={handleBack}
          aria-label="Go back"
          className="h-10 w-10 rounded-full bg-white border border-slate-200/80 shadow-xs flex items-center justify-center text-slate-800 hover:border-slate-900 transition-colors"
        >
          <ArrowLeft size={17} />
        </button>

        <div className="flex items-center gap-2.5">
          <span className="px-3.5 py-1.5 rounded-xl bg-white border border-slate-200/90 shadow-2xs text-xs font-semibold text-slate-800 tabular-nums">
            Step {currentStep} of 3
          </span>
          <button
            type="button"
            data-testid="onboarding-skip"
            onClick={handleSkip}
            className="px-3.5 py-1.5 rounded-xl bg-white/80 hover:bg-white border border-slate-200/70 text-xs font-semibold text-slate-700 hover:text-slate-950 transition-colors"
          >
            Skip
          </button>
        </div>
      </header>

      {/* Main Content Card Stage */}
      <div className="flex-1 w-full max-w-4xl mx-auto px-5 sm:px-8 py-4 sm:py-8 flex items-center justify-center">
        {/* STEP 1 OF 3 — First, Let's Get to Know You */}
        {currentStep === 1 && (
          <div className="w-full max-w-md space-y-6 dash-tab-enter">
            <div className="space-y-2">
              <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-slate-950 leading-tight">
                First, Let’s Get to Know You.
              </h1>
              <p className="text-sm text-slate-600 leading-relaxed">
                Tell us a little about yourself to set up your personal account.
              </p>
            </div>

            <form onSubmit={handleStepOneContinue} className="space-y-4" noValidate>
              <label className="block space-y-1.5">
                <span className="text-xs font-semibold text-slate-800">Full Name</span>
                <input
                  type="text"
                  value={fullName}
                  onChange={(e) => {
                    setFullName(e.target.value);
                    setStepError("");
                  }}
                  placeholder="Enter your full name"
                  className="w-full rounded-xl bg-slate-100/80 border border-slate-200/80 px-4 py-3 text-sm text-slate-950 placeholder:text-slate-400 focus:bg-white focus:border-[#0f5446] focus:outline-none transition-colors"
                />
              </label>

              <label className="block space-y-1.5">
                <span className="text-xs font-semibold text-slate-800">Email Address</span>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    setStepError("");
                  }}
                  placeholder="Enter your email address"
                  className="w-full rounded-xl bg-slate-100/80 border border-slate-200/80 px-4 py-3 text-sm text-slate-950 placeholder:text-slate-400 focus:bg-white focus:border-[#0f5446] focus:outline-none transition-colors"
                />
              </label>

              <label className="block space-y-1.5">
                <span className="text-xs font-semibold text-slate-800">Mobile Number</span>
                <input
                  type="tel"
                  value={mobile}
                  onChange={(e) => {
                    setMobile(e.target.value);
                    setStepError("");
                  }}
                  placeholder="Enter your mobile number"
                  className="w-full rounded-xl bg-slate-100/80 border border-slate-200/80 px-4 py-3 text-sm text-slate-950 placeholder:text-slate-400 focus:bg-white focus:border-[#0f5446] focus:outline-none transition-colors"
                />
              </label>

              {stepError && (
                <p className="text-xs font-medium text-red-600" role="alert">
                  {stepError}
                </p>
              )}

              <button
                type="submit"
                className="w-full py-3.5 rounded-xl bg-[#0f5446] text-white text-sm font-semibold hover:bg-[#0b4237] transition-colors shadow-[0_10px_24px_-10px_rgba(15,84,70,0.6)] cursor-pointer"
              >
                Continue
              </button>
            </form>

            <div className="flex items-center gap-3 text-xs text-slate-400">
              <span className="h-px flex-1 bg-slate-200" />
              <span>Or</span>
              <span className="h-px flex-1 bg-slate-200" />
            </div>

            <button
              type="button"
              disabled={busyGoogle}
              onClick={handleGoogleContinue}
              className="w-full inline-flex items-center justify-center gap-2.5 py-3 px-4 rounded-xl bg-white border border-slate-200 hover:border-slate-900 text-sm font-semibold text-slate-900 shadow-2xs transition-colors disabled:opacity-50 cursor-pointer"
            >
              <GoogleMark />
              <span>{busyGoogle ? "Connecting Google..." : "Continue with Google"}</span>
            </button>

            <p className="text-center text-xs text-slate-600 pt-1">
              Already have an account?{" "}
              <button
                type="button"
                onClick={() => navigate("/signin")}
                className="font-semibold text-[#0f5446] hover:underline"
              >
                Log in
              </button>
            </p>
          </div>
        )}

        {/* STEP 2 OF 3 — Shape Your Space (Money Mode, Pool & Cartoon PFP) */}
        {currentStep === 2 && (
          <div className="w-full grid grid-cols-1 lg:grid-cols-12 gap-8 items-start dash-tab-enter">
            <div className="lg:col-span-7 space-y-6">
              <div className="space-y-2">
                <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-slate-950">
                  Shape Your Space.
                </h1>
                <p className="text-sm text-slate-600">
                  Set your monthly pool and pick a cartoon character for your wallet pass.
                </p>
              </div>

              <div className="space-y-2">
                <span className="text-xs font-semibold text-slate-700">Money Mode</span>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {MONEY_MODE_OPTIONS.map((opt) => {
                    const active = profession === opt.profession;
                    return (
                      <button
                        key={opt.profession}
                        type="button"
                        onClick={() => selectMode(opt.profession)}
                        aria-pressed={active}
                        className={`rounded-xl border px-3 py-2.5 text-left transition-colors ${
                          active
                            ? "border-[#0f5446] bg-[#0f5446] text-white"
                            : "border-slate-200 bg-white text-slate-800 hover:border-slate-400"
                        }`}
                      >
                        <div className="text-xs font-semibold">{opt.profession}</div>
                        <div
                          className={`text-[11px] mt-0.5 ${
                            active ? "text-teal-200" : "text-slate-500"
                          }`}
                        >
                          {formatINR(opt.defaultPool)}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4 shadow-2xs">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-700">
                    Monthly allowance / pool
                  </span>
                  <span className="font-mono text-xl font-bold text-[#0f5446] tabular-nums">
                    {formatINR(monthlyPool)}
                  </span>
                </div>
                <input
                  type="range"
                  min={5000}
                  max={100000}
                  step={1000}
                  value={Math.min(100000, Math.max(5000, monthlyPool))}
                  onChange={(e) => setMonthlyPool(Number(e.target.value))}
                  aria-label="Monthly pool slider"
                  className="w-full accent-[#0f5446] cursor-pointer"
                />
                <div className="grid grid-cols-4 gap-2">
                  {[12000, 18000, 25000, 50000].map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setMonthlyPool(preset)}
                      className={`py-1.5 rounded-lg border font-mono text-xs font-semibold transition-colors ${
                        monthlyPool === preset
                          ? "border-[#0f5446] bg-teal-50 text-[#0f5446]"
                          : "border-slate-200 text-slate-600 hover:border-slate-400"
                      }`}
                    >
                      {formatINR(preset)}
                    </button>
                  ))}
                </div>

                <label className="block space-y-1 pt-1">
                  <span className="text-xs font-semibold text-slate-700">Campus / label</span>
                  <input
                    type="text"
                    value={campus}
                    onChange={(e) => setCampus(e.target.value)}
                    placeholder="Delhi · Semester 6"
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#0f5446] focus:outline-none"
                  />
                </label>
              </div>
            </div>

            <div className="lg:col-span-5 space-y-5">
              <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4 shadow-2xs">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <span className="text-xs font-semibold text-slate-800">Cartoon character PFP</span>
                    <p className="text-[11px] text-slate-500">
                      {CARTOON_AVATAR_META[avatarStyle]?.label ?? "Explorer"} selected
                    </p>
                  </div>
                  <StylizedAvatar
                    style={avatarStyle}
                    name={fullName || "User"}
                    className="h-12 w-12 rounded-xl shrink-0"
                  />
                </div>

                <div className="grid grid-cols-5 gap-2">
                  {AVATAR_STYLES.map((style) => {
                    const selected = avatarStyle === style;
                    return (
                      <button
                        key={style}
                        type="button"
                        onClick={() => setAvatarStyle(style)}
                        aria-pressed={selected}
                        title={CARTOON_AVATAR_META[style]?.label ?? style}
                        className={`p-1.5 rounded-xl border transition-all flex items-center justify-center ${
                          selected
                            ? "border-[#0f5446] bg-[#0f5446] ring-2 ring-teal-500/30 scale-105"
                            : "border-slate-200 bg-slate-50 hover:border-slate-400"
                        }`}
                      >
                        <StylizedAvatar
                          style={style}
                          name={fullName || "User"}
                          className="h-10 w-10 rounded-lg shrink-0"
                        />
                      </button>
                    );
                  })}
                </div>
              </div>

              <button
                type="button"
                data-testid="onboarding-step2-next"
                onClick={() => setPhase({ kind: "step", step: 3 })}
                className="w-full py-3.5 rounded-xl bg-[#0f5446] text-white text-sm font-semibold hover:bg-[#0b4237] transition-colors shadow-[0_10px_24px_-10px_rgba(15,84,70,0.6)] inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <span>Continue to Final Reveal</span>
                <ChevronRight size={17} />
              </button>
            </div>
          </div>
        )}

        {/* STEP 3 OF 3 — One Expense. One Big Reveal (With Fin AI Read) */}
        {currentStep === 3 && (
          <div className="w-full grid grid-cols-1 lg:grid-cols-12 gap-8 items-start dash-tab-enter">
            <div className="lg:col-span-6 space-y-5">
              <div className="space-y-2">
                <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-slate-950">
                  One Expense. One Big Reveal.
                </h1>
                <p className="text-sm text-slate-600">
                  Pick a small everyday spend or enter your own to see what your month’s been hiding.
                </p>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                {REVEAL_QUICK_EXPENSES.map((preset) => {
                  const active = selectedPresetId === preset.id;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => {
                        setSelectedPresetId(preset.id);
                        setExpenseTitle(preset.title);
                        setExpenseAmount(preset.amount);
                        setExpenseCategoryId(preset.categoryId);
                      }}
                      className={`rounded-xl border px-3.5 py-3 text-left transition-colors ${
                        active
                          ? "border-[#0f5446] bg-teal-50/70 ring-1 ring-[#0f5446]/30"
                          : "border-slate-200 bg-white hover:border-slate-400"
                      }`}
                    >
                      <div className="text-xs font-semibold text-slate-900 truncate">
                        {preset.title}
                      </div>
                      <div className="flex items-center justify-between text-[11px] mt-1">
                        <span className="text-slate-500">{preset.categoryLabel}</span>
                        <span className="font-mono font-semibold text-[#0f5446] tabular-nums">
                          {formatINR(preset.amount)}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-4 grid grid-cols-1 sm:grid-cols-3 gap-3">
                <label className="sm:col-span-2 block space-y-1">
                  <span className="text-[11px] font-semibold text-slate-600">Spend title</span>
                  <input
                    type="text"
                    value={expenseTitle}
                    onChange={(e) => {
                      setSelectedPresetId("");
                      setExpenseTitle(e.target.value);
                    }}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-[#0f5446] focus:outline-none"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-[11px] font-semibold text-slate-600">Amount (₹)</span>
                  <input
                    type="number"
                    min={1}
                    value={expenseAmount}
                    onChange={(e) => {
                      setSelectedPresetId("");
                      setExpenseAmount(Math.max(1, Number(e.target.value) || 0));
                    }}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-mono tabular-nums text-slate-900 focus:border-[#0f5446] focus:outline-none"
                  />
                </label>
              </div>

              <label className="inline-flex items-center gap-2.5 text-xs text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={logFirstExpense}
                  onChange={(e) => setLogFirstExpense(e.target.checked)}
                  className="h-4 w-4 rounded accent-[#0f5446]"
                />
                <span>Save this as my first real expense in the dashboard</span>
              </label>
            </div>

            {/* Dark Obsidian Live Big Reveal Card with Fin Orb */}
            <div className="lg:col-span-6 space-y-5">
              <div className="rounded-3xl bg-[#0b1110] text-white p-6 space-y-5 shadow-2xl border border-white/10">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <FinOrb size={44} variant="emerald" speaking label="FIN talking animation" />
                    <div>
                      <div className="text-xs font-bold tracking-wide text-teal-300 inline-flex items-center gap-1.5">
                        <FinLogo size={16} label="FIN logo" />
                        <span>FIN · Big Reveal</span>
                      </div>
                      <h2 className="text-lg font-semibold text-white">
                        {expenseTitle || "This spend"} · {formatINR(revealInsight.expenseAmount)}
                      </h2>
                    </div>
                  </div>
                  <span className="font-mono text-xs text-slate-400 tabular-nums">
                    {revealInsight.shareOfMonthlyPct}% today
                  </span>
                </div>

                <p className="text-sm text-slate-200 leading-relaxed bg-white/5 border border-white/10 rounded-2xl p-4">
                  “{revealInsight.finSummary}”
                </p>

                <div className="grid grid-cols-3 gap-3">
                  <div className="rounded-2xl bg-white/5 border border-white/10 p-3.5">
                    <div className="text-[10px] text-slate-400 uppercase tracking-wider">
                      15x Monthly Leak
                    </div>
                    <div className="font-mono text-base sm:text-lg font-semibold text-amber-300 tabular-nums mt-1">
                      {formatINR(revealInsight.repeat15DayProjection)}
                    </div>
                  </div>
                  <div className="rounded-2xl bg-white/5 border border-white/10 p-3.5">
                    <div className="text-[10px] text-slate-400 uppercase tracking-wider">
                      Safe Pace Now
                    </div>
                    <div className="font-mono text-base sm:text-lg font-semibold text-teal-300 tabular-nums mt-1">
                      {formatINR(revealInsight.safeDailyAfter)}/d
                    </div>
                  </div>
                  <div className="rounded-2xl bg-white/5 border border-white/10 p-3.5">
                    <div className="text-[10px] text-slate-400 uppercase tracking-wider">
                      Left in Pool
                    </div>
                    <div className="font-mono text-base sm:text-lg font-semibold text-white tabular-nums mt-1">
                      {formatINR(revealInsight.remainingPool)}
                    </div>
                  </div>
                </div>
              </div>

              <button
                type="button"
                data-testid="onboarding-finish"
                onClick={() => commitAndFinish({ includeExpense: logFirstExpense })}
                className="w-full py-3.5 rounded-xl bg-[#0f5446] text-white text-sm font-semibold hover:bg-[#0b4237] transition-colors shadow-[0_10px_24px_-10px_rgba(15,84,70,0.6)] inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <Check size={17} />
                <span>Launch My Workspace</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </main>
  );
}
