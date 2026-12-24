import { useCallback, useEffect, useLayoutEffect, useRef } from "react";
import gsap from "gsap";

const LINE_ONE_WORDS = ["Every", "rupee", "has", "a"] as const;
const LINE_TWO_WORDS = ["place", "to", "go."] as const;

type OpeningCurtainProps = {
  onRevealStart: () => void;
  onComplete: () => void;
};

/**
 * Full-viewport kinetic opening sequence for Fintellec.
 * Features a precision-milled rupee coin medallion, rhythmic word-by-word
 * kinetic typography, and a sculpted curved-arch curtain lift into the hero.
 */
export function OpeningCurtain({ onRevealStart, onComplete }: OpeningCurtainProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const completedRef = useRef(false);
  const revealFiredRef = useRef(false);
  const timelineRef = useRef<gsap.core.Timeline | null>(null);
  const onRevealStartRef = useRef(onRevealStart);
  const onCompleteRef = useRef(onComplete);

  onRevealStartRef.current = onRevealStart;
  onCompleteRef.current = onComplete;

  const fireReveal = useCallback(() => {
    if (revealFiredRef.current) return;
    revealFiredRef.current = true;
    onRevealStartRef.current();
  }, []);

  const finishImmediately = useCallback(() => {
    if (completedRef.current) return;
    completedRef.current = true;
    document.body.style.overflow = "";
    fireReveal();
    onCompleteRef.current();
  }, [fireReveal]);

  const handleSkip = useCallback(() => {
    if (completedRef.current) return;
    timelineRef.current?.kill();
    fireReveal();
    if (!rootRef.current) {
      finishImmediately();
      return;
    }
    gsap.to(rootRef.current, {
      yPercent: -112,
      duration: 0.36,
      ease: "power3.inOut",
      onComplete: finishImmediately,
    });
  }, [fireReveal, finishImmediately]);

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") handleSkip();
    };
    window.addEventListener("keydown", onKeyDown);

    // Safety fallback so the curtain can never stall even if animation timers throttle.
    const safetyTimer = window.setTimeout(finishImmediately, 3400);

    return () => {
      window.clearTimeout(safetyTimer);
      window.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [finishImmediately, handleSkip]);

  useLayoutEffect(() => {
    if (!rootRef.current) return;

    const ctx = gsap.context(() => {
      const tl = gsap.timeline({
        onComplete: finishImmediately,
      });
      timelineRef.current = tl;

      // Initial states (compositor-only properties: transform + opacity)
      gsap.set(".opening-word-inner", { yPercent: 118, opacity: 0 });
      gsap.set(".opening-coin-emblem", { scale: 0.72, opacity: 0, y: 14 });
      gsap.set(".opening-coin-ticks", { rotation: -26, transformOrigin: "50% 50%" });
      gsap.set(".opening-rule", { scaleX: 0, opacity: 0 });
      gsap.set(".opening-cadence", { opacity: 0, y: 10 });
      gsap.set(".opening-brand-top", { opacity: 0, y: -6 });
      gsap.set(".opening-glow", { scale: 0.78, opacity: 0 });

      // Act 1: Ambient mint glow + milled coin medallion drop & tick settle
      tl.to(".opening-glow", { scale: 1, opacity: 1, duration: 0.65, ease: "power2.out" }, 0)
        .to(
          ".opening-brand-top",
          { opacity: 1, y: 0, duration: 0.4, ease: "power3.out" },
          0.06,
        )
        .to(
          ".opening-coin-emblem",
          { scale: 1, opacity: 1, y: 0, duration: 0.52, ease: "power4.out" },
          0.08,
        )
        .to(
          ".opening-coin-ticks",
          { rotation: 0, duration: 0.9, ease: "power3.out" },
          0.08,
        )

        // Act 2: Rhythmic word-by-word kinetic manifesto reveal
        .to(
          ".opening-word-inner",
          {
            yPercent: 0,
            opacity: 1,
            duration: 0.46,
            stagger: 0.095,
            ease: "power4.out",
          },
          0.26,
        )

        // Act 3: Mint hairline sweep + three-vault cadence
        .to(
          ".opening-rule",
          { scaleX: 1, opacity: 1, duration: 0.52, ease: "power3.inOut" },
          1.05,
        )
        .to(
          ".opening-cadence",
          { opacity: 1, y: 0, duration: 0.42, ease: "power3.out" },
          1.18,
        )
        .to(
          ".opening-coin-ticks",
          { rotation: 18, duration: 0.55, ease: "power2.inOut" },
          1.2,
        )

        // Act 4: Lift center lockup & sweep curved arch curtain upward into live hero
        .to(
          ".opening-stage-content",
          { y: -34, opacity: 0, duration: 0.38, ease: "power3.in" },
          1.74,
        )
        .to(
          ".opening-brand-top, .opening-skip",
          { opacity: 0, duration: 0.24, ease: "power2.in" },
          1.76,
        )
        .call(fireReveal, [], 1.88)
        .to(
          rootRef.current,
          {
            yPercent: -112,
            duration: 0.74,
            ease: "expo.inOut",
          },
          1.84,
        );
    }, rootRef);

    return () => {
      timelineRef.current?.kill();
      ctx.revert();
    };
  }, [finishImmediately, fireReveal]);

  return (
    <div
      ref={rootRef}
      className="opening-curtain"
      role="dialog"
      aria-modal="true"
      aria-label="Fintellec opening animation"
      data-testid="opening-curtain"
    >
      {/* Subtle architectural grid & mint ambient light */}
      <div className="opening-grid" aria-hidden="true" />
      <div className="opening-glow" aria-hidden="true" />

      {/* Quiet centered brand wordmark at top */}
      <div className="opening-brand-top" aria-hidden="true">
        <span className="opening-brand-frame">
          <img
            src="/assets/aistudio/last_logo-01_501bcca2.png"
            alt=""
            className="opening-brand-img"
          />
        </span>
      </div>

      {/* Main kinetic choreography */}
      <div className="opening-stage-content">
        {/* Precision-milled Fintellec Rupee Coin Medallion */}
        <div className="opening-coin-emblem" aria-hidden="true">
          <svg
            width="64"
            height="64"
            viewBox="0 0 64 64"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
          >
            <g className="opening-coin-ticks">
              <circle
                cx="32"
                cy="32"
                r="29.5"
                stroke="#68F0D0"
                strokeOpacity="0.45"
                strokeWidth="1.2"
                strokeDasharray="2 4.18"
              />
            </g>
            <circle
              cx="32"
              cy="32"
              r="24"
              fill="#0D231E"
              stroke="#68F0D0"
              strokeOpacity="0.82"
              strokeWidth="1.25"
            />
            <circle
              cx="32"
              cy="32"
              r="19.5"
              stroke="#68F0D0"
              strokeOpacity="0.22"
              strokeWidth="1"
            />
            <path
              d="M25 23.5H39M25 29H39M34.5 23.5C34.5 28.4 31.4 33.2 25.5 33.2L36.2 42.5"
              stroke="#68F0D0"
              strokeWidth="2.1"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </div>

        {/* Kinetic word-by-word manifesto */}
        <div className="opening-statement" aria-label="Every rupee has a place to go.">
          <div className="opening-line">
            {LINE_ONE_WORDS.map((word) => (
              <span key={word} className="opening-word-mask">
                <span className="opening-word-inner">{word}</span>
              </span>
            ))}
          </div>
          <div className="opening-line opening-line--serif">
            {LINE_TWO_WORDS.map((word) => (
              <span key={word} className="opening-word-mask">
                <span className="opening-word-inner opening-word-inner--mint">{word}</span>
              </span>
            ))}
          </div>
        </div>

        {/* Mint center-out hairline + three-vault cadence */}
        <div className="opening-rule" aria-hidden="true" />
        <p className="opening-cadence">
          <span>Living</span>
          <span aria-hidden="true">·</span>
          <span>Learning</span>
          <span aria-hidden="true">·</span>
          <span>Cushion</span>
        </p>
      </div>

      {/* Tasteful Skip affordance */}
      <button
        type="button"
        className="opening-skip whitespace-nowrap shrink-0"
        onClick={handleSkip}
      >
        Skip intro
      </button>

      {/* Sculpted curved arch trailing edge mirroring Fintellec's coin arch */}
      <svg
        className="opening-arch-edge"
        viewBox="0 0 1440 110"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <path d="M0 0 H1440 V26 Q720 110 0 26 Z" fill="#081512" />
      </svg>
    </div>
  );
}
