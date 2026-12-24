import { useState } from "react";
import { ArrowRight } from "lucide-react";
import { PageTransitionLink } from "../motion/CinematicMotion";
import { DashboardWorkspace } from "../components/dashboard/DashboardWorkspace";
import { WalletLoginPage } from "../components/auth/WalletLoginPage";
import { NewUserOnboarding } from "../components/onboarding/NewUserOnboarding";
import { formatINR } from "../lib/studentFinance";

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

export function ContactUsPage() {
  const [sent, setSent] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [topic, setTopic] = useState("Product feedback");
  const [message, setMessage] = useState("");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !email.trim() || !message.trim()) return;
    setSent(true);
  };

  return (
    <main className="legal-page" id="main-content">
      <header className="legal-header">
        <p className="story-eyebrow-note">Contact us</p>
        <h1>
          Every question gets a <em className="editorial-serif">real human reply.</em>
        </h1>
        <p>
          Whether you are a student trying Fintellec for the first time, a campus community lead,
          or sharing a feature idea—reach out directly and we’ll respond within a day.
        </p>
      </header>

      <div className="legal-layout">
        <aside className="legal-notice">
          <p className="story-eyebrow-note">Direct channels</p>
          <p>
            <strong>Support &amp; Campus Desk</strong>
            <br />
            <a href="mailto:hello@fintellec.app" className="underline underline-offset-2">
              hello@fintellec.app
            </a>
          </p>
          <p>
            Based in New Delhi · Built for students across India managing real monthly pools, trips,
            and shared expenses.
          </p>
          <PageTransitionLink className="primary-cta" href="/signin">
            Open Web App <ArrowRight size={15} />
          </PageTransitionLink>
        </aside>

        <div className="rounded-3xl border border-slate-200/90 bg-white p-6 sm:p-8 shadow-xs">
          {sent ? (
            <div className="space-y-4 py-6">
              <span className="inline-flex items-center px-3 py-1 rounded-full bg-teal-50 text-teal-800 text-xs font-semibold">
                Message received
              </span>
              <h2 className="text-2xl font-semibold text-slate-950 tracking-tight">
                Thanks, {name}. We’ll get back to you soon.
              </h2>
              <p className="text-sm text-slate-600 leading-relaxed">
                Your note regarding <strong className="text-slate-900">{topic}</strong> has been
                logged for <span className="font-mono text-slate-800">{email}</span>.
              </p>
              <button
                type="button"
                onClick={() => {
                  setSent(false);
                  setMessage("");
                }}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-slate-300 text-xs font-semibold text-slate-800 hover:border-slate-950 transition-colors"
              >
                Send another message
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="space-y-1.5 block">
                  <span className="text-xs font-medium text-slate-700">Your name</span>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Ayushman Gupta"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm text-slate-950 bg-slate-50/40 focus:outline-none focus:border-slate-950"
                  />
                </label>
                <label className="space-y-1.5 block">
                  <span className="text-xs font-medium text-slate-700">Email address</span>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@campus.edu"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm text-slate-950 bg-slate-50/40 focus:outline-none focus:border-slate-950"
                  />
                </label>
              </div>

              <div className="space-y-1.5">
                <span className="text-xs font-medium text-slate-700">Topic</span>
                <div className="flex flex-wrap gap-2">
                  {["Product feedback", "Student pass help", "Campus partnership", "Bug report"].map(
                    (opt) => (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => setTopic(opt)}
                        aria-pressed={topic === opt}
                        className={`px-3 py-1.5 rounded-xl border text-xs font-medium transition-colors ${
                          topic === opt
                            ? "bg-slate-950 text-white border-slate-950"
                            : "bg-white text-slate-700 border-slate-200 hover:border-slate-400"
                        }`}
                      >
                        {opt}
                      </button>
                    ),
                  )}
                </div>
              </div>

              <label className="space-y-1.5 block">
                <span className="text-xs font-medium text-slate-700">Message</span>
                <textarea
                  required
                  rows={4}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Tell us what you’d like to build, fix, or ask..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm text-slate-950 bg-slate-50/40 focus:outline-none focus:border-slate-950 resize-none"
                />
              </label>

              <button
                type="submit"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-slate-950 text-white text-sm font-semibold hover:bg-slate-800 transition-colors"
              >
                Send message <ArrowRight size={15} />
              </button>
            </form>
          )}
        </div>
      </div>
    </main>
  );
}

export function SignInPage() {
  return <WalletLoginPage />;
}

export function OnboardingPage() {
  return <NewUserOnboarding />;
}

export function DashboardPage() {
  return <DashboardWorkspace />;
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
