import { useEffect, useRef, useState } from "react";
import { ArrowDown, ArrowRight } from "lucide-react";
import { HomepageJourney } from "../story/HomepageJourney";
import StudentStoryWorld from "../story/StudentStoryWorld";
import {
  PageTransitionLink,
  useCinematicMotion,
  useMotionPreferences,
} from "../motion/CinematicMotion";

export default function HomePage() {
  const app = useRef<HTMLDivElement>(null);
  const { shouldPlayIntro } = useMotionPreferences();
  const [playIntro] = useState(() => {
    try {
      return shouldPlayIntro && sessionStorage.getItem("fintellec:homepage-visited") !== "true";
    } catch {
      return shouldPlayIntro;
    }
  });
  useEffect(() => {
    const timer = window.setTimeout(() => {
      try {
        sessionStorage.setItem("fintellec:homepage-visited", "true");
      } catch {
        /* Private browsing. */
      }
    }, 50);
    return () => clearTimeout(timer);
  }, []);
  useCinematicMotion(app, { introOverride: playIntro });

  return (
    <div className="homepage" ref={app}>
      <HomepageJourney root={app} playIntro={playIntro} />
      <main>
        <section className="hero" id="top" data-motion-section="hero">
          <div className="hero-copy">
            <h1>
              Every rupee has
              <br />a <em className="editorial-serif">place to go.</em>
            </h1>
            <p className="hero-support">
              Fintellec helps students understand where their money is going every month—so before a
              rupee leaves your hand, you can see the story it builds.
            </p>
            <div className="hero-cta-group">
              <PageTransitionLink className="primary-cta" href="/signin">
                Open Web App <ArrowRight size={16} />
              </PageTransitionLink>
              <PageTransitionLink className="secondary-cta" href="/app">
                See how it works
              </PageTransitionLink>
            </div>
          </div>
          <div className="coin-canvas hero-coin-anchor" id="hero-coin-anchor" aria-hidden="true" />
          <div className="hero-footer">
            <span>A clearer way to think before you spend</span>
            <a href="#student-life">
              Follow the rupee <ArrowDown size={14} />
            </a>
          </div>
        </section>

        <StudentStoryWorld />
      </main>
    </div>
  );
}
