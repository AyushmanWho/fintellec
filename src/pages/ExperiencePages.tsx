import { useEffect, useState } from "react";
import { ArrowRight, Check, Plus, TrendingUp } from "lucide-react";
import { useNavigate } from "react-router";
import { PageTransitionLink } from "../motion/CinematicMotion";

const STORAGE_KEY = "fintellec:student-session-v1";

type StudentExpense = {
  id: string;
  title: string;
  category: "living" | "learning" | "fun" | "cushion";
  amount: number;
  dateLabel: string;
};

type GoalVault = {
  id: string;
  title: string;
  subtitle: string;
  saved: number;
  target: number;
};

type StudentSession = {
  name: string;
  campus: string;
  monthlyPool: number;
  signedIn: boolean;
  expenses: StudentExpense[];
  goals: GoalVault[];
};

const DEFAULT_SESSION: StudentSession = {
  name: "Ayushman Gupta",
  campus: "Delhi · Semester 6",
  monthlyPool: 25000,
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
};

function loadSession(): StudentSession {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_SESSION;
    const parsed = JSON.parse(raw) as Partial<StudentSession>;
    return {
      ...DEFAULT_SESSION,
      ...parsed,
      expenses: Array.isArray(parsed.expenses) ? parsed.expenses : DEFAULT_SESSION.expenses,
      goals: Array.isArray(parsed.goals) ? parsed.goals : DEFAULT_SESSION.goals,
    };
  } catch {
    return DEFAULT_SESSION;
  }
}

function saveSession(session: StudentSession) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(session));
  } catch {
    /* Private browsing fallback */
  }
}

function formatINR(value: number): string {
  return `₹${Math.max(0, Math.round(value)).toLocaleString("en-IN")}`;
}

const APP_PREVIEW_MOMENTS = [
  {
    id: "zomato",
    label: "Late-night orders · ₹1,800",
    livingPct: 34,
    learningPct: 18,
    funPct: 26,
    cushionPct: 12,
    leftAmount: 7600,
    perDay: 542,
    consequence:
      "Small daily orders quietly took 26% of your month. Setting ₹1,000 aside today keeps your semester trip on schedule.",
    goalImpact: "Semester trip stays on track",
  },
  {
    id: "headphones",
    label: "Wireless headphones · ₹8,500",
    livingPct: 30,
    learningPct: 18,
    funPct: 38,
    cushionPct: 8,
    leftAmount: 3500,
    perDay: 250,
    consequence:
      "One choice can move another goal: paying ₹8,500 all at once pulls from your trip vault and shifts it back by 3 weeks.",
    goalImpact: "Pacing over 3 months keeps ₹6,200 breathing room",
  },
  {
    id: "cohort",
    label: "Design cohort · ₹4,500",
    livingPct: 30,
    learningPct: 32,
    funPct: 14,
    cushionPct: 16,
    leftAmount: 6500,
    perDay: 464,
    consequence:
      "Every rupee has a place to go: trimming ₹2,000 from impulse orders funds this course without touching your cushion.",
    goalImpact: "Safety cushion stays 100% intact",
  },
] as const;

const CHOICE_PRESETS = [
  {
    id: "anc-headphones",
    title: "Noise-cancelling headphones",
    cost: 9000,
    affectedGoal: "Semester trip with friends",
  },
  {
    id: "weekend-getaway",
    title: "Weekend trip out of town",
    cost: 6000,
    affectedGoal: "MacBook & desk setup",
  },
  {
    id: "design-cohort",
    title: "Creative coding cohort",
    cost: 4500,
    affectedGoal: "Untouchable safety cushion",
  },
] as const;

