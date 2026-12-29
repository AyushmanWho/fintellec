import { memo, useEffect, useMemo, useState } from "react";
import { ArrowRight } from "lucide-react";
import { useNavigate } from "react-router";
import { PageTransitionLink } from "../motion/CinematicMotion";
import { computeMonthDaySnapshot, savePendingChoice } from "../lib/studentFinance";
import { updateStoryInteractiveState } from "./journey";
import { ChoiceMotionCard } from "../components/ChoiceMotionCard";
import { MonthlyPoolMotionCard } from "../components/MonthlyPoolMotionCard";

function ChapterSheetChrome() {
  return (
    <>
      <div className="story-sheet-underlay" aria-hidden="true" />
      <div className="story-sheet-surface" data-story-sheet aria-hidden="true">
        <span className="story-sheet-crest" data-story-crest />
      </div>
    </>
  );
}

/** Editorial chapters only. HomepageJourney owns the one persistent 3D scene. */
const StudentStoryWorld = memo(function StudentStoryWorld() {
  const navigate = useNavigate();
  const [monthDay, setMonthDay] = useState(1);

  const monthSnapshot = useMemo(() => computeMonthDaySnapshot(monthDay), [monthDay]);

  useEffect(() => {
    updateStoryInteractiveState({
      utilizationPct: monthSnapshot.utilizationPct,
      monthDay: monthSnapshot.day,
    });
  }, [monthSnapshot.day, monthSnapshot.utilizationPct]);

  const handleCarryToDashboard = (payload: { title: string; cost: number }) => {
    savePendingChoice(payload);
    navigate("/dashboard");
  };

  return (
    <div className="student-story">
      <section className="story-section story-life" id="student-life" aria-labelledby="life-title">
        <ChapterSheetChrome />
        <div className="story-copy story-copy--left">
          <h2 id="life-title">
            Student life is full of <em className="editorial-serif">moving parts.</em>
          </h2>
          <p>
            A new course, a laptop upgrade, a weekend trip with friends, and everyday coffee or
            metro rides all pull from the same monthly budget—long before the month is over.
          </p>

          <MonthlyPoolMotionCard
            monthDay={monthDay}
            onChangeDay={setMonthDay}
            snapshot={monthSnapshot}
          />
        </div>
      </section>

      <section
        className="story-section story-choice"
        id="the-choice"
        aria-labelledby="choice-title"
      >
        <ChapterSheetChrome />
        <div className="story-copy story-copy--right">
          <h2 id="choice-title">
            One choice can move <em className="editorial-serif">another goal.</em>
          </h2>
          <p>
            Watch how paying ₹8,500 all at once drops your daily limit to ₹7/day and stalls your
            Goa trip—while splitting the exact same buy keeps the month steady.
          </p>

          <ChoiceMotionCard onCarryToDashboard={handleCarryToDashboard} />
        </div>
      </section>

      <section className="story-section story-goals" id="your-plans" aria-labelledby="goals-title">
        <ChapterSheetChrome />
        <div className="story-copy story-copy--left">
          <h2 id="goals-title">
            Every rupee has a <em className="editorial-serif">place to go.</em>
          </h2>
          <p>
            Your bigger plans deserve a dedicated home alongside today’s spending—not whatever
            happens to be left over when the month ends.
          </p>
        </div>
      </section>

      <section className="story-section story-why" id="why-fintellec" aria-labelledby="why-title">
        <ChapterSheetChrome />
        <div className="story-copy story-copy--right">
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
        <ChapterSheetChrome />
        <div className="story-copy story-copy--center">
          <h2 id="final-title">
            Your next move <em className="editorial-serif">starts here.</em>
          </h2>
          <p>Give every rupee a direction that makes sense for your month.</p>
          <div className="final-cta-group">
            <PageTransitionLink className="primary-cta" href="/signin">
              Sign in to Web App <ArrowRight size={16} aria-hidden="true" />
            </PageTransitionLink>
            <PageTransitionLink className="secondary-cta" href="/app">
              Explore our app
            </PageTransitionLink>
          </div>
        </div>
      </section>
    </div>
  );
});

export default StudentStoryWorld;

