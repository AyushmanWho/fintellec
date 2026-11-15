import { useEffect, useRef, useState } from "react";
import { Menu, X } from "lucide-react";
import { Outlet, useLocation, useNavigationType } from "react-router";
import gsap from "gsap";
import { CinematicPage, PageTransitionLink, useMotionPreferences } from "../motion/CinematicMotion";

function Mark() {
  return <img className="brand-mark" src="/fintellec-mark.png" alt="" />;
}

export function SiteLayout() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [progress, setProgress] = useState(0);
  const menuButton = useRef<HTMLButtonElement>(null);
  const location = useLocation();
  const navigationType = useNavigationType();
  const { reducedMotion, shouldPlayIntro } = useMotionPreferences();

  useEffect(() => {
    if (!menuOpen) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setMenuOpen(false);
      menuButton.current?.focus();
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [menuOpen]);

  useEffect(() => {
    const update = () => {
      setScrolled(window.scrollY > 24);
      const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      setProgress(Math.min(1, window.scrollY / max));
    };
    update();
    window.addEventListener("scroll", update, { passive: true });
    return () => window.removeEventListener("scroll", update);
  }, []);

  useEffect(() => {
    setMenuOpen(false);
    if (navigationType !== "POP") window.scrollTo({ top: 0, behavior: "instant" });
    const titles: Record<string, string> = {
      "/": "Fintellec — Every rupee has a place to go",
      "/product": "Product — Fintellec",
      "/student": "Student Experience — Fintellec",
      "/business": "Business Experience — Fintellec",
      "/how-it-works": "How It Works — Fintellec",
      "/terms": "Terms of Service — Fintellec",
      "/privacy": "Privacy Policy — Fintellec",
    };
    document.title = titles[location.pathname] ?? "Fintellec";
  }, [location.pathname, navigationType]);

  useEffect(() => {
    if (location.pathname !== "/" || reducedMotion || !shouldPlayIntro) return;
    const context = gsap.context(() => {
      gsap.fromTo(
        ".wordmark",
        { opacity: 0.45, y: -6 },
        {
          opacity: 1,
          y: 0,
          duration: 0.42,
          delay: 0.92,
          ease: "power3.out",
          clearProps: "all",
        },
      );
    });
    return () => context.revert();
  }, [location.pathname, reducedMotion, shouldPlayIntro]);

  return (
    <>
      <a className="skip-link" href="#main-content">
        Skip to content
      </a>
      <header
        className={`nav ${scrolled ? "nav--scrolled" : ""} ${
          location.pathname === "/business" ? "nav--dark" : ""
        }`}
      >
        <PageTransitionLink className="wordmark" href="/" aria-label="Fintellec home">
          <Mark />
          FINTELLEC
        </PageTransitionLink>
        <nav
          id="primary-navigation"
          className={menuOpen ? "open" : ""}
          aria-label="Primary navigation"
        >
          <PageTransitionLink
            href="/student"
            className={location.pathname === "/student" ? "active" : ""}
            aria-current={location.pathname === "/student" ? "page" : undefined}
          >
            For Students
          </PageTransitionLink>
          <PageTransitionLink
            href="/how-it-works"
            className={location.pathname === "/how-it-works" ? "active" : ""}
            aria-current={location.pathname === "/how-it-works" ? "page" : undefined}
          >
            How it works
          </PageTransitionLink>
        </nav>
        <button
          ref={menuButton}
          className="menu"
          aria-label={menuOpen ? "Close navigation" : "Open navigation"}
          aria-expanded={menuOpen}
          aria-controls="primary-navigation"
          onClick={() => setMenuOpen((open) => !open)}
        >
          {menuOpen ? <X /> : <Menu />}
        </button>
      </header>
      <div className="story-progress" aria-hidden="true">
        <i style={{ transform: `scaleX(${progress})` }} />
      </div>
      <div className="route-anchor" data-route-anchor aria-hidden="true" />
      <CinematicPage key={location.pathname}>
        <Outlet />
      </CinematicPage>
      <footer className={`site-footer ${location.pathname === "/" ? "site-footer--home" : ""}`}>
        <div>
          <PageTransitionLink className="footer-wordmark" href="/">
            FINTELLEC
          </PageTransitionLink>
          <p>Small choices. A direction of your own.</p>
        </div>
        <nav aria-label="Legal and site information">
          <PageTransitionLink href="/terms">Terms of Service</PageTransitionLink>
          <PageTransitionLink href="/privacy">Privacy Policy</PageTransitionLink>
          {location.pathname === "/" && <a href="#top">Back to the beginning</a>}
        </nav>
      </footer>
    </>
  );
}
