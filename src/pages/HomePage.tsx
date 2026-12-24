import { memo, useEffect, useRef, useState } from "react";
import { ArrowDown, ArrowRight } from "lucide-react";
import { useLocation } from "react-router";
import { HomepageJourney } from "../story/HomepageJourney";
import StudentStoryWorld from "../story/StudentStoryWorld";
import {
  PageTransitionLink,
  useCinematicMotion,
  useMotionPreferences,
} from "../motion/CinematicMotion";
import {
  HERO_HEADLINE,
  HERO_INTRO_TIMELINE,
  HERO_SCENE_READY_EVENT,
  HERO_TYPE_COMPLETE_EVENT,
  type TypewriterFrame,
  getTypewriterEndMs,
  getTypewriterFrame,
  shouldSkipHeroIntro,
} from "../lib/heroIntro";
import { glideToChapter } from "../lib/chapterTransitions";

function framesEqual(a: TypewriterFrame, b: TypewriterFrame): boolean {
  return (
    a.line1 === b.line1 &&
    a.line2Prefix === b.line2Prefix &&
    a.line2Emphasis === b.line2Emphasis &&
    a.hasStartedLine2 === b.hasStartedLine2 &&
    a.showCursor === b.showCursor &&
    a.cursorBlink === b.cursorBlink &&
    a.done === b.done
  );
}

const HeroTypewriterHeadline = memo(function HeroTypewriterHeadline({
  skipIntro,
}: {
  skipIntro: boolean;
}) {
  const [typed, setTyped] = useState<TypewriterFrame>(() =>
    getTypewriterFrame(skipIntro ? 9999 : 0, skipIntro),
  );
  const typeCompleteSent = useRef(false);

  useEffect(() => {
    typeCompleteSent.current = false;
    if (skipIntro) {
      setTyped(getTypewriterFrame(9999, true));
      window.dispatchEvent(new CustomEvent(HERO_TYPE_COMPLETE_EVENT));
      return;
    }

    const endMs = getTypewriterEndMs();
    const totalMs = endMs + HERO_INTRO_TIMELINE.cursorHoldAfterTypeMs + 80;
    let rafId = 0;
    let started = false;
    let lastFrame = getTypewriterFrame(0, false);
    setTyped(lastFrame);

    const notifyTypeComplete = () => {
      if (typeCompleteSent.current) return;
      typeCompleteSent.current = true;
      window.dispatchEvent(new CustomEvent(HERO_TYPE_COMPLETE_EVENT));
    };

    const finishImmediately = () => {
      if (window.scrollY > 40) {
        started = true;
        window.cancelAnimationFrame(rafId);
        const doneFrame = getTypewriterFrame(totalMs, false);
        lastFrame = doneFrame;
        setTyped(doneFrame);
        notifyTypeComplete();
      }
    };

    const startTyping = () => {
      if (started) return;
      started = true;
      const start = performance.now();
      const tick = () => {
        const next = performance.now() - start;
        const nextFrame = getTypewriterFrame(next, false);
        if (!framesEqual(lastFrame, nextFrame)) {
          lastFrame = nextFrame;
          setTyped(nextFrame);
        }
        if (next >= endMs) {
          notifyTypeComplete();
        }
        if (next < totalMs) {
          rafId = window.requestAnimationFrame(tick);
        }
      };
      rafId = window.requestAnimationFrame(tick);
    };

    const fallbackTimer = window.setTimeout(startTyping, 1100);
    window.addEventListener(HERO_SCENE_READY_EVENT, startTyping, { once: true });
    window.addEventListener("scroll", finishImmediately, { passive: true });
    return () => {
      window.clearTimeout(fallbackTimer);
      window.cancelAnimationFrame(rafId);
      window.removeEventListener(HERO_SCENE_READY_EVENT, startTyping);
      window.removeEventListener("scroll", finishImmediately);
    };
  }, [skipIntro]);

  return (
    <h1 className="hero-headline-stage">
      <span className="sr-only">
        {HERO_HEADLINE.line1} {HERO_HEADLINE.line2Prefix}
        {HERO_HEADLINE.line2Emphasis}
      </span>
      {/* Invisible spacer reserves exact 2-line height & width (CLS = 0) */}
      <span className="hero-headline-ghost" aria-hidden="true">
        {HERO_HEADLINE.line1}
        <br />
        {HERO_HEADLINE.line2Prefix}
        <em className="editorial-serif">{HERO_HEADLINE.line2Emphasis}</em>
      </span>
      {/* Live editorial typewriter overlay with blinking cursor */}
      <span className="hero-headline-typed" aria-hidden="true">
        {typed.line1}
        {!typed.hasStartedLine2 && typed.showCursor && (
          <span className={`hero-type-cursor ${typed.cursorBlink ? "is-blinking" : ""}`} />
        )}
        <br />
        {typed.line2Prefix}
        {typed.line2Emphasis && <em className="editorial-serif">{typed.line2Emphasis}</em>}
        {typed.hasStartedLine2 && typed.showCursor && (
          <span className={`hero-type-cursor ${typed.cursorBlink ? "is-blinking" : ""}`} />
        )}
      </span>
    </h1>
  );
});

export default function HomePage() {
  const app = useRef<HTMLDivElement>(null);
  const location = useLocation();
  const { reducedMotion } = useMotionPreferences();
  const skipIntro = shouldSkipHeroIntro(reducedMotion, location.search);
  const playIntro = !skipIntro;

  useCinematicMotion(app, { introOverride: playIntro });

  return (
    <div className="homepage" ref={app}>
      <HomepageJourney root={app} playIntro={playIntro} />
      <main>
        <section className="hero" id="top" data-motion-section="hero">
          <div className="hero-copy">
            <HeroTypewriterHeadline skipIntro={skipIntro} />
            <p className="hero-support">
              Fintellec helps students understand where their money is going every month—so before a
              rupee leaves your hand, you can see the story it builds.
            </p>
            <div className="hero-cta-group">
              <PageTransitionLink className="primary-cta" href="/signin">
                Open Web App <ArrowRight size={16} />
              </PageTransitionLink>
              <PageTransitionLink className="secondary-cta" href="/app">
                Explore our app
              </PageTransitionLink>
            </div>
          </div>
          <div className="coin-canvas hero-coin-anchor" id="hero-coin-anchor" aria-hidden="true" />
          <div className="hero-footer">
            <span>A clearer way to think before you spend</span>
            <a
              href="#student-life"
              onClick={(event) => {
                event.preventDefault();
                glideToChapter("student-life", reducedMotion);
              }}
            >
              Follow the rupee <ArrowDown size={14} />
            </a>
          </div>
        </section>

        <StudentStoryWorld />
      </main>
    </div>
  );
}
