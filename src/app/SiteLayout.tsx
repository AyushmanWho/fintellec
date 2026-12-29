import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { ArrowRight, Check, Menu, X } from "lucide-react";
import { Outlet, useLocation, useNavigationType } from "react-router";
import gsap from "gsap";
import { CinematicPage, PageTransitionLink, useMotionPreferences } from "../motion/CinematicMotion";
import { HERO_TYPE_COMPLETE_EVENT, shouldSkipHeroIntro } from "../lib/heroIntro";

function AppleGlyph() {
  return (
    <svg
      width="13"
      height="15"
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
  const [progress, setProgress] = useState(0);
  const [onDarkBand, setOnDarkBand] = useState(false);
  const menuButton = useRef<HTMLButtonElement>(null);
  const topHeaderRef = useRef<HTMLElement>(null);
  const location = useLocation();
  const navigationType = useNavigationType();
  const { reducedMotion } = useMotionPreferences();

  useEffect(() => {
    if (!menuOpen && !downloadOpen) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setMenuOpen(false);
      setDownloadOpen(false);
      menuButton.current?.focus();
    };
    const closeOnOutsideClick = (event: MouseEvent) => {
      const target = event.target as Node | null;
      if (!target) return;
      const inHeader = topHeaderRef.current?.contains(target) ?? false;
      if (!inHeader) {
        setMenuOpen(false);
        setDownloadOpen(false);
      }
    };
    window.addEventListener("keydown", closeOnEscape);
    document.addEventListener("mousedown", closeOnOutsideClick);
    return () => {
      window.removeEventListener("keydown", closeOnEscape);
      document.removeEventListener("mousedown", closeOnOutsideClick);
    };
  }, [menuOpen, downloadOpen]);

  useEffect(() => {
    const update = () => {
      const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      const nextProgress = Math.min(1, Math.max(0, window.scrollY / max));
      setProgress(nextProgress);

      const darkBand = document.getElementById("why-fintellec");
      if (darkBand) {
        const rect = darkBand.getBoundingClientRect();
        setOnDarkBand(rect.top <= 68 && rect.bottom >= 16);
      } else {
        setOnDarkBand(false);
      }
    };
    update();
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update, { passive: true });
    return () => {
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, [location.pathname]);

  useEffect(() => {
    setMenuOpen(false);
    setDownloadOpen(false);
    if (navigationType !== "POP") window.scrollTo({ top: 0, behavior: "instant" });
    const titles: Record<string, string> = {
      "/": "Fintellec — Every rupee has a place to go",
      "/about": "About — Fintellec",
      "/founder": "About — Fintellec",
      "/contact": "Contact us — Fintellec",
      "/app": "Our app — Fintellec",
      "/signin": "Sign in — Fintellec Student Pass",
      "/onboarding": "Welcome — Fintellec",
      "/dashboard": "Student Web App — Fintellec",
      "/terms": "Terms of Service — Fintellec",
      "/privacy": "Privacy Policy — Fintellec",
    };
    document.title = titles[location.pathname] ?? "Fintellec — Every rupee has a place to go";
  }, [location.pathname, navigationType]);

  useLayoutEffect(() => {
    if (!topHeaderRef.current) return;
    const skipIntro = shouldSkipHeroIntro(reducedMotion, location.search);

    if (location.pathname !== "/" || skipIntro) {
      gsap.set(topHeaderRef.current, { clearProps: "all" });
      gsap.set(
        topHeaderRef.current.querySelectorAll(".aww-brand, .aww-links a, .aww-actions"),
        { clearProps: "all" },
      );
      return;
    }

    let finishOnScroll: (() => void) | undefined;
    let startTl: (() => void) | undefined;
    let deadline: ReturnType<typeof setTimeout> | undefined;

    const context = gsap.context(() => {
      const items = topHeaderRef.current?.querySelectorAll(".aww-brand, .aww-links a, .aww-actions");

      gsap.set(topHeaderRef.current, {
        autoAlpha: 0,
        y: -14,
        "--nav-line-scale": 0,
      });
      if (items && items.length > 0) {
        gsap.set(items, { autoAlpha: 0, y: -6 });
      }

      const tl = gsap.timeline({ paused: true, defaults: { ease: "power3.out" } });
      tl.to(
        topHeaderRef.current,
        {
          autoAlpha: 1,
          y: 0,
          duration: 0.42,
        },
        0.04,
      ).to(
        topHeaderRef.current,
        {
          "--nav-line-scale": 1,
          duration: 0.48,
          ease: "power2.out",
        },
        0.1,
      );

      if (items && items.length > 0) {
        tl.to(
          items,
          {
            autoAlpha: 1,
            y: 0,
            duration: 0.34,
            stagger: 0.045,
            clearProps: "opacity,visibility,transform",
          },
          0.12,
        );
      }

      tl.call(() => {
        if (topHeaderRef.current) {
          gsap.set(topHeaderRef.current, { clearProps: "opacity,visibility,transform" });
        }
      });

      startTl = () => tl.play();
      finishOnScroll = () => {
        if (window.scrollY > 40) tl.progress(1);
      };
      window.addEventListener(HERO_TYPE_COMPLETE_EVENT, startTl, { once: true });
      window.addEventListener("scroll", finishOnScroll, { passive: true });
      deadline = setTimeout(() => tl.progress(1), 5000);
    }, topHeaderRef);

    return () => {
      clearTimeout(deadline);
      if (startTl) window.removeEventListener(HERO_TYPE_COMPLETE_EVENT, startTl);
      if (finishOnScroll) window.removeEventListener("scroll", finishOnScroll);
      context.revert();
    };
  }, [location.pathname, location.search, reducedMotion]);

  const isSignInActive =
    location.pathname === "/signin" || location.pathname === "/dashboard";

  const toggleDownload = () => {
    setMenuOpen(false);
    setDownloadOpen((prev) => !prev);
  };

  const isOnboarding = location.pathname === "/onboarding";
  const isFullBleedAuth = isOnboarding || location.pathname === "/signin";

  return (
    <>
      <a className="skip-link" href="#main-content">
        Skip to content
      </a>

      {/* Awwwards-Inspired Clean Editorial Top Bar (hidden on full-bleed Auth/Onboarding) */}
      {!isFullBleedAuth && (
      <header
        ref={topHeaderRef}
        className={`aww-header ${onDarkBand ? "aww-header--on-dark" : ""}`}
      >
        <div className="aww-header-inner">
          {/* Zone 1: Crisp Brand Wordmark */}
          <PageTransitionLink
            className="aww-brand whitespace-nowrap shrink-0"
            href="/"
            aria-label="Fintellec home"
          >
            <span className="aww-brand-logo-frame">
              <img
                className="aww-brand-logo"
                src="/assets/aistudio/last_logo-01_501bcca2.png"
                alt="Fintellec"
              />
            </span>
          </PageTransitionLink>

          {/* Zone 2: Clean Single-Line Editorial Links */}
          <nav
            id="primary-navigation"
            className={`aww-links ${menuOpen ? "open" : ""}`}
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
              href="/about"
              className={`whitespace-nowrap shrink-0 ${
                location.pathname === "/about" || location.pathname === "/founder" ? "active" : ""
              }`}
              aria-current={
                location.pathname === "/about" || location.pathname === "/founder"
                  ? "page"
                  : undefined
              }
            >
              About
            </PageTransitionLink>
            <PageTransitionLink
              href="/contact"
              className={`whitespace-nowrap shrink-0 ${location.pathname === "/contact" ? "active" : ""}`}
              aria-current={location.pathname === "/contact" ? "page" : undefined}
            >
              Contact us
            </PageTransitionLink>
            <PageTransitionLink
              href="/app"
              className={`whitespace-nowrap shrink-0 ${location.pathname === "/app" ? "active" : ""}`}
              aria-current={location.pathname === "/app" ? "page" : undefined}
            >
              Our app
            </PageTransitionLink>
            <PageTransitionLink
              href={location.pathname === "/dashboard" ? "/dashboard" : "/signin"}
              className={`whitespace-nowrap shrink-0 ${isSignInActive ? "active" : ""}`}
              aria-current={isSignInActive ? "page" : undefined}
            >
              {location.pathname === "/dashboard" ? "Dashboard" : "Sign in"}
            </PageTransitionLink>
          </nav>

          {/* Zone 3: Single Primary Action (Awwwards Matte-Black Button) */}
          <div className="aww-actions shrink-0">
            <button
              type="button"
              className="aww-download-btn whitespace-nowrap shrink-0"
              onClick={toggleDownload}
              aria-expanded={downloadOpen}
            >
              <AppleGlyph />
              <span>Download</span>
            </button>
            <button
              ref={menuButton}
              className="menu aww-menu-btn"
              aria-label={menuOpen ? "Close navigation" : "Open navigation"}
              aria-expanded={menuOpen}
              aria-controls="primary-navigation"
              onClick={() => {
                setDownloadOpen(false);
                setMenuOpen((open) => !open);
              }}
            >
              {menuOpen ? <X size={18} /> : <Menu size={18} />}
            </button>
          </div>
        </div>

        {/* Download Sheet anchored cleanly under Top Bar */}
        {downloadOpen && (
          <div
            className="aww-download-sheet aww-download-sheet--top"
            role="dialog"
            aria-label="Download Fintellec"
          >
            <div className="aww-download-head">
              <div>
                <strong>Fintellec for iOS, macOS &amp; Web</strong>
                <p>Every rupee has a place to go. Start on web now or get the Apple build.</p>
              </div>
              <button
                type="button"
                className="aww-popover-close"
                onClick={() => setDownloadOpen(false)}
                aria-label="Close download menu"
              >
                <X size={15} />
              </button>
            </div>
            <div className="aww-download-options">
              <PageTransitionLink
                href="/signin"
                className="aww-dl-card aww-dl-card--primary"
                onClick={() => setDownloadOpen(false)}
              >
                <div>
                  <span className="aww-dl-tag">Instant access · No install</span>
                  <b>Open Student Web App</b>
                  <small>Sign in with your monthly allowance and track every rupee live.</small>
                </div>
                <ArrowRight size={16} />
              </PageTransitionLink>
              <PageTransitionLink
                href="/app"
                className="aww-dl-card"
                onClick={() => setDownloadOpen(false)}
              >
                <div>
                  <span className="aww-dl-tag">
                    <Check size={12} /> iOS 17+ &amp; macOS Sonoma
                  </span>
                  <b>Explore the Apple Experience</b>
                  <small>Preview the spending check and monthly budget view.</small>
                </div>
                <ArrowRight size={16} />
              </PageTransitionLink>
            </div>
          </div>
        )}
      </header>
      )}

      {!isOnboarding && (
        <div
          className={`story-progress ${onDarkBand ? "story-progress--on-dark" : ""}`}
          aria-hidden="true"
        >
          <i style={{ transform: `scaleX(${progress})` }} />
        </div>
      )}
      <div className="route-anchor" data-route-anchor aria-hidden="true" />
      <CinematicPage key={location.pathname}>
        <Outlet />
      </CinematicPage>
      {location.pathname !== "/dashboard" && !isOnboarding && (
        <footer className={`site-footer ${location.pathname === "/" ? "site-footer--home" : ""}`}>
          <div className="site-footer-brand">
            <PageTransitionLink className="footer-wordmark" href="/">
              Fintellec
            </PageTransitionLink>
            <p>Every rupee has a place to go · Built for student life.</p>
          </div>
          <nav aria-label="Legal and site information">
            <PageTransitionLink href="/">Home</PageTransitionLink>
            <PageTransitionLink href="/about">About</PageTransitionLink>
            <PageTransitionLink href="/contact">Contact us</PageTransitionLink>
            <PageTransitionLink href="/app">Our app</PageTransitionLink>
            <PageTransitionLink href="/signin">Sign in</PageTransitionLink>
            <PageTransitionLink href="/dashboard">Web App</PageTransitionLink>
            <PageTransitionLink href="/terms">Terms of Service</PageTransitionLink>
            <PageTransitionLink href="/privacy">Privacy Policy</PageTransitionLink>
            {location.pathname === "/" && <a href="#top">Back to top</a>}
          </nav>
        </footer>
      )}
    </>
  );
}
