import { type RefObject, useEffect, useRef } from "react";
import { chapterAtScroll } from "./journey";

export type JourneyLayout = {
  chapter: number;
  scrollY: number;
  stops: number[];
  width: number;
  height: number;
  heroTop: number;
  heroHeight: number;
  heroWidth: number;
  mobile: boolean;
};

function documentTop(element: HTMLElement) {
  let top = 0;
  let current: HTMLElement | null = element;
  while (current) {
    top += current.offsetTop;
    current = current.offsetParent as HTMLElement | null;
  }
  return top;
}

export function useHomepageJourney(root: RefObject<HTMLElement | null>) {
  const layout = useRef<JourneyLayout>({
    chapter: 0,
    scrollY: 0,
    stops: [],
    width: window.innerWidth,
    height: window.innerHeight,
    heroTop: window.innerHeight * 0.5,
    heroHeight: window.innerHeight * 0.47,
    heroWidth: window.innerWidth,
    mobile: window.innerWidth <= 600,
  });

  useEffect(() => {
    const page = root.current;
    if (!page) return;
    let stops: number[] = [];
    let frame = 0;
    const update = () => {
      frame = 0;
      layout.current.scrollY = window.scrollY;
      layout.current.stops = stops;
      layout.current.chapter = chapterAtScroll(window.scrollY, stops);
      page.dispatchEvent(new CustomEvent("journeychange", { detail: layout.current }));
    };
    const scheduleUpdate = () => {
      layout.current.scrollY = window.scrollY;
      layout.current.stops = stops;
      layout.current.chapter = chapterAtScroll(window.scrollY, stops);
      if (!frame) frame = requestAnimationFrame(update);
    };
    const measure = () => {
      const anchor = page.querySelector<HTMLElement>("#hero-coin-anchor");
      const hero = page.querySelector<HTMLElement>(".hero");
      if (!anchor || !hero) return;
      const rect = anchor.getBoundingClientRect();
      const height = window.innerHeight;
      const maxScroll = Math.max(0, document.documentElement.scrollHeight - height);
      const chapters = Array.from(page.querySelectorAll<HTMLElement>(".story-section"));
      stops = [
        documentTop(hero) + hero.offsetHeight * 0.12,
        ...chapters.map((section) => Math.min(maxScroll, documentTop(section))),
      ];
      // Route entrance transforms must not get baked into permanent scroll coordinates.
      const routeShift = page.getBoundingClientRect().top + window.scrollY - documentTop(page);
      layout.current = {
        ...layout.current,
        stops,
        width: window.innerWidth,
        height,
        heroTop: rect.top + window.scrollY - routeShift,
        heroHeight: rect.height,
        heroWidth: rect.width,
        mobile: window.innerWidth <= 600,
      };
      update();
    };
    const observer = new ResizeObserver(measure);
    observer.observe(page);
    page
      .querySelectorAll(".hero-copy, .story-section")
      .forEach((element) => observer.observe(element));
    window.addEventListener("scroll", scheduleUpdate, { passive: true });
    window.addEventListener("resize", measure);
    document.fonts.ready.then(() => {
      if (page.isConnected) measure();
    });
    measure();
    return () => {
      observer.disconnect();
      window.removeEventListener("scroll", scheduleUpdate);
      window.removeEventListener("resize", measure);
      cancelAnimationFrame(frame);
    };
  }, [root]);

  return layout;
}
