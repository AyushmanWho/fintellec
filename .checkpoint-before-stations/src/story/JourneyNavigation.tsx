import { useEffect, useRef, useState, type RefObject } from "react";
import { ArrowDown, ArrowUp } from "lucide-react";
import { useMotionPreferences } from "../motion/CinematicMotion";
import type { JourneyLayout } from "./useHomepageJourney";

const chapters = [
  { id: "top", label: "The beginning" },
  { id: "student-life", label: "Student life" },
  { id: "the-choice", label: "Your choices" },
  { id: "your-plans", label: "What matters" },
  { id: "why-fintellec", label: "A little clarity" },
  { id: "your-direction", label: "Your next move" },
];

/** Shares the coin's measured scroll signal; no second scroll loop or scene. */
export function JourneyNavigation({ root }: { root: RefObject<HTMLElement | null> }) {
  const [active, setActive] = useState(0);
  const [visible, setVisible] = useState(false);
  const navigation = useRef<HTMLElement>(null);
  const { reducedMotion } = useMotionPreferences();
  const last = active === chapters.length - 1;
  const next = last ? 0 : active + 1;

  useEffect(() => {
    const page = root.current;
    if (!page) return;
    const update = (event: Event) => {
      const { chapter, scrollY, height } = (event as CustomEvent<JourneyLayout>).detail;
      setActive(Math.min(chapters.length - 1, Math.floor(chapter + 0.35)));
      setVisible(scrollY > height * 0.42);
      navigation.current?.style.setProperty("--chapter-progress", String(chapter / 5));
    };
    page.addEventListener("journeychange", update);
    return () => page.removeEventListener("journeychange", update);
  }, [root]);

  function goTo(index: number) {
    const section = document.getElementById(chapters[index].id);
    if (!section) return;
    const maxScroll = document.documentElement.scrollHeight - window.innerHeight;
    const top = Math.min(maxScroll, section.getBoundingClientRect().top + window.scrollY);
    window.scrollTo({ top, behavior: reducedMotion ? "instant" : "smooth" });
    // Keyboard users land on the chapter they selected, not an offscreen dock.
    const heading = section.querySelector<HTMLElement>("h1, h2");
    if (heading) {
      heading.tabIndex = -1;
      heading.focus({ preventScroll: true });
    }
  }

  return (
    <nav
      ref={navigation}
      className={`journey-navigation ${visible ? "is-visible" : ""} ${active === 4 ? "is-dark" : ""}`}
      aria-label={`Homepage chapters. Current chapter: ${chapters[active].label}`}
      inert={!visible}
    >
      <span className="journey-nav-caption" aria-hidden="true">
        Follow your direction
      </span>
      <div className="journey-nav-stops">
        {chapters.map((chapter, index) => (
          <button
            key={chapter.id}
            className={`journey-nav-stop ${index === active ? "is-active" : ""} ${index < active ? "is-complete" : ""}`}
            aria-label={`${index + 1} of ${chapters.length}: ${chapter.label}`}
            aria-current={index === active ? "step" : undefined}
            onClick={() => goTo(index)}
          >
            <span className="journey-nav-label">{chapter.label}</span>
            <span className="journey-nav-dot" />
          </button>
        ))}
      </div>
      <div className="journey-nav-mobile" aria-hidden="true">
        <span className="journey-nav-count">0{active + 1} / 06</span>
        <span key={active} className="journey-nav-current">
          {chapters[active].label}
        </span>
      </div>
      <button
        className="journey-nav-next"
        aria-label={last ? "Back to the beginning" : `Next chapter: ${chapters[next].label}`}
        onClick={() => goTo(next)}
      >
        {last ? <ArrowUp size={15} /> : <ArrowDown size={15} />}
      </button>
    </nav>
  );
}
