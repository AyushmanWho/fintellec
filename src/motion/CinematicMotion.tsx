import {
  type AnchorHTMLAttributes,
  createContext,
  type MouseEvent,
  type ReactNode,
  type RefObject,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useNavigate } from "react-router";

gsap.registerPlugin(ScrollTrigger);

const INTRO_SESSION_KEY = "fintellec:intro-played";
export const MOTION = {
  micro: 0.18,
  ui: 0.3,
  page: 0.38,
  scene: 0.8,
  major: 1.4,
  ease: "power3.out",
} as const;

type MotionContextValue = {
  reducedMotion: boolean;
  shouldPlayIntro: boolean;
};

const MotionContext = createContext<MotionContextValue>({
  reducedMotion: false,
  shouldPlayIntro: true,
});

export function MotionProvider({ children }: { children: ReactNode }) {
  const [reducedMotion, setReducedMotion] = useState(
    () => window.matchMedia("(prefers-reduced-motion: reduce)").matches,
  );
  const shouldPlayIntro = useMemo(() => {
    try {
      return sessionStorage.getItem(INTRO_SESSION_KEY) !== "true";
    } catch {
      return true;
    }
  }, []);

  useEffect(() => {
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    const updatePreference = () => setReducedMotion(preference.matches);
    updatePreference();
    preference.addEventListener("change", updatePreference);

    const rememberIntro = window.setTimeout(() => {
      try {
        sessionStorage.setItem(INTRO_SESSION_KEY, "true");
      } catch {
        /* The experience remains usable when site storage is blocked. */
      }
    }, 50);

    return () => {
      preference.removeEventListener("change", updatePreference);
      window.clearTimeout(rememberIntro);
    };
  }, []);

  return (
    <MotionContext.Provider value={{ reducedMotion, shouldPlayIntro }}>
      {children}
    </MotionContext.Provider>
  );
}

export function useMotionPreferences() {
  return useContext(MotionContext);
}

export function PageTransitionLink({
  href,
  children,
  onClick,
  ...props
}: AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }) {
  const { reducedMotion } = useMotionPreferences();
  const navigate = useNavigate();

  const handleClick = (event: MouseEvent<HTMLAnchorElement>) => {
    onClick?.(event);
    if (
      event.defaultPrevented ||
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey
    ) {
      return;
    }

    const destination = new URL(href, window.location.href);
    const isSeparatePage =
      destination.origin === window.location.origin &&
      destination.pathname !== window.location.pathname;
    if (!isSeparatePage) return;

    event.preventDefault();
    const nextPath = `${destination.pathname}${destination.search}${destination.hash}`;
    if (reducedMotion) {
      navigate(nextPath);
      return;
    }
    gsap.fromTo(
      "[data-route-anchor]",
      { scaleX: 0, autoAlpha: 1 },
      { scaleX: 1, duration: MOTION.ui, ease: "power2.inOut" },
    );
    gsap.to("[data-cinematic-page]", {
      autoAlpha: 0,
      y: -10,
      duration: MOTION.page,
      ease: "power2.inOut",
      onComplete: () => {
        navigate(nextPath);
        gsap.set("[data-cinematic-page]", { clearProps: "all" });
      },
    });
  };

  return (
    <a href={href} onClick={handleClick} {...props}>
      {children}
    </a>
  );
}

