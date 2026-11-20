import { useState } from "react";
import { ArrowRight } from "lucide-react";
import { PageTransitionLink } from "../motion/CinematicMotion";
import { formatRupees } from "../world/WorldState";

const CHAPTER_ONE_ITEMS = [
  { id: "course", label: "Frontend & Design Systems Cohort", category: "Learn", cost: 4500 },
  { id: "laptop", label: "MacBook Air 6-Month EMI", category: "Hardware", cost: 8000 },
  { id: "trip", label: "Weekend Mountain Transit", category: "Explore", cost: 3500 },
  { id: "daily", label: "Campus Living & Essentials", category: "Living", cost: 7500 },
] as const;

const PRIORITY_PROFILES = [
  {
    id: "balanced",
    label: "Balanced Pace",
    learn: 38,
    explore: 28,
    reserve: 34,
    summary: "Keeps ₹8,840/mo in reserve while funding skill growth.",
  },
  {
    id: "skill",
    label: "Skill Sprint",
    learn: 52,
    explore: 18,
    reserve: 30,
    summary: "Accelerates certification & hardware upgrades by 2.1 months.",
  },
  {
    id: "buffer",
    label: "Safety First",
    learn: 26,
    explore: 20,
    reserve: 54,
    summary: "Locks in a 4-month emergency runway before discretionary spend.",
  },
] as const;

