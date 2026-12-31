"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronDown } from "lucide-react";
import type { BlogHeading } from "@/sanity/portableText";

// Table of contents for a blog post: a numbered card at the top of the
// article, plus a slim bar pinned under the site nav once the card has
// scrolled out of view. The bar shows the section being read, a reading
// progress line, and a "Jump to" menu with the full list.
//
// Heading ids come from the server (extractBlogHeadings) so they match the
// ids the article body renders. The article element is found by id to work
// out reading progress.
// Authors sometimes number their own headings ("1. Newcastle cottages");
// drop that prefix in the contents so it doesn't sit next to our own number.
const label = (text: string) => text.replace(/^\d+[.)]\s+/, "");

export function BlogToc({
  headings,
  articleId,
  showCard = true,
}: {
  headings: BlogHeading[];
  articleId: string;
  /** False when the post already has a hand-typed contents list. */
  showCard?: boolean;
}) {
  const cardRef = useRef<HTMLDivElement>(null);
  const barRef = useRef<HTMLDivElement>(null);
  const [navBottom, setNavBottom] = useState(80);
  const [visible, setVisible] = useState(false);
  const [open, setOpen] = useState(false);
  const [activeId, setActiveId] = useState(headings[0]?.id ?? "");
  const [progress, setProgress] = useState(0);

  // The site nav is sticky and its height changes between mobile and
  // desktop, so it is measured on every update rather than hard-coded.
  const measureNav = () => {
    const nav = document.querySelector<HTMLElement>("nav[class*='sticky']");
    return nav ? Math.round(nav.getBoundingClientRect().height) : 80;
  };

  useEffect(() => {
    let frame = 0;
    const update = () => {
      frame = 0;
      const navBottom = measureNav();
      setNavBottom(navBottom);
      const line = navBottom + 72;
      let current = headings[0]?.id ?? "";
      for (const h of headings) {
        const el = document.getElementById(h.id);
        if (el && el.getBoundingClientRect().top <= line) current = h.id;
      }
      setActiveId(current);

      const article = document.getElementById(articleId);
      if (article) {
        const rect = article.getBoundingClientRect();
        const total = rect.height - window.innerHeight;
        const done = Math.min(1, Math.max(0, total > 0 ? -rect.top / total : 0));
        setProgress(done);
      }

      const card = cardRef.current;
      if (card) {
        const show = card.getBoundingClientRect().bottom < navBottom;
        setVisible(show);
        if (!show) setOpen(false);
      } else {
        const show = window.scrollY > 600;
        setVisible(show);
        if (!show) setOpen(false);
      }
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    frame = requestAnimationFrame(update);
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      if (frame) cancelAnimationFrame(frame);
    };
  }, [headings, articleId]);

  // Close the menu on outside click, Escape, or when the bar hides.
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (!barRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  if (headings.length < 3) return null;
  const active = headings.find((h) => h.id === activeId) ?? headings[0];

  return (
    <>
      {showCard && (
        <nav
          ref={cardRef}
          aria-label="Table of contents"
          className="mb-10 rounded-lg border border-sage-grey/45 bg-white px-6 py-5 sm:px-7"
        >
          <p className="mb-3 flex items-baseline justify-between text-[15px] font-semibold text-[#1C1C1C]">
            In this article
            <span className="text-xs font-normal text-near-black/50">{headings.length} sections</span>
          </p>
          <ol className="gap-x-9 sm:columns-2">
            {headings.map((h, i) => (
              <li key={h.id} className="break-inside-avoid">
                <a
                  href={`#${h.id}`}
                  className="flex gap-2.5 py-1.5 text-sm leading-snug text-forest-green hover:underline hover:underline-offset-4"
                >
                  <span className="w-5 flex-none pt-0.5 text-xs font-semibold text-light-sage">
                    {String(i + 1).padStart(2, "0")}
                  </span>
                  <span>{label(h.text)}</span>
                </a>
              </li>
            ))}
          </ol>
        </nav>
      )}

      <div
        ref={barRef}
        inert={!visible}
        aria-hidden={!visible}
        style={{ top: navBottom }}
        className={`fixed inset-x-0 z-30 border-b border-sage-grey/45 bg-cream/95 shadow-[0_6px_16px_-12px_rgba(0,0,0,0.3)] backdrop-blur transition-all duration-200 ${
          visible ? "translate-y-0 opacity-100" : "pointer-events-none -translate-y-2 opacity-0"
        }`}
      >
        <div className="mx-auto flex h-12 max-w-6xl items-center gap-3 px-4 text-[13px] sm:px-8">
          <span className="hidden flex-none text-near-black/55 sm:inline">Reading:</span>
          <span className="min-w-0 flex-1 truncate font-semibold text-forest-green">{label(active.text)}</span>
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            aria-expanded={open}
            aria-haspopup="true"
            className="flex flex-none items-center gap-1.5 rounded-full bg-forest-green px-4 py-2 text-xs font-medium text-cream transition-opacity hover:opacity-90"
          >
            Jump to
            <ChevronDown
              size={14}
              aria-hidden="true"
              className={`transition-transform ${open ? "rotate-180" : ""}`}
            />
          </button>
        </div>

        {open && (
          <div className="absolute inset-x-4 top-[52px] mx-auto max-h-[70vh] max-w-6xl overflow-y-auto sm:inset-x-8">
            <ul className="ml-auto w-full max-w-sm rounded-[10px] border border-sage-grey/50 bg-white p-2 shadow-[0_18px_36px_-16px_rgba(0,0,0,0.35)]">
              {headings.map((h) => (
                <li key={h.id}>
                  <a
                    href={`#${h.id}`}
                    onClick={() => setOpen(false)}
                    className={`block rounded-md px-3 py-2.5 text-sm leading-snug hover:bg-light-forest-green ${
                      h.id === active.id ? "bg-light-forest-green font-semibold text-forest-green" : "text-[#222]"
                    }`}
                  >
                    {label(h.text)}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        )}

        <div
          aria-hidden="true"
          className="absolute bottom-[-1px] left-0 h-0.5 bg-forest-green"
          style={{ width: `${progress * 100}%` }}
        />
      </div>
    </>
  );
}
