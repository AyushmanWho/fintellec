import { useEffect, useRef, useState } from "react";
import { ArrowRight, Check, Menu, X } from "lucide-react";
import { Outlet, useLocation, useNavigationType } from "react-router";
import gsap from "gsap";
import { CinematicPage, PageTransitionLink, useMotionPreferences } from "../motion/CinematicMotion";

function AppleGlyph() {
  return (
    <svg
      width="14"
      height="16"
      viewBox="0 0 14 17"
      fill="currentColor"
      aria-hidden="true"
      className="apple-glyph"
    >
      <path d="M11.57 9.03c-.02-1.89 1.54-2.8 1.61-2.85-.88-1.29-2.25-1.46-2.73-1.48-1.15-.12-2.27.69-2.86.69-.59 0-1.49-.67-2.46-.65-1.26.02-2.43.74-3.08 1.87-1.32 2.29-.34 5.67.94 7.53.63.91 1.37 1.93 2.35 1.89.95-.04 1.31-.61 2.45-.61 1.14 0 1.47.61 2.46.59 1.02-.02 1.66-.92 2.28-1.83.73-1.06 1.03-2.09 1.04-2.14-.02-.01-1.98-.76-2-3.01ZM9.69 3.48c.52-.63.87-1.5.77-2.38-.75.03-1.66.5-2.2 1.12-.47.54-.89 1.43-.78 2.29.84.06 1.69-.41 2.21-1.03Z" />
    </svg>
  );
}

