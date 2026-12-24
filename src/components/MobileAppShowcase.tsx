import {
  APP_SHOWCASE_SCREENS,
  selectShowcaseScreen,
  type AppScreenId,
  type AppShowcaseScreen,
} from "../lib/appShowcaseData";

export function IPhoneScreenshotFrame({
  screen,
  active,
  size = "md",
  onClick,
  className = "",
}: {
  screen: AppShowcaseScreen;
  active?: boolean;
  size?: "sm" | "md";
  onClick?: () => void;
  className?: string;
}) {
  const frameWidth = size === "sm" ? "w-[215px]" : "w-[235px] sm:w-[264px]";

  const content = (
    <div
      className={`relative ${frameWidth} aspect-[9/19.1] rounded-[36px] p-[8px] bg-gradient-to-b from-[#2f3532] via-[#171b1a] to-[#0e1110] ring-1 ring-white/25 transition-all duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] ${
        active
          ? "shadow-[0_32px_68px_-18px_rgba(11,16,15,0.46),0_0_0_1px_rgba(13,148,136,0.28)]"
          : "shadow-[0_18px_36px_-14px_rgba(15,23,42,0.28)]"
      }`}
    >
      {/* Inner Glass Screen Viewport */}
      <div className="relative h-full w-full rounded-[29px] overflow-hidden bg-[#f5f7f6] border border-black/40">
        {/* Top Bezel Mask + Dynamic Island Pill cleanly covering the captured phone status clock */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-[21px] bg-gradient-to-b from-[#f5f7f6] via-[#f5f7f6] to-[#f5f7f6]/0 z-20 flex items-center justify-center pt-0.5"
        >
          <span className="w-[62px] h-[15px] rounded-full bg-[#0d100f] shadow-[inset_0_1px_1px_rgba(255,255,255,0.16)]" />
        </div>

        <img
          src={screen.imageSrc}
          alt={screen.imageAlt}
          loading="eager"
          decoding="sync"
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover object-top select-none"
          style={{
            transform: `translateY(${screen.cropTopPct}%) scale(1.045)`,
            transformOrigin: "top center",
          }}
        />

        {/* Subtle Home Indicator Bar */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-1.5 z-20 flex justify-center"
        >
          <span className="w-20 h-[3.5px] rounded-full bg-slate-900/25" />
        </div>
      </div>
    </div>
  );

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        aria-pressed={active}
        aria-label={`Inspect ${screen.tabTitle} mobile screen`}
        className={`group text-left cursor-pointer focus-visible:outline-2 focus-visible:outline-teal-700 rounded-[38px] ${className}`}
      >
        {content}
      </button>
    );
  }

  return <div className={className}>{content}</div>;
}

export function MobileAppShowcase({
  activeId,
  onSelectScreen,
}: {
  activeId: AppScreenId;
  onSelectScreen: (id: AppScreenId) => void;
}) {
  const activeScreen = selectShowcaseScreen(APP_SHOWCASE_SCREENS, activeId);
  const activeIndex = APP_SHOWCASE_SCREENS.findIndex((s) => s.id === activeScreen.id);
  const leftScreen =
    APP_SHOWCASE_SCREENS[(activeIndex + 2) % APP_SHOWCASE_SCREENS.length];
  const rightScreen =
    APP_SHOWCASE_SCREENS[(activeIndex + 1) % APP_SHOWCASE_SCREENS.length];

  return (
    <section
      id="mobile-showcase"
      data-testid="home-mobile-showcase"
      aria-label="Fintellec mobile app screens"
      className="relative z-10 bg-[#f4f7f5] border-t border-slate-200/90 py-14 sm:py-18 px-5 sm:px-8"
    >
      <div className="max-w-[860px] mx-auto relative rounded-3xl border border-slate-200/90 bg-gradient-to-b from-white via-[#eef3f1] to-[#e6ece9] px-4 sm:px-8 pt-8 pb-7 overflow-hidden">
        {/* Top studio metadata bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-slate-600 pb-5 border-b border-slate-200/70">
          <span className="font-medium text-slate-900">
            {activeScreen.indexLabel} {activeScreen.headline}
          </span>
          <span className="font-mono text-[11px] text-slate-500 hidden sm:inline">
            Click side screens to bring forward
          </span>
        </div>

        {/* Three-Phone Fanned Composition */}
        <div className="relative min-h-[490px] sm:min-h-[550px] flex items-center justify-center py-3">
          {/* Soft Studio Floor Reflection */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute bottom-3 inset-x-12 h-10 rounded-full bg-slate-950/15 blur-2xl"
          />

          {/* Left Flank Screen */}
          <IPhoneScreenshotFrame
            screen={leftScreen}
            active={false}
            size="sm"
            onClick={() => onSelectScreen(leftScreen.id)}
            className="hidden sm:block absolute left-1/2 -translate-x-[108%] translate-y-6 -rotate-[8deg] scale-[0.86] opacity-85 hover:opacity-100 hover:-translate-x-[112%] transition-all duration-300 z-10"
          />

          {/* Right Flank Screen */}
          <IPhoneScreenshotFrame
            screen={rightScreen}
            active={false}
            size="sm"
            onClick={() => onSelectScreen(rightScreen.id)}
            className="hidden sm:block absolute left-1/2 translate-x-[8%] translate-y-6 rotate-[8deg] scale-[0.86] opacity-85 hover:opacity-100 hover:translate-x-[12%] transition-all duration-300 z-10"
          />

          {/* Focal Center Screen */}
          <IPhoneScreenshotFrame
            screen={activeScreen}
            active={true}
            size="md"
            className="relative z-30"
          />
        </div>

        {/* Quiet screen switcher strip below the 3 phones */}
        <div
          role="tablist"
          aria-label="Inspect Fintellec mobile app screens"
          className="relative z-30 flex items-center justify-center gap-2 pt-5"
        >
          {APP_SHOWCASE_SCREENS.map((s) => {
            const selected = s.id === activeScreen.id;
            return (
              <button
                key={s.id}
                type="button"
                role="tab"
                aria-selected={selected}
                data-showcase-tab={s.id}
                onClick={() => onSelectScreen(s.id)}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  selected
                    ? "bg-slate-950 text-white"
                    : "bg-white/85 border border-slate-200 text-slate-700 hover:border-slate-400"
                }`}
              >
                {s.id === "wallet"
                  ? "Wallet"
                  : s.id === "dashboard"
                    ? "Dashboard"
                    : "Analytics"}
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}
