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
import { HERO_TYPE_COMPLETE_EVENT } from "../lib/heroIntro";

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
    let finishOnScroll: (() => void) | undefined;
    let startIntro: (() => void) | undefined;

    const context = gsap.context(() => {
      const restElements = {
        support: ".hero-support",
        cta: ".hero-copy .hero-cta-group",
        footer: ".hero-footer",
      };

      if (reducedMotion) {
        gsap.set("[data-motion-reveal], .hero-copy > *, .hero-footer", {
          clearProps: "all",
        });
        return;
      }

      if (includeIntro) {
        if (playIntro) {
          gsap.set([restElements.support, restElements.cta], { autoAlpha: 0, y: 16 });
          gsap.set(restElements.footer, { autoAlpha: 0, y: 10 });
          const introduction = gsap
            .timeline({ paused: true, defaults: { ease: "power3.out" } })
            .to(restElements.support, { autoAlpha: 1, y: 0, duration: 0.42 }, 0.24)
            .to(restElements.cta, { autoAlpha: 1, y: 0, duration: 0.42 }, 0.36)
            .to(restElements.footer, { autoAlpha: 1, y: 0, duration: 0.38 }, 0.46);

          startIntro = () => introduction.play();
          finishOnScroll = () => {
            if (window.scrollY > 40) introduction.progress(1);
          };
          window.addEventListener(HERO_TYPE_COMPLETE_EVENT, startIntro, { once: true });
          window.addEventListener("scroll", finishOnScroll, { passive: true });
          introDeadline = setTimeout(() => introduction.progress(1), 5200);
        } else {
          gsap.set(Object.values(restElements), { autoAlpha: 1, y: 0 });
        }
      }

      if (scope.current?.classList.contains("homepage")) {
        gsap.to(".hero-copy", {
          y: -44,
          scale: 0.95,
          opacity: 0,
          ease: "none",
          scrollTrigger: {
            trigger: ".hero",
            start: "top top",
            end: "bottom 32%",
            scrub: 0.35,
          },
        });

        const storySections = gsap.utils.toArray<HTMLElement>(".story-section");
        storySections.forEach((section, idx) => {
          const sheet = section.querySelector<HTMLElement>("[data-story-sheet]");
          const crest = section.querySelector<HTMLElement>("[data-story-crest]");

          if (sheet) {
            gsap.fromTo(
              sheet,
              {
                scaleX: 0.88,
                y: 26,
                borderTopLeftRadius: 56,
                borderTopRightRadius: 56,
                "--sheet-shadow": 1,
              },
              {
                scaleX: 1,
                y: 0,
                borderTopLeftRadius: 0,
                borderTopRightRadius: 0,
                "--sheet-shadow": 0,
                ease: "power2.out",
                scrollTrigger: {
                  trigger: section,
                  start: "top 98%",
                  end: "top 8%",
                  scrub: 0.3,
                },
              },
            );
          }

          if (crest) {
            gsap
              .timeline({
                scrollTrigger: {
                  trigger: section,
                  start: "top 96%",
                  end: "top 8%",
                  scrub: 0.3,
                },
              })
              .fromTo(
                crest,
                { scaleX: 0, opacity: 0.25 },
                { scaleX: 1, opacity: 1, ease: "power2.out", duration: 0.65 },
                0,
              )
              .to(crest, { opacity: 0, ease: "power1.in", duration: 0.35 }, 0.65);
          }

          const nextSection = storySections[idx + 1];
          const sectionCopy = section.querySelector<HTMLElement>(".story-copy");
          if (nextSection && sectionCopy) {
            const hasLiveCard = Boolean(sectionCopy.querySelector("[data-story-live-card]"));
            gsap.to(sectionCopy, {
              y: -34,
              scale: 0.955,
              opacity: hasLiveCard ? 1 : 0.22,
              ease: "none",
              scrollTrigger: {
                trigger: nextSection,
                start: "top 96%",
                end: "top 18%",
                scrub: 0.35,
              },
            });
          }
        });

        gsap.utils.toArray<HTMLElement>(".story-copy").forEach((copy) => {
          const copyNodes = copy.querySelectorAll(
            ":scope > :not([data-story-details]):not([data-story-live-card])",
          );
          if (copyNodes.length === 0) return;
          gsap.from(copyNodes, {
            y: 34,
            opacity: 0.08,
            stagger: 0.06,
            ease: "power2.out",
            scrollTrigger: {
              trigger: copy,
              start: "top 93%",
              end: "top 46%",
              scrub: 0.35,
            },
          });
        });
        gsap.utils.toArray<HTMLElement>("[data-story-live-card]").forEach((card) => {
          gsap.from(card, {
            y: 28,
            ease: "power2.out",
            scrollTrigger: {
              trigger: card,
              start: "top 96%",
              end: "top 60%",
              scrub: 0.35,
            },
          });
        });
        gsap.utils.toArray<HTMLElement>("[data-story-details]").forEach((details) => {
          gsap.from(details, {
            y: 44,
            "--detail-line": 0,
            ease: "power2.out",
            scrollTrigger: {
              trigger: details,
              start: "top 96%",
              end: "top 38%",
              scrub: 0.4,
            },
          });
          if (details.children.length > 0) {
            gsap.from(details.children, {
              y: 12,
              opacity: 0.14,
              stagger: 0.08,
              ease: "power2.out",
              scrollTrigger: {
                trigger: details,
                start: "top 92%",
                end: "top 48%",
                scrub: 0.38,
              },
            });
          }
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
      if (startIntro) window.removeEventListener(HERO_TYPE_COMPLETE_EVENT, startIntro);
      if (finishOnScroll) window.removeEventListener("scroll", finishOnScroll);
      context.revert();
    };
  }, [includeIntro, playIntro, reducedMotion, scope]);
}