export function OurAppPage() {
  const [momentIndex, setMomentIndex] = useState(0);
  const activeMoment = APP_PREVIEW_MOMENTS[momentIndex] ?? APP_PREVIEW_MOMENTS[0];

  return (
    <main className="student-product-intro" id="main-content">
      <section className="product-intro-hero">
        <p className="story-eyebrow-note">Fintellec for iOS, macOS &amp; Web</p>
        <h1>
          Know where your money goes—<em className="editorial-serif">while you still have it.</em>
        </h1>
        <p>
          This app helps students understand where their money is going every month. Instead of
          handing you a receipt after your balance is gone, Fintellec shows how today’s choice
          touches the rest of your month.
        </p>
        <div className="hero-cta-group">
          <PageTransitionLink className="primary-cta" href="/signin">
            Sign in to Web App <ArrowRight size={16} />
          </PageTransitionLink>
          <PageTransitionLink className="secondary-cta" href="/">
            Read the story
          </PageTransitionLink>
        </div>
      </section>

      {/* Single Rich Product Moment: Live Interactive Monthly Map */}
      <section className="app-preview-section" aria-label="Interactive Fintellec App Preview">
        <div className="app-preview-shell">
          <div className="app-preview-topbar">
            <div>
              <span className="app-preview-kicker">
                <i className="mint-pulse-dot" /> Live monthly map
              </span>
              <h2>
                Tap a real student moment <em className="editorial-serif">before you pay.</em>
              </h2>
            </div>
            <div
              className="app-preview-tabs"
              role="group"
              aria-label="Test a real student spending moment"
            >
              {APP_PREVIEW_MOMENTS.map((item, idx) => (
                <button
                  key={item.id}
                  type="button"
                  aria-pressed={momentIndex === idx}
                  className={`app-preview-tab whitespace-nowrap shrink-0 ${
                    momentIndex === idx ? "is-active" : ""
                  }`}
                  onClick={() => setMomentIndex(idx)}
                >
                  <span>{item.label.split(" · ")[0]}</span>
                  <strong>{item.label.split(" · ")[1]}</strong>
                </button>
              ))}
            </div>
          </div>

          <div className="app-preview-bento" aria-live="polite">
            <div className="app-preview-main-card">
              <div className="app-preview-balance-row">
                <div>
                  <small>Monthly pool</small>
                  <strong>₹25,000</strong>
                </div>
                <div>
                  <small>Breathing room left</small>
                  <strong className="mint-text">{formatINR(activeMoment.leftAmount)}</strong>
                </div>
                <div>
                  <small>Safe daily pace</small>
                  <strong>{formatINR(activeMoment.perDay)}/day</strong>
                </div>
              </div>

              <div className="mint-segmented-bar" aria-label="Monthly rupee distribution">
                <div
                  className="mint-seg mint-seg--living"
                  style={{ width: `${activeMoment.livingPct}%` }}
                  title="Living"
                />
                <div
                  className="mint-seg mint-seg--learning"
                  style={{ width: `${activeMoment.learningPct}%` }}
                  title="Learning"
                />
                <div
                  className="mint-seg mint-seg--fun"
                  style={{ width: `${activeMoment.funPct}%` }}
                  title="Fun"
                />
                <div
                  className="mint-seg mint-seg--cushion"
                  style={{ width: `${activeMoment.cushionPct}%` }}
                  title="Cushion"
                />
              </div>

              <div className="mint-legend-row">
                <span>
                  <i className="mint-dot mint-dot--living" /> Living
                  <b>{activeMoment.livingPct}%</b>
                </span>
                <span>
                  <i className="mint-dot mint-dot--learning" /> Learning
                  <b>{activeMoment.learningPct}%</b>
                </span>
                <span>
                  <i className="mint-dot mint-dot--fun" /> Outings
                  <b>{activeMoment.funPct}%</b>
                </span>
                <span>
                  <i className="mint-dot mint-dot--cushion" /> Cushion
                  <b>{activeMoment.cushionPct}%</b>
                </span>
              </div>
            </div>

            <div className="app-preview-side-card">
              <small>5-second trade-off check</small>
              <h3>
                One choice can move <em className="editorial-serif">another goal.</em>
              </h3>
              <p className="app-preview-verdict">{activeMoment.consequence}</p>
              <div className="app-preview-shift">
                <span>What changes</span>
                <strong>{activeMoment.goalImpact}</strong>
              </div>
              <PageTransitionLink className="mint-inline-link" href="/signin">
                Open your own monthly map <ArrowRight size={13} />
              </PageTransitionLink>
            </div>
          </div>
        </div>
      </section>

      {/* Quiet Editorial Truths (No boxy AI Bento Grid) */}
      <section className="product-principles" aria-label="How Fintellec works">
        <div className="principle-cell">
          <span className="principle-index">Every rupee has a place to go</span>
          <h3>
            A map on the 1st, <em className="editorial-serif">calm on the 28th.</em>
          </h3>
          <p>
            The day your allowance or stipend lands, Fintellec divides it into Living, Learning,
            Outings, and your untouchable Cushion—so you never guess what is safe to spend.
          </p>
        </div>
        <div className="principle-cell">
          <span className="principle-index">Student life is full of moving parts</span>
          <h3>
            Built for how campus months <em className="editorial-serif">actually move.</em>
          </h3>
          <p>
            Courses, metro rides, late-night food, and weekend trips all share one pool. Log a
            spend in one tap and watch your daily pace adjust automatically.
          </p>
        </div>
        <div className="principle-cell">
          <span className="principle-index">One choice can move another goal</span>
          <h3>
            See the trade-off <em className="editorial-serif">before you tap pay.</em>
          </h3>
          <p>
            Before a big purchase leaves your account, check whether paying upfront or pacing it
            keeps your semester trip and laptop upgrade on schedule.
          </p>
        </div>
      </section>
    </main>
  );
}

