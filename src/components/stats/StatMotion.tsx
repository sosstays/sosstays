"use client";

import { useEffect, useRef, type ReactNode } from "react";

// Starts a statistic's animation the first time it scrolls into view: sets
// data-run (which globals.css uses to grow bars, sweep donuts and draw
// lines) and counts the number up.
//
// The server always renders the real, final figure, so the number is never
// wrong: with JavaScript off, reduced motion on, or if this never runs,
// the finished graphic just sits there. The count-up only ever rewrites
// the digits of a value that has exactly one number in it ("44.9%",
// "€16,648", "8,419,318"), and always finishes on the exact original text;
// dates, ranges and worded values ("2 December 2026", "6-8 days", "one in
// five") are left alone.

const NUMBER = /\d[\d,]*(?:\.\d+)?/g;

function countUp(el: Element, duration: number) {
  const final = el.textContent ?? "";
  const matches = final.match(NUMBER);
  if (!matches || matches.length !== 1) return;
  const token = matches[0];
  const target = Number(token.replace(/,/g, ""));
  if (!Number.isFinite(target) || target === 0) return;
  const decimals = token.includes(".") ? token.split(".")[1].length : 0;
  const grouped = token.includes(",");
  const [before, after] = final.split(token);
  const format = (n: number) =>
    n.toLocaleString("en-IE", { minimumFractionDigits: decimals, maximumFractionDigits: decimals, useGrouping: grouped });
  const t0 = performance.now();
  const step = (t: number) => {
    const p = Math.min(1, (t - t0) / duration);
    if (p >= 1) {
      el.textContent = final;
      return;
    }
    const eased = 1 - Math.pow(1 - p, 3);
    el.textContent = `${before}${format(target * eased)}${after}`;
    requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

export function StatMotion({
  children,
  className,
  as: Tag = "div",
}: {
  children: ReactNode;
  className?: string;
  as?: "div" | "li" | "figure";
}) {
  const ref = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    const run = (animateNumbers: boolean) => {
      node.setAttribute("data-run", "");
      if (animateNumbers) node.querySelectorAll("[data-countup]").forEach((el) => countUp(el, 1150));
    };
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches || typeof IntersectionObserver === "undefined") {
      run(false);
      return;
    }
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        observer.disconnect();
        run(true);
      },
      { rootMargin: "0px 0px -8% 0px" }
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  const Component = Tag as "div";
  return (
    <Component ref={ref as React.RefObject<HTMLDivElement>} data-stat-motion="" className={className}>
      {children}
    </Component>
  );
}
