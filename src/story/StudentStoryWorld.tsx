import { ArrowRight } from "lucide-react";
import { PageTransitionLink } from "../motion/CinematicMotion";

/** Editorial chapters only. HomepageJourney owns the one persistent 3D scene. */
export default function StudentStoryWorld() {
  return (
    <div className="student-story">
      <section className="story-section story-life" id="student-life" aria-labelledby="life-title">
        <div className="story-copy story-copy--left">
          <p className="story-eyebrow-note">The monthly reality</p>
          <h2 id="life-title">
            Student life is full of <em className="editorial-serif">moving parts.</em>
          </h2>
          <p>
            A new course, a laptop upgrade, a weekend trip with friends, and everyday coffee or
            metro rides all pull from the same monthly pool—long before the month is over.
          </p>

          <div className="story-month-contrast" data-story-details>
            <div>
              <small>1st of the month</small>
              <strong>₹18,000 feels infinite</strong>
            </div>
            <div>
              <small>25th of the month</small>
              <strong>₹1,140 left for 6 days</strong>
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
          <p className="story-eyebrow-note">The 5-second pause</p>
          <h2 id="choice-title">
            One choice can move <em className="editorial-serif">another goal.</em>
          </h2>
          <p>
            Every rupee you commit today reshapes what remains for next month. Seeing both paths
            side by side turns an impulse into a calm, conscious decision.
          </p>
          <div className="story-tradeoff-ledger" data-story-details>
            <div className="story-tradeoff-line">
              <span>Pay ₹8,500 all at once today</span>
              <strong>Shifts semester trip back 3 weeks</strong>
            </div>
            <div className="story-tradeoff-line story-tradeoff-line--mint">
              <span>Pace it over 3 months</span>
              <strong>Keeps ₹5,600 breathing room intact</strong>
            </div>
          </div>
        </div>
      </section>

      <section className="story-section story-goals" id="your-plans" aria-labelledby="goals-title">
        <div className="story-copy story-copy--left">
          <p className="story-eyebrow-note">Your three vaults</p>
          <h2 id="goals-title">
            Every rupee has a <em className="editorial-serif">place to go.</em>
          </h2>
          <p>
            Your bigger plans deserve a dedicated home alongside today’s spending—not whatever
            happens to be left over when the month ends.
          </p>

          <div className="story-vault-strip" data-story-details>
            <div>
              <b>Learn</b>
              <span>Courses, cohorts &amp; creative tools</span>
            </div>
            <div>
              <b>Explore</b>
              <span>The semester trip with friends</span>
            </div>
            <div>
              <b>Keep back</b>
              <span>An untouchable rainy-day cushion</span>
            </div>
          </div>
        </div>
      </section>

      <section className="story-section story-why" id="why-fintellec" aria-labelledby="why-title">
        <div className="story-copy story-copy--right">
          <p className="story-eyebrow-note story-eyebrow-note--light">Why we built it</p>
          <h2 id="why-title">
            Understand where your money goes <em className="editorial-serif">every month.</em>
          </h2>
          <p>
            This app helps students understand where their money is going every month. Most apps
            only hand you a receipt after your balance hits zero—Fintellec gives you clarity while
            the choice is still in your hand.
          </p>
          <p className="story-quiet-signature" data-story-details>
            No spreadsheets · No bank jargon · Built for campus life
          </p>
        </div>
      </section>

      <section
        className="story-section story-final"
        id="your-direction"
        aria-labelledby="final-title"
      >
        <div className="story-copy story-copy--center">
          <h2 id="final-title">
            Your next move <em className="editorial-serif">starts here.</em>
          </h2>
          <p>Give every rupee a direction that makes sense for your month.</p>
          <div className="final-cta-group">
            <PageTransitionLink className="primary-cta" href="/signin">
              Sign in to Web App <ArrowRight size={16} />
            </PageTransitionLink>
            <PageTransitionLink className="secondary-cta" href="/app">
              Explore our app
            </PageTransitionLink>
          </div>
        </div>
      </section>
    </div>
  );
}
