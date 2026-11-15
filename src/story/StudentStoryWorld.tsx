import { ArrowRight } from "lucide-react";
import { PageTransitionLink } from "../motion/CinematicMotion";

/** Editorial chapters only. HomepageJourney owns the one persistent 3D scene. */
export default function StudentStoryWorld() {
  return (
    <div className="student-story">
      <section className="story-section story-life" id="student-life" aria-labelledby="life-title">
        <div className="story-copy story-copy--left">
          <p className="section-kicker story-chapter-kicker">
            <span className="story-chapter-index">01</span> Life in motion
          </p>
          <h2 id="life-title">Student life is full of moving parts.</h2>
          <p>
            A new course. A laptop upgrade. A weekend away. Everyday spending. They all draw from
            the same place.
          </p>
        </div>
      </section>
      <section
        className="story-section story-choice"
        id="the-choice"
        aria-labelledby="choice-title"
      >
        <div className="story-copy story-copy--right">
          <p className="section-kicker story-chapter-kicker">
            <span className="story-chapter-index">02</span> A moment to think
          </p>
          <h2 id="choice-title">One choice can move another goal.</h2>
          <p>Sometimes what you choose today changes what becomes possible next.</p>
          <div className="story-path-copy" data-story-details>
            <span>
              <span className="story-detail-letter" aria-hidden="true">
                A
              </span>
              <span>
                <b>Enjoy it now.</b> One direction.
              </span>
            </span>
            <span>
              <span className="story-detail-letter" aria-hidden="true">
                B
              </span>
              <span>
                <b>Keep something for later.</b> Another possibility.
              </span>
            </span>
          </div>
        </div>
      </section>
      <section className="story-section story-goals" id="your-plans" aria-labelledby="goals-title">
        <div className="story-copy story-copy--left">
          <p className="section-kicker story-chapter-kicker">
            <span className="story-chapter-index">03</span> Your plans, your priorities
          </p>
          <h2 id="goals-title">Keep what matters in view.</h2>
          <p>Your plans deserve a place alongside today’s spending.</p>
          <div className="story-destinations" data-story-details>
            <span>
              <span>
                <b>Learn</b> A new skill, course or opportunity.
              </span>
            </span>
            <span>
              <span>
                <b>Explore</b> Travel and personal experiences.
              </span>
            </span>
            <span>
              <span>
                <b>Keep back</b> A little financial breathing room.
              </span>
            </span>
          </div>
        </div>
      </section>
      <section className="story-section story-why" id="why-fintellec" aria-labelledby="why-title">
        <div className="story-copy story-copy--right">
          <p className="section-kicker story-chapter-kicker">
            <span className="story-chapter-index">04</span> A different way to think
          </p>
          <h2 id="why-title">More clarity. Less guesswork.</h2>
          <p>
            Fintellec helps you compare choices and understand what they could mean for the plans
            that matter to you.
          </p>
          <div className="story-capabilities" data-story-details>
            <p>
              <span>01</span> Compare payment choices.
            </p>
            <p>
              <span>02</span> Understand how spending can shift your goals.
            </p>
            <p>
              <span>03</span> Think beyond the immediate purchase.
            </p>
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
            <img src="/fintellec-mark.png" alt="" /> FINTELLEC
          </a>
          <p className="section-kicker story-chapter-kicker">
            <span className="story-chapter-index">05</span> Your direction
          </p>
          <h2 id="final-title">Your next move starts here.</h2>
          <p>Give your money a direction that makes sense for you.</p>
          <PageTransitionLink className="primary-cta" href="/student">
            Explore the student experience <ArrowRight size={18} />
          </PageTransitionLink>
        </div>
      </section>
    </div>
  );
}
