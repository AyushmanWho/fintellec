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
        <p className="section-kicker">Made for student life</p>
        <h1>See where today’s choices can take you.</h1>
        <p>
          Fintellec helps you compare payment choices, understand the trade-off, and keep the plans
          that matter in view.
        </p>
        <PageTransitionLink className="primary-cta" href="/student">
          Explore the student experience <ArrowRight size={18} />
        </PageTransitionLink>
      </section>
      <section className="product-principles" aria-label="Fintellec student capabilities">
        <p>Compare full payment and EMI without judgment.</p>
        <p>See how one purchase can shift another goal.</p>
        <p>Think beyond the immediate transaction.</p>
      </section>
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
        <p className="section-kicker">How it works / Made for student life</p>
        <h1>A moment to think before your next move.</h1>
        <p>
          Start with a purchase you’re considering. Compare how you could pay. See what each choice
          could mean for the plans that matter to you.
        </p>
        <PageTransitionLink className="primary-cta" href="/student">
          Try the student experience <ArrowRight size={18} />
        </PageTransitionLink>
      </section>
      <section className="how-student-steps" aria-label="Three steps to compare a choice">
        <p>
          <span>01 / Name the choice</span>A laptop, a course, a weekend away. Start with what’s on
          your mind.
        </p>
        <p>
          <span>02 / Explore the trade-off</span>Compare upfront payment, EMI, or waiting a little
          longer.
        </p>
        <p>
          <span>03 / Keep your plans in view</span>See the illustrative impact on savings, travel,
          and breathing room.
        </p>
      </section>
    </main>
  );
}

export function NotFoundPage() {
  return (
    <main className="not-found">
      <p className="section-kicker">404 / Direction unavailable</p>
      <h1>This rupee took a different path.</h1>
      <PageTransitionLink className="primary-cta" href="/">
        Return home <ArrowRight size={18} />
      </PageTransitionLink>
    </main>
  );
}