export function CinematicPage({ children }: { children: ReactNode }) {
  const page = useMemo(() => window.location.pathname, []);
  const container = useRef<HTMLDivElement>(null);
  const { reducedMotion } = useMotionPreferences();

  useLayoutEffect(() => {
    if (!container.current || reducedMotion) return;
    gsap.to("[data-route-anchor]", {
      autoAlpha: 0,
      scaleX: 0,
      duration: MOTION.ui,
      ease: "power2.out",
    });
    gsap.fromTo(
      container.current,
      { autoAlpha: 0, y: 10 },
      {
        autoAlpha: 1,
        y: 0,
        duration: MOTION.page,
        ease: "power2.out",
        clearProps: "all",
      },
    );
  }, [page, reducedMotion]);

  useEffect(() => {
    const restoreFromHistory = (event: PageTransitionEvent) => {
      if (!event.persisted || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      gsap.fromTo(
        "[data-cinematic-page]",
        { autoAlpha: 0.94, y: 8 },
        { autoAlpha: 1, y: 0, duration: 0.38, ease: "power2.out", clearProps: "all" },
      );
    };

    window.addEventListener("pageshow", restoreFromHistory);
    return () => window.removeEventListener("pageshow", restoreFromHistory);
  }, []);

  return (
    <div id="main-content" tabIndex={-1} ref={container} data-cinematic-page data-page-path={page}>
      {children}
    </div>
  );
}

export function useCinematicMotion(
  scope: RefObject<HTMLElement | null>,
  { includeIntro = true, introOverride }: { includeIntro?: boolean; introOverride?: boolean } = {},
) {
  const { reducedMotion, shouldPlayIntro } = useMotionPreferences();
  const playIntro = introOverride ?? shouldPlayIntro;

  useLayoutEffect(() => {
    if (!scope.current) return;
    let introDeadline: ReturnType<typeof setTimeout> | undefined;

    const context = gsap.context(() => {
      const introElements = {
        eyebrow: ".hero-copy .eyebrow",
        headline: ".hero-copy h1",
        support: ".hero-support",
        cta: ".hero-copy .primary-cta",
      };

      if (reducedMotion) {
        gsap.set("[data-motion-reveal], .hero-copy > *, .chart-primary, .chart-baseline", {
          clearProps: "all",
        });
        return;
      }

      if (includeIntro) {
        if (playIntro) {
          gsap.set(Object.values(introElements), { autoAlpha: 0, y: 18 });
          const introduction = gsap
            .timeline({ defaults: { ease: "power3.out" } })
            .to(introElements.eyebrow, { autoAlpha: 1, y: 0, duration: 0.28 }, 1.04)
            .to(introElements.headline, { autoAlpha: 1, y: 0, duration: 0.46 }, 1.22)
            .to(introElements.support, { autoAlpha: 1, y: 0, duration: 0.32 }, 1.68)
            .to(introElements.cta, { autoAlpha: 1, y: 0, duration: 0.35 }, 1.82);
          // GPU shader compilation cannot prolong the essential copy and CTA reveal.
          introDeadline = setTimeout(() => introduction.progress(1), 2400);
        } else {
          gsap.set(Object.values(introElements), { autoAlpha: 1, y: 0 });
        }
      }

      if (scope.current?.classList.contains("homepage")) {
        gsap.to(".hero-copy", {
          y: -28,
          opacity: 0,
          ease: "none",
          scrollTrigger: {
            trigger: ".hero",
            start: "top top",
            end: "bottom 35%",
            scrub: true,
          },
        });
        gsap.utils.toArray<HTMLElement>(".story-copy").forEach((copy) => {
          gsap.from(copy.querySelectorAll(":scope > :not([data-story-details])"), {
            y: 26,
            opacity: 0.15,
            stagger: 0.07,
            ease: "power2.out",
            scrollTrigger: {
              trigger: copy,
              start: "top 92%",
              end: "top 45%",
              scrub: true,
            },
          });
        });
        gsap.utils.toArray<HTMLElement>("[data-story-details]").forEach((details) => {
          gsap.from(details, {
            "--detail-line": 0,
            ease: "none",
            scrollTrigger: {
              trigger: details,
              start: "top 94%",
              end: "top 65%",
              scrub: true,
            },
          });
          gsap.from(details.children, {
            x: -14,
            opacity: 0.12,
            stagger: 0.12,
            ease: "power2.out",
            scrollTrigger: {
              trigger: details,
              start: "top 90%",
              end: "top 53%",
              scrub: true,
            },
          });
        });
      }

      gsap.utils.toArray<HTMLElement>("[data-motion-reveal]").forEach((element) => {
        gsap.from(element, {
          y: 34,
          autoAlpha: 0,
          duration: 0.78,
          ease: "power3.out",
          scrollTrigger: {
            trigger: element,
            start: "top 86%",
            once: true,
          },
        });
      });

      gsap.utils.toArray<HTMLElement>("[data-motion-parallax]").forEach((element) => {
        gsap.fromTo(
          element,
          { y: -8 },
          {
            y: 8,
            ease: "none",
            scrollTrigger: {
              trigger: element.closest("section") ?? element,
              start: "top bottom",
              end: "bottom top",
              scrub: 0.7,
            },
          },
        );
      });
    }, scope);

    return () => {
      clearTimeout(introDeadline);
      context.revert();
    };
  }, [includeIntro, playIntro, reducedMotion, scope]);
}