export function FounderPage() {
  return (
    <main className="legal-page" id="main-content">
      <header className="legal-header">
        <p className="story-eyebrow-note">About the founder</p>
        <h1>
          Built from the middle of student life—<em className="editorial-serif">not a boardroom.</em>
        </h1>
        <p>
          Fintellec started with a simple observation: students don’t struggle with money because
          they lack discipline. They struggle because every financial tool built for them feels like
          an accounting textbook or a rear-view mirror.
        </p>
      </header>

      <div className="legal-layout">
        <aside className="legal-notice">
          <p className="story-eyebrow-note">Founder’s note</p>
          <p>
            <strong>Ayushman Gupta</strong>
            <br />
            Founder, Fintellec
          </p>
          <p>
            “Every rupee has a place to go. We built Fintellec to help students understand where
            their money is going every month—without spreadsheets, lectures, or guilt.”
          </p>
          <PageTransitionLink className="primary-cta" href="/signin">
            Open Web App <ArrowRight size={15} />
          </PageTransitionLink>
        </aside>

        <div className="legal-sections">
          <section>
            <span className="legal-section-number">01</span>
            <div>
              <h2>Student life is full of moving parts</h2>
              <p>
                A new course, a laptop upgrade, a weekend away with friends, and everyday campus
                spending all draw from the same monthly pool. Traditional banking apps only show a
                list of past UPI transactions after your balance has already hit zero.
              </p>
            </div>
          </section>
          <section>
            <span className="legal-section-number">02</span>
            <div>
              <h2>One choice can move another goal</h2>
              <p>
                Nobody wakes up excited to maintain a budget spreadsheet. What students actually
                need is a calm five-second pause before they spend—showing how today’s purchase
                touches the trip or upgrade they’ve been saving for.
              </p>
            </div>
          </section>
          <section>
            <span className="legal-section-number">03</span>
            <div>
              <h2>Every rupee has a place to go</h2>
              <p>
                This app helps students understand where their money is going every month. When you
                can clearly see your month in one calm view, you naturally give every rupee a
                direction that makes sense for you.
              </p>
            </div>
          </section>
        </div>
      </div>
    </main>
  );
}

