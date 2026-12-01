"use client";

import { useCallback, useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { ChevronLeft, ChevronRight, Pause, Play } from "lucide-react";
import { useStage } from "@/components/resources/Stage";

const ADVANCE_MS = 5200;

type Slide = {
  id: string;
  /** Position when "researching" is chosen. */
  r: number;
  /** Position when "hosting" is chosen. */
  h: number;
  node: ReactNode;
};

const ARROW =
  "flex h-11 w-11 items-center justify-center rounded-full border border-forest-green/40 bg-bright-cream text-forest-green transition-colors hover:bg-forest-green hover:text-cream disabled:opacity-35 disabled:hover:bg-bright-cream disabled:hover:text-forest-green focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-forest-green motion-reduce:transition-none";

// A section's resources as a row of sliding cards. Every card is in the
// HTML (it is an ordinary horizontally scrolling list, so it also works by
// swipe, trackpad, keyboard and with no JavaScript). On top of that it
// moves on by one card every few seconds while it is on screen, and stops
// for good as soon as the visitor hovers, focuses, scrolls or presses
// pause. It never auto-plays for visitors who prefer reduced motion.
//
// Stage order works as in <StageOrder>: CSS `order` before hydration, the
// same order in the DOM after it.
export function ItemSlider({ slides, label }: { slides: Slide[]; label: string }) {
  const stage = useStage();
  const trackRef = useRef<HTMLUListElement>(null);
  const [atStart, setAtStart] = useState(true);
  const [atEnd, setAtEnd] = useState(false);
  // Auto-advance starts on, except for visitors who prefer reduced motion.
  const [playing, setPlaying] = useState(
    () => typeof window === "undefined" || !window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
  const [canPlay, setCanPlay] = useState(false);
  const [onScreen, setOnScreen] = useState(false);
  const [hovering, setHovering] = useState(false);

  const sorted = stage ? [...slides].sort((a, b) => (stage === "researching" ? a.r - b.r : a.h - b.h)) : slides;

  const measure = useCallback(() => {
    const track = trackRef.current;
    if (!track) return;
    setAtStart(track.scrollLeft <= 2);
    setAtEnd(track.scrollLeft + track.clientWidth >= track.scrollWidth - 2);
  }, []);

  const step = useCallback((direction: 1 | -1, wrap = false) => {
    const track = trackRef.current;
    const card = track?.querySelector<HTMLElement>("li");
    if (!track || !card) return;
    const gap = parseFloat(getComputedStyle(track).columnGap || "0");
    const end = track.scrollLeft + track.clientWidth >= track.scrollWidth - 2;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (wrap && direction === 1 && end) track.scrollTo({ left: 0, behavior: reduced ? "auto" : "smooth" });
    else track.scrollBy({ left: direction * (card.offsetWidth + gap), behavior: reduced ? "auto" : "smooth" });
  }, []);

  useEffect(() => {
    const track = trackRef.current;
    if (!track) return;
    const update = () => {
      measure();
      setCanPlay(track.scrollWidth > track.clientWidth + 2);
    };
    update();
    track.addEventListener("scroll", measure, { passive: true });
    window.addEventListener("resize", update);
    const observer = new IntersectionObserver(([entry]) => setOnScreen(entry.isIntersecting), { threshold: 0.5 });
    observer.observe(track);
    return () => {
      track.removeEventListener("scroll", measure);
      window.removeEventListener("resize", update);
      observer.disconnect();
    };
  }, [measure]);

  // Back to the first card when the order changes.
  useEffect(() => {
    trackRef.current?.scrollTo({ left: 0 });
  }, [stage]);

  useEffect(() => {
    if (!playing || !canPlay || !onScreen || hovering) return;
    const timer = setInterval(() => step(1, true), ADVANCE_MS);
    return () => clearInterval(timer);
  }, [playing, canPlay, onScreen, hovering, step]);

  return (
    <div
      role="group"
      aria-roledescription="carousel"
      aria-label={label}
      onMouseEnter={() => setHovering(true)}
      onMouseLeave={() => setHovering(false)}
    >
      <ul
        ref={trackRef}
        tabIndex={-1}
        // Keyboard focus or a touch on a card stops the auto-advance for good.
        onFocusCapture={() => setPlaying(false)}
        onTouchStart={() => setPlaying(false)}
        className="sos-slider-track mt-7 flex snap-x snap-mandatory gap-4 overflow-x-auto scroll-smooth pb-3 motion-reduce:scroll-auto"
      >
        {sorted.map((slide) => (
          <li
            key={slide.id}
            // `relative` keeps visually hidden (absolutely positioned) text inside
            // the card, so it cannot widen the page from an off-screen slide.
            className="sos-stage-item relative w-[82%] flex-none snap-start sm:w-[calc(50%-8px)] lg:w-[calc((100%-32px)/3)]"
            style={{ "--o-r": slide.r, "--o-h": slide.h } as CSSProperties}
          >
            {slide.node}
          </li>
        ))}
      </ul>

      {canPlay && (
        <div className="mt-3 flex items-center gap-2">
          <button type="button" onClick={() => step(-1)} disabled={atStart} aria-label={`Previous in ${label}`} className={ARROW}>
            <ChevronLeft size={20} aria-hidden="true" />
          </button>
          <button type="button" onClick={() => step(1)} disabled={atEnd} aria-label={`Next in ${label}`} className={ARROW}>
            <ChevronRight size={20} aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => setPlaying((p) => !p)}
            aria-label={playing ? `Pause ${label} slides` : `Play ${label} slides`}
            className={`${ARROW} ml-1`}
          >
            {playing ? <Pause size={16} aria-hidden="true" /> : <Play size={16} aria-hidden="true" />}
          </button>
        </div>
      )}
    </div>
  );
}