export function SiteLayout() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [downloadOpen, setDownloadOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [progress, setProgress] = useState(0);
  const menuButton = useRef<HTMLButtonElement>(null);
  const location = useLocation();
  const navigationType = useNavigationType();
  const { reducedMotion, shouldPlayIntro } = useMotionPreferences();

  useEffect(() => {
    if (!menuOpen && !downloadOpen) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setMenuOpen(false);
      setDownloadOpen(false);
      menuButton.current?.focus();
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [menuOpen, downloadOpen]);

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
    setDownloadOpen(false);
    if (navigationType !== "POP") window.scrollTo({ top: 0, behavior: "instant" });
    const titles: Record<string, string> = {
      "/": "Fintellec — Every rupee has a place to go",
      "/founder": "About the founder — Fintellec",
      "/app": "Our app — Fintellec",
      "/signin": "Sign in — Fintellec Student Pass",
      "/dashboard": "Student Web App — Fintellec",
      "/terms": "Terms of Service — Fintellec",
      "/privacy": "Privacy Policy — Fintellec",
    };
    document.title = titles[location.pathname] ?? "Fintellec — Every rupee has a place to go";
  }, [location.pathname, navigationType]);

  useEffect(() => {
    if (location.pathname !== "/" || reducedMotion || !shouldPlayIntro) return;
    const context = gsap.context(() => {
      gsap.fromTo(
        ".supaste-nav-dock",
        { opacity: 0.6, y: -8 },
        {
          opacity: 1,
          y: 0,
          duration: 0.38,
          delay: 0.4,
          ease: "power3.out",
          clearProps: "all",
        },
      );
    });
    return () => context.revert();
  }, [location.pathname, reducedMotion, shouldPlayIntro]);

  const isSignInActive =
    location.pathname === "/signin" || location.pathname === "/dashboard";

  return (
    <>
      <a className="skip-link" href="#main-content">
        Skip to content
      </a>

      {/* Hidden SVG Optical Refraction Filter for Apple Liquid Glass */}
      <svg className="sr-only" width="0" height="0" aria-hidden="true">
        <defs>
          <filter id="apple-liquid-glass" x="-10%" y="-10%" width="120%" height="120%">
            <feTurbulence
              type="fractalNoise"
              baseFrequency="0.012 0.04"
              numOctaves="2"
              seed="4"
              result="noise"
            />
            <feGaussianBlur in="noise" stdDeviation="2.5" result="smoothNoise" />
            <feDisplacementMap
              in="SourceGraphic"
              in2="smoothNoise"
              scale="6"
              xChannelSelector="R"
              yChannelSelector="G"
            />
          </filter>
        </defs>
      </svg>

      {/* Apple Liquid Glass Floating Capsule Navbar */}
      <header className={`supaste-nav-wrap ${scrolled ? "is-scrolled" : ""}`}>
        <div className="supaste-nav-dock">
          <div className="liquid-glass-sheen" aria-hidden="true" />
          <PageTransitionLink
            className="supaste-brand whitespace-nowrap shrink-0"
            href="/"
            aria-label="Fintellec home"
          >
            <span className="supaste-brand-logo-frame">
              <img
                className="supaste-brand-logo"
                src="/assets/aistudio/last_logo-01_501bcca2.png"
                alt="Fintellec"
              />
            </span>
          </PageTransitionLink>

          <nav
            id="primary-navigation"
            className={`supaste-links ${menuOpen ? "open" : ""}`}
            aria-label="Primary navigation"
          >
            <PageTransitionLink
              href="/"
              className={`whitespace-nowrap shrink-0 ${location.pathname === "/" ? "active" : ""}`}
              aria-current={location.pathname === "/" ? "page" : undefined}
            >
              Home
            </PageTransitionLink>
            <PageTransitionLink
              href="/founder"
              className={`whitespace-nowrap shrink-0 ${location.pathname === "/founder" ? "active" : ""}`}
              aria-current={location.pathname === "/founder" ? "page" : undefined}
            >
              About the founder
            </PageTransitionLink>
            <PageTransitionLink
              href="/app"
              className={`whitespace-nowrap shrink-0 ${location.pathname === "/app" ? "active" : ""}`}
              aria-current={location.pathname === "/app" ? "page" : undefined}
            >
              Our app
            </PageTransitionLink>
            <PageTransitionLink
              href="/signin"
              className={`whitespace-nowrap shrink-0 ${isSignInActive ? "active" : ""}`}
              aria-current={isSignInActive ? "page" : undefined}
            >
              Sign in
            </PageTransitionLink>
          </nav>

          <div className="supaste-actions shrink-0">
            <button
              type="button"
              className="supaste-download-btn whitespace-nowrap shrink-0"
              onClick={() => setDownloadOpen((prev) => !prev)}
              aria-expanded={downloadOpen}
            >
              <AppleGlyph />
              <span>Download</span>
            </button>
            <button
              ref={menuButton}
              className="menu supaste-menu-btn"
              aria-label={menuOpen ? "Close navigation" : "Open navigation"}
              aria-expanded={menuOpen}
              aria-controls="primary-navigation"
              onClick={() => setMenuOpen((open) => !open)}
            >
              {menuOpen ? <X size={18} /> : <Menu size={18} />}
            </button>
          </div>
        </div>

        {/* Clean Download & Web App Sheet when clicking  Download */}
        {downloadOpen && (
          <div className="supaste-download-popover" role="dialog" aria-label="Download Fintellec">
            <div className="supaste-download-head">
              <div>
                <strong>Fintellec for iOS, macOS &amp; Web</strong>
                <p>Every rupee has a place to go. Start on web right now or get the Apple build.</p>
              </div>
              <button
                type="button"
                className="supaste-popover-close"
                onClick={() => setDownloadOpen(false)}
                aria-label="Close download menu"
              >
                <X size={15} />
              </button>
            </div>
            <div className="supaste-download-options">
              <PageTransitionLink
                href="/signin"
                className="supaste-dl-card supaste-dl-card--mint"
                onClick={() => setDownloadOpen(false)}
              >
                <div>
                  <span className="supaste-dl-tag">Instant access · No install</span>
                  <b>Open Student Web App</b>
                  <small>Sign in with your monthly allowance and track every rupee live.</small>
                </div>
                <ArrowRight size={16} />
              </PageTransitionLink>
              <PageTransitionLink
                href="/app"
                className="supaste-dl-card"
                onClick={() => setDownloadOpen(false)}
              >
                <div>
                  <span className="supaste-dl-tag">
                    <Check size={12} /> iOS 17+ &amp; macOS Sonoma
                  </span>
                  <b>Explore the Apple Experience</b>
                  <small>Preview the 5-second consequence check and monthly rupee map.</small>
                </div>
                <ArrowRight size={16} />
              </PageTransitionLink>
            </div>
          </div>
        )}
      </header>

      <div className="story-progress" aria-hidden="true">
        <i style={{ transform: `scaleX(${progress})` }} />
      </div>
      <div className="route-anchor" data-route-anchor aria-hidden="true" />
      <CinematicPage key={location.pathname}>
        <Outlet />
      </CinematicPage>
      <footer className={`site-footer ${location.pathname === "/" ? "site-footer--home" : ""}`}>
        <div className="site-footer-brand">
          <PageTransitionLink className="footer-wordmark" href="/">
            Fintellec
          </PageTransitionLink>
          <p>Every rupee has a place to go · Built for student life.</p>
        </div>
        <nav aria-label="Legal and site information">
          <PageTransitionLink href="/">Home</PageTransitionLink>
          <PageTransitionLink href="/founder">About the founder</PageTransitionLink>
          <PageTransitionLink href="/app">Our app</PageTransitionLink>
          <PageTransitionLink href="/signin">Sign in</PageTransitionLink>
          <PageTransitionLink href="/dashboard">Web App</PageTransitionLink>
          <PageTransitionLink href="/terms">Terms of Service</PageTransitionLink>
          <PageTransitionLink href="/privacy">Privacy Policy</PageTransitionLink>
          {location.pathname === "/" && <a href="#top">Back to top</a>}
        </nav>
      </footer>
    </>
  );
}