export function SignInPage() {
  const navigate = useNavigate();
  const [existing] = useState<StudentSession>(() => loadSession());
  const [name, setName] = useState(existing.name);
  const [campus, setCampus] = useState(existing.campus);
  const [monthlyPool, setMonthlyPool] = useState(String(existing.monthlyPool));
  const [error, setError] = useState("");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = name.trim();
    const numericPool = Number(monthlyPool);
    if (!cleanName) {
      setError("Enter your name to open your monthly map.");
      return;
    }
    if (!Number.isFinite(numericPool) || numericPool < 1000) {
      setError("Enter a monthly allowance or stipend of at least ₹1,000.");
      return;
    }
    const updated: StudentSession = {
      ...existing,
      name: cleanName,
      campus: campus.trim() || "Campus Edition",
      monthlyPool: Math.round(numericPool),
      signedIn: true,
    };
    saveSession(updated);
    navigate("/dashboard");
  };

  return (
    <main className="signin-page" id="main-content">
      <div className="signin-grid">
        <section className="signin-copy-col">
          <p className="story-eyebrow-note">Student pass &amp; web app</p>
          <h1>
            Enter your monthly <em className="editorial-serif">money map.</em>
          </h1>
          <p>
            This app helps students understand where their money is going every month. Set your
            monthly pool once and see your safe daily pace immediately.
          </p>

          <form className="signin-form" onSubmit={handleSubmit} noValidate>
            <label className="signin-field">
              <span>Your name</span>
              <input
                type="text"
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  setError("");
                }}
                placeholder="Ayushman Gupta"
                required
              />
            </label>

            <label className="signin-field">
              <span>College or semester</span>
              <input
                type="text"
                value={campus}
                onChange={(e) => setCampus(e.target.value)}
                placeholder="Delhi · Semester 6"
              />
            </label>

            <label className="signin-field">
              <span>Monthly allowance or stipend (₹)</span>
              <input
                type="number"
                min={1000}
                step={500}
                value={monthlyPool}
                onChange={(e) => {
                  setMonthlyPool(e.target.value);
                  setError("");
                }}
                required
              />
            </label>

            {error && (
              <p className="signin-error" role="alert">
                {error}
              </p>
            )}

            <button type="submit" className="primary-cta signin-submit">
              Open my web app <ArrowRight size={16} />
            </button>
          </form>
        </section>

        {/* Live Tactile Fresh Mint & Obsidian Student Member Pass Card */}
        <aside className="signin-pass-col" aria-label="Live Fintellec Student Pass Preview">
          <div className="mint-pass-card">
            <div className="mint-pass-top">
              <span className="mint-pass-chip">Student Pass</span>
              <span className="mint-pass-brand">Fintellec</span>
            </div>

            <div className="mint-pass-body">
              <p className="mint-pass-quote">Every rupee has a place to go</p>
              <h2>{name.trim() || "Student Member"}</h2>
              <p className="mint-pass-campus">{campus.trim() || "Campus Edition"}</p>
            </div>

            <div className="mint-pass-footer">
              <div>
                <small>Monthly pool</small>
                <strong>{formatINR(Number(monthlyPool) || 25000)}</strong>
              </div>
              <div>
                <small>Safe daily pace</small>
                <strong>{formatINR(Math.round((Number(monthlyPool) || 25000) / 30))}/day</strong>
              </div>
              <div>
                <small>Active vaults</small>
                <strong>3 goals</strong>
              </div>
            </div>
          </div>
        </aside>
      </div>
    </main>
  );
}

