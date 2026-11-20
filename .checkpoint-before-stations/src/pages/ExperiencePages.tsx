import { lazy, Suspense } from "react";
import { ArrowRight } from "lucide-react";
import { PageTransitionLink } from "../motion/CinematicMotion";

const FocusedExperience = lazy(() => import("../world/FocusedExperience"));

function ExperienceRoute({ kind }: { kind: "product" | "student" | "business" | "how" }) {
  return (
    <Suspense
      fallback={
        <div
          className="route-loading"
          role="status"
          aria-label="Loading the interactive experience"
        >
          <span className="section-kicker">Fintellec / Interactive experience</span>
          <div className="loading-line loading-line--title" />
          <div className="loading-line" />
          <div className="loading-line loading-line--short" />
          <p>Preparing your experience.</p>
        </div>
      }
    >
      <FocusedExperience kind={kind} />
    </Suspense>
  );
}

export function ProductPage() {
  return (
    <main className="student-product-intro">
      <section className="product-intro-hero">
        <p className="section-kicker">01 · Product Architecture / Spatial Financial Clarity</p>
        <h1>See where today’s choices can take you.</h1>
        <p>
          Fintellec combines interactive 12-month liquidity modeling with spatial 3D visualization—so
          students and founders can compare payment structures, understand trade-offs, and keep
          priorities in view.
        </p>
        <div className="hero-cta-group">
          <PageTransitionLink className="primary-cta" href="/student">
            Explore the student experience <ArrowRight size={16} />
          </PageTransitionLink>
          <PageTransitionLink className="secondary-cta" href="/business">
            Explore business runway
          </PageTransitionLink>
        </div>
      </section>
      <section className="product-principles" aria-label="Fintellec student capabilities">
        <div className="principle-cell">
          <span className="principle-index">01 · PAYMENT CLARITY</span>
          <h3>Compare full payment and EMI without judgment.</h3>
          <p>
            Test upfront cash outlays against 3-month and 6-month structured payments or a 45-day
            cooling-off lockout.
          </p>
        </div>
        <div className="principle-cell">
          <span className="principle-index">02 · GOAL VELOCITY</span>
          <h3>See how one purchase can shift another goal.</h3>
          <p>
            Measure exact timeline shifts in months across your learning, travel, and emergency
            reserve allocations.
          </p>
        </div>
        <div className="principle-cell">
          <span className="principle-index">03 · RUNWAY INTELLIGENCE</span>
          <h3>Think beyond the immediate transaction.</h3>
          <p>
            Stress-test recurring commitments against conservative (−30%), baseline, and aggressive
            (+20%) revenue scenarios.
          </p>
        </div>
      </section>
      <ExperienceRoute kind="product" />
    </main>
  );
}

export function StudentPage() {
  return <ExperienceRoute kind="student" />;
}

export function BusinessPage() {
  return <ExperienceRoute kind="business" />;
}

export function HowItWorksPage() {
  return (
    <main className="student-product-intro">
      <section className="product-intro-hero">
        <p className="section-kicker">02 · Methodology / Made for student life</p>
        <h1>A moment to think before your next move.</h1>
        <p>
          Start with a purchase you’re considering. Compare how you could pay. See what each choice
          could mean for the plans that matter to you.
        </p>
        <div className="hero-cta-group">
          <PageTransitionLink className="primary-cta" href="/student">
            Try the student experience <ArrowRight size={16} />
          </PageTransitionLink>
          <PageTransitionLink className="secondary-cta" href="/product">
            Inspect 12-month trajectory
          </PageTransitionLink>
        </div>
      </section>
      <section className="how-student-steps" aria-label="Three steps to compare a choice">
        <p>
          <span>01 / Name the choice</span>
          <span>
            A laptop, a course, a weekend away, or a studio software commitment. Start with what’s
            on your mind or pick a calibrated preset.
          </span>
        </p>
        <p>
          <span>02 / Explore the trade-off</span>
          <span>
            Compare upfront payment, 3- or 6-month EMI, or waiting 45 days—and watch the 3D
            decision path respond in real time.
          </span>
        </p>
        <p>
          <span>03 / Keep your plans in view</span>
          <span>
            Inspect the exact tabular impact on savings, travel, and safety buffer runway before you
            commit a single rupee.
          </span>
        </p>
      </section>
      <ExperienceRoute kind="how" />
    </main>
  );
}

export function NotFoundPage() {
  return (
    <main className="not-found">
      <p className="section-kicker">404 / Direction unavailable</p>
      <h1>This rupee took a different path.</h1>
      <PageTransitionLink className="primary-cta" href="/">
        Return home <ArrowRight size={16} />
      </PageTransitionLink>
    </main>
  );
}