/** Editorial chapters only. HomepageJourney owns the one persistent 3D scene. */
export default function StudentStoryWorld() {
  const [activeDraws, setActiveDraws] = useState<Record<string, boolean>>({
    course: true,
    laptop: true,
    trip: false,
    daily: true,
  });
  const [selectedPath, setSelectedPath] = useState<"A" | "B">("B");
  const [priorityIndex, setPriorityIndex] = useState(0);

  const monthlyAllowance = 26000;
  const committedTotal = CHAPTER_ONE_ITEMS.reduce(
    (sum, item) => sum + (activeDraws[item.id] ? item.cost : 0),
    0,
  );
  const remainingRoom = Math.max(0, monthlyAllowance - committedTotal);
  const utilizationPct = Math.min(100, Math.round((committedTotal / monthlyAllowance) * 100));

  const activeProfile = PRIORITY_PROFILES[priorityIndex] ?? PRIORITY_PROFILES[0];

  const toggleDraw = (id: string) => {
    setActiveDraws((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  return (
    <div className="student-story">
      <section className="story-section story-life" id="student-life" aria-labelledby="life-title">
        <div className="story-copy story-copy--left">
          <h2 id="life-title">Student life is full of moving parts.</h2>
          <p>
            A new course. A laptop upgrade. A weekend away. Everyday spending. They all draw from
            the same monthly pool.
          </p>

          <div className="chapter-specimen" data-story-details>
            <div className="specimen-header">
              <span>Monthly Pool · {formatRupees(monthlyAllowance)}</span>
              <strong className="specimen-mono">
                {formatRupees(remainingRoom)} breathing room
              </strong>
            </div>
            <div className="specimen-bar" aria-hidden="true">
              <i style={{ width: `${utilizationPct}%` }} />
            </div>
            <div className="specimen-list" role="group" aria-label="Toggle monthly student draws">
              {CHAPTER_ONE_ITEMS.map((item) => {
                const active = Boolean(activeDraws[item.id]);
                return (
                  <button
                    key={item.id}
                    type="button"
                    aria-pressed={active}
                    className={`specimen-row-btn ${active ? "is-active" : ""}`}
                    onClick={() => toggleDraw(item.id)}
                  >
                    <span className="specimen-row-title">
                      <span className="specimen-indicator" aria-hidden="true" />
                      <span>{item.label}</span>
                    </span>
                    <span className="specimen-row-meta">
                      <small>{item.category}</small>
                      <strong>{formatRupees(item.cost)}</strong>
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      <section
        className="story-section story-choice"
        id="the-choice"
        aria-labelledby="choice-title"
      >
        <div className="story-copy story-copy--right">
          <h2 id="choice-title">One choice can move another goal.</h2>
          <p>Sometimes what you choose today changes what becomes possible next.</p>
          <div className="story-path-copy" data-story-details>
            <div className="story-path-selector" role="group" aria-label="Compare decision paths">
              <button
                type="button"
                aria-pressed={selectedPath === "A"}
                className={`story-path-card ${selectedPath === "A" ? "is-selected" : ""}`}
                onClick={() => setSelectedPath("A")}
              >
                <span className="story-detail-letter" aria-hidden="true">
                  A
                </span>
                <div>
                  <b>Enjoy it now · Full Upfront</b>
                  <p>Immediate ownership, sharper drop in liquid cash.</p>
                </div>
              </button>
              <button
                type="button"
                aria-pressed={selectedPath === "B"}
                className={`story-path-card ${selectedPath === "B" ? "is-selected" : ""}`}
                onClick={() => setSelectedPath("B")}
              >
                <span className="story-detail-letter" aria-hidden="true">
                  B
                </span>
                <div>
                  <b>Keep room for later · Paced EMI / Wait</b>
                  <p>Preserves monthly buffer while keeping travel &amp; courses on track.</p>
                </div>
              </button>
            </div>

            <div className="specimen-readout-grid" aria-live="polite">
              <div>
                <span>Immediate Cash Left</span>
                <strong>{selectedPath === "A" ? "₹52,000" : "₹1,08,667"}</strong>
              </div>
              <div>
                <span>Monthly Outflow</span>
                <strong className="mint-ink">
                  {selectedPath === "A" ? "₹68,000 once" : "₹11,333 / mo"}
                </strong>
              </div>
              <div>
                <span>Goal Shift</span>
                <strong>{selectedPath === "A" ? "+3.8 months" : "+1.2 months"}</strong>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="story-section story-goals" id="your-plans" aria-labelledby="goals-title">
        <div className="story-copy story-copy--left">
          <h2 id="goals-title">Keep what matters in view.</h2>
          <p>Your plans deserve a place alongside today’s spending.</p>

          <div className="story-destinations" data-story-details>
            <div className="priority-tabs" role="group" aria-label="Allocation priority mode">
              {PRIORITY_PROFILES.map((profile, idx) => (
                <button
                  key={profile.id}
                  type="button"
                  aria-pressed={priorityIndex === idx}
                  className={`priority-tab whitespace-nowrap shrink-0 ${
                    priorityIndex === idx ? "is-active" : ""
                  }`}
                  onClick={() => setPriorityIndex(idx)}
                >
                  {profile.label}
                </button>
              ))}
            </div>

            <div className="priority-bars">
              <div className="priority-bar-row">
                <div className="priority-bar-label">
                  <b>Learn</b>
                  <span>A new skill, course or opportunity</span>
                  <strong>{activeProfile.learn}%</strong>
                </div>
                <div className="priority-track">
                  <i style={{ width: `${activeProfile.learn}%` }} />
                </div>
              </div>
              <div className="priority-bar-row">
                <div className="priority-bar-label">
                  <b>Explore</b>
                  <span>Travel and personal experiences</span>
                  <strong>{activeProfile.explore}%</strong>
                </div>
                <div className="priority-track">
                  <i style={{ width: `${activeProfile.explore}%` }} />
                </div>
              </div>
              <div className="priority-bar-row">
                <div className="priority-bar-label">
                  <b>Keep back</b>
                  <span>A little financial breathing room</span>
                  <strong>{activeProfile.reserve}%</strong>
                </div>
                <div className="priority-track">
                  <i className="is-mint" style={{ width: `${activeProfile.reserve}%` }} />
                </div>
              </div>
            </div>
            <p className="priority-caption">{activeProfile.summary}</p>
          </div>
        </div>
      </section>

      <section className="story-section story-why" id="why-fintellec" aria-labelledby="why-title">
        <div className="story-copy story-copy--right">
          <h2 id="why-title">More clarity. Less guesswork.</h2>
          <p>
            Fintellec helps you compare choices and understand what they could mean for the plans
            that matter to you.
          </p>
          <div className="story-capabilities" data-story-details>
            <div className="capability-item">
              <span className="capability-index">01</span>
              <div>
                <strong>Compare payment choices side by side.</strong>
                <small>Upfront · 3M / 6M EMI · 45-Day Savings Lockout</small>
              </div>
            </div>
            <div className="capability-item">
              <span className="capability-index">02</span>
              <div>
                <strong>Understand how spending shifts your goals.</strong>
                <small>Live timeline delta across savings, travel, and reserve</small>
              </div>
            </div>
            <div className="capability-item">
              <span className="capability-index">03</span>
              <div>
                <strong>Think beyond the immediate purchase.</strong>
                <small>12-month trajectory modeling for students &amp; founders</small>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section
        className="story-section story-final"
        id="your-direction"
        aria-labelledby="final-title"
      >
        <div className="story-copy story-copy--center">
          <a
            className="story-final-wordmark"
            href="#top"
            aria-label="Fintellec, back to the beginning"
          >
            <img src="/fintellec-mark.png" alt="" referrerPolicy="no-referrer" /> FINTELLEC
          </a>
          <h2 id="final-title">Your next move starts here.</h2>
          <p>Give your money a direction that makes sense for you.</p>
          <div className="final-cta-group">
            <PageTransitionLink className="primary-cta" href="/student">
              Explore the student experience <ArrowRight size={16} />
            </PageTransitionLink>
            <PageTransitionLink className="secondary-cta" href="/business">
              Explore business runway
            </PageTransitionLink>
          </div>
        </div>
      </section>
    </div>
  );
}