export function DashboardPage() {
  const [session, setSession] = useState<StudentSession>(() => loadSession());
  const [expenseTitle, setExpenseTitle] = useState("");
  const [expenseAmount, setExpenseAmount] = useState("");
  const [expenseCategory, setExpenseCategory] = useState<StudentExpense["category"]>("fun");

  const [selectedChoiceIdx, setSelectedChoiceIdx] = useState(0);
  const [choicePace, setChoicePace] = useState<"now" | "split" | "wait">("split");
  const [toastMessage, setToastMessage] = useState("");

  useEffect(() => {
    saveSession(session);
  }, [session]);

  const totals = session.expenses.reduce(
    (acc, item) => {
      acc[item.category] += item.amount;
      acc.total += item.amount;
      return acc;
    },
    { living: 0, learning: 0, fun: 0, cushion: 0, total: 0 },
  );

  const breathingRoom = Math.max(0, session.monthlyPool - totals.total);
  const daysLeftInMonth = 14;
  const dailySafeSpend = Math.round(breathingRoom / daysLeftInMonth);

  const livingPct = Math.min(100, Math.round((totals.living / session.monthlyPool) * 100));
  const learningPct = Math.min(100, Math.round((totals.learning / session.monthlyPool) * 100));
  const funPct = Math.min(100, Math.round((totals.fun / session.monthlyPool) * 100));
  const cushionPct = Math.min(100, Math.round((totals.cushion / session.monthlyPool) * 100));

  const showToast = (msg: string) => {
    setToastMessage(msg);
    window.setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? "" : prev));
    }, 3200);
  };

  const addQuickExpense = (
    title: string,
    amount: number,
    category: StudentExpense["category"],
  ) => {
    const newItem: StudentExpense = {
      id: `exp-${Date.now()}`,
      title,
      amount,
      category,
      dateLabel: "Just now",
    };
    setSession((prev) => ({
      ...prev,
      expenses: [newItem, ...prev.expenses],
    }));
    showToast(`Added ${formatINR(amount)} (${title}) to your monthly map`);
  };

  const handleCustomExpense = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTitle = expenseTitle.trim();
    const numericAmount = Number(expenseAmount);
    if (!cleanTitle || !Number.isFinite(numericAmount) || numericAmount <= 0) return;
    addQuickExpense(cleanTitle, Math.round(numericAmount), expenseCategory);
    setExpenseTitle("");
    setExpenseAmount("");
  };

  const dropIntoGoal = (goalId: string, amount: number) => {
    setSession((prev) => ({
      ...prev,
      goals: prev.goals.map((g) =>
        g.id === goalId ? { ...g, saved: Math.min(g.target, g.saved + amount) } : g,
      ),
      expenses: [
        {
          id: `goal-${Date.now()}`,
          title: `Transferred to goal vault`,
          category: "cushion",
          amount,
          dateLabel: "Vault transfer",
        },
        ...prev.expenses,
      ],
    }));
    showToast(`Moved ${formatINR(amount)} into your goal vault`);
  };

  const activeChoice = CHOICE_PRESETS[selectedChoiceIdx] ?? CHOICE_PRESETS[0];
  const choiceOutflow =
    choicePace === "now"
      ? activeChoice.cost
      : choicePace === "split"
        ? Math.round(activeChoice.cost / 3)
        : 0;
  const remainingAfterChoice = Math.max(0, breathingRoom - choiceOutflow);

  return (
    <main className="dashboard-page" id="main-content">
      <header className="dashboard-header">
        <div>
          <p className="story-eyebrow-note">{session.campus} · Monthly overview</p>
          <h1>
            Where {session.name.split(" ")[0]}’s money goes{" "}
            <em className="editorial-serif">this month.</em>
          </h1>
          <p className="dashboard-sub">
            This app helps students understand where their money is going every month—in one calm
            view.
          </p>
        </div>
        <div className="dashboard-header-actions">
          <PageTransitionLink className="secondary-cta" href="/signin">
            Edit pass ({formatINR(session.monthlyPool)})
          </PageTransitionLink>
        </div>
      </header>

      {toastMessage && (
        <div className="dashboard-toast" role="status" aria-live="polite">
          <Check size={14} />
          <span>{toastMessage}</span>
        </div>
      )}

      <section className="dashboard-bento-grid" aria-label="Monthly clarity and choice check">
        {/* Left: Monthly Map */}
        <article className="dash-card">
          <div className="dash-card-head">
            <div>
              <span className="dash-kicker">Student life is full of moving parts</span>
              <h2>
                Your monthly <em className="editorial-serif">breathing room</em>
              </h2>
            </div>
            <label className="dash-Allowance-pill">
              <span>Monthly pool (₹)</span>
              <input
                type="number"
                min={1000}
                step={500}
                value={session.monthlyPool}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  if (Number.isFinite(val) && val >= 1000) {
                    setSession((prev) => ({ ...prev, monthlyPool: Math.round(val) }));
                  }
                }}
              />
            </label>
          </div>

          <div className="dash-metrics-strip">
            <div>
              <small>Breathing room left</small>
              <strong className="mint-text">{formatINR(breathingRoom)}</strong>
            </div>
            <div>
              <small>Safe daily pace</small>
              <strong>{formatINR(dailySafeSpend)}/day</strong>
            </div>
            <div>
              <small>Committed so far</small>
              <strong>{formatINR(totals.total)}</strong>
            </div>
          </div>

          <div className="mint-segmented-bar" aria-label="Monthly pool breakdown">
            <div className="mint-seg mint-seg--living" style={{ width: `${livingPct}%` }} />
            <div className="mint-seg mint-seg--learning" style={{ width: `${learningPct}%` }} />
            <div className="mint-seg mint-seg--fun" style={{ width: `${funPct}%` }} />
            <div className="mint-seg mint-seg--cushion" style={{ width: `${cushionPct}%` }} />
          </div>

          <div className="dash-bucket-grid">
            <div className="dash-bucket-cell">
              <div className="dash-bucket-top">
                <i className="mint-dot mint-dot--living" />
                <b>Living</b>
                <span>{livingPct}%</span>
              </div>
              <strong>{formatINR(totals.living)}</strong>
            </div>
            <div className="dash-bucket-cell">
              <div className="dash-bucket-top">
                <i className="mint-dot mint-dot--learning" />
                <b>Learning</b>
                <span>{learningPct}%</span>
              </div>
              <strong>{formatINR(totals.learning)}</strong>
            </div>
            <div className="dash-bucket-cell">
              <div className="dash-bucket-top">
                <i className="mint-dot mint-dot--fun" />
                <b>Outings</b>
                <span>{funPct}%</span>
              </div>
              <strong>{formatINR(totals.fun)}</strong>
            </div>
            <div className="dash-bucket-cell">
              <div className="dash-bucket-top">
                <i className="mint-dot mint-dot--cushion" />
                <b>Cushion</b>
                <span>{cushionPct}%</span>
              </div>
              <strong>{formatINR(totals.cushion)}</strong>
            </div>
          </div>

          <div className="dash-quick-add">
            <span className="dash-subkicker">Log a spend in one tap</span>
            <div className="dash-preset-row">
              <button
                type="button"
                className="dash-preset-btn"
                onClick={() => addQuickExpense("Campus coffee & snack", 220, "living")}
              >
                <Plus size={12} /> Coffee ₹220
              </button>
              <button
                type="button"
                className="dash-preset-btn"
                onClick={() => addQuickExpense("Dinner with friends", 650, "fun")}
              >
                <Plus size={12} /> Dinner ₹650
              </button>
              <button
                type="button"
                className="dash-preset-btn"
                onClick={() => addQuickExpense("Course module", 1200, "learning")}
              >
                <Plus size={12} /> Course ₹1,200
              </button>
            </div>

            <form className="dash-custom-form" onSubmit={handleCustomExpense}>
              <input
                type="text"
                value={expenseTitle}
                onChange={(e) => setExpenseTitle(e.target.value)}
                placeholder="Custom item (e.g. Metro pass)"
                aria-label="Custom expense name"
              />
              <input
                type="number"
                min={10}
                value={expenseAmount}
                onChange={(e) => setExpenseAmount(e.target.value)}
                placeholder="₹ Amount"
                aria-label="Custom expense amount"
              />
              <select
                value={expenseCategory}
                onChange={(e) =>
                  setExpenseCategory(e.target.value as StudentExpense["category"])
                }
                aria-label="Expense category"
              >
                <option value="living">Living</option>
                <option value="learning">Learning</option>
                <option value="fun">Outings</option>
                <option value="cushion">Cushion</option>
              </select>
              <button type="submit" className="dash-add-btn">
                Add
              </button>
            </form>
          </div>
        </article>

        {/* Right: 5-Second Consequence Check */}
        <article className="dash-card dash-card--choice">
          <div className="dash-card-head">
            <div>
              <span className="dash-kicker">One choice can move another goal</span>
              <h2>
                5-second <em className="editorial-serif">choice check</em>
              </h2>
            </div>
          </div>

          <p className="dash-card-desc">
            Thinking of buying something? See how it touches your breathing room and your next goal
            before you tap pay.
          </p>

          <div className="dash-choice-list" role="group" aria-label="Select a purchase to test">
            {CHOICE_PRESETS.map((item, idx) => (
              <button
                key={item.id}
                type="button"
                aria-pressed={selectedChoiceIdx === idx}
                className={`dash-choice-btn ${selectedChoiceIdx === idx ? "is-active" : ""}`}
                onClick={() => setSelectedChoiceIdx(idx)}
              >
                <span>{item.title}</span>
                <strong>{formatINR(item.cost)}</strong>
              </button>
            ))}
          </div>

          <div className="dash-pace-toggle" role="group" aria-label="How would you pay for it?">
            <button
              type="button"
              aria-pressed={choicePace === "now"}
              className={choicePace === "now" ? "is-active" : ""}
              onClick={() => setChoicePace("now")}
            >
              Pay all now ({formatINR(activeChoice.cost)})
            </button>
            <button
              type="button"
              aria-pressed={choicePace === "split"}
              className={choicePace === "split" ? "is-active" : ""}
              onClick={() => setChoicePace("split")}
            >
              Pace 3 mo ({formatINR(Math.round(activeChoice.cost / 3))}/mo)
            </button>
            <button
              type="button"
              aria-pressed={choicePace === "wait"}
              className={choicePace === "wait" ? "is-active" : ""}
              onClick={() => setChoicePace("wait")}
            >
              Wait 15 days (₹0)
            </button>
          </div>

          <div className="dash-choice-verdict" aria-live="polite">
            <div>
              <small>Breathing room after choice</small>
              <strong>{formatINR(remainingAfterChoice)}</strong>
            </div>
            <p>
              {choicePace === "now"
                ? `Paying ${formatINR(activeChoice.cost)} upfront leaves ${formatINR(remainingAfterChoice)} for the next ${daysLeftInMonth} days and slows down "${activeChoice.affectedGoal}" by ~3 weeks.`
                : choicePace === "split"
                  ? `Pacing "${activeChoice.title}" at ${formatINR(choiceOutflow)}/mo keeps ${formatINR(remainingAfterChoice)} in your pocket this month so "${activeChoice.affectedGoal}" stays on track.`
                  : `Waiting 15 days on "${activeChoice.title}" keeps all ${formatINR(breathingRoom)} of your breathing room intact.`}
            </p>
          </div>
        </article>
      </section>

      {/* Goal Vaults */}
      <section className="dashboard-vaults-section" aria-label="Your Goal Vaults">
        <div className="dashboard-vaults-head">
          <div>
            <span className="story-eyebrow-note">Every rupee has a place to go</span>
            <h2>
              Your three active <em className="editorial-serif">goal vaults.</em>
            </h2>
          </div>
          <p>Move ₹500 straight into the plans you care about most.</p>
        </div>

        <div className="dashboard-vaults-grid">
          {session.goals.map((goal) => {
            const pct = Math.min(100, Math.round((goal.saved / goal.target) * 100));
            return (
              <article key={goal.id} className="vault-card">
                <div className="vault-card-top">
                  <span className="vault-note">{goal.subtitle}</span>
                  <span className="vault-pct">{pct}%</span>
                </div>

                <h3>{goal.title}</h3>

                <div className="vault-amounts">
                  <strong>{formatINR(goal.saved)}</strong>
                  <span>of {formatINR(goal.target)}</span>
                </div>

                <div className="vault-bar" aria-hidden="true">
                  <i style={{ width: `${pct}%` }} />
                </div>

                <button
                  type="button"
                  className="vault-drop-btn whitespace-nowrap shrink-0"
                  onClick={() => dropIntoGoal(goal.id, 500)}
                >
                  <TrendingUp size={13} /> Drop +₹500
                </button>
              </article>
            );
          })}
        </div>
      </section>

      {/* Recent Monthly Stream */}
      <section className="dashboard-stream-section" aria-label="Recent monthly money flow">
        <div className="dashboard-stream-head">
          <h3>Recent rupee flow</h3>
          <span className="story-eyebrow-note">This month</span>
        </div>
        <div className="dashboard-stream-list">
          {session.expenses.slice(0, 6).map((item) => (
            <div key={item.id} className="dashboard-stream-row">
              <div className="dashboard-stream-left">
                <i className={`mint-dot mint-dot--${item.category}`} />
                <b>{item.title}</b>
                <span className="dashboard-stream-cat">{item.category}</span>
              </div>
              <div className="dashboard-stream-right">
                <small>{item.dateLabel}</small>
                <strong>{formatINR(item.amount)}</strong>
              </div>
            </div>
          ))}
        </div>
      </section>
    </main>
  );
}

export function NotFoundPage() {
  return (
    <main className="not-found" id="main-content">
      <p className="story-eyebrow-note">404 · Page not found</p>
      <h1>
        This rupee took a <em className="editorial-serif">different path.</em>
      </h1>
      <PageTransitionLink className="primary-cta" href="/">
        Return home <ArrowRight size={16} />
      </PageTransitionLink>
    </main>
  );
}
