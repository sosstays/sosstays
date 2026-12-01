"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { ArrowRight, ArrowUpRight, Search, X } from "lucide-react";
import { useStage } from "@/components/resources/Stage";

export type SearchEntry = {
  id: string;
  title: string;
  href: string;
  external: boolean;
  whyRead: string;
  section: string;
};

const HOLD_MS = 2200;
const TYPE_MS = 42;
const ERASE_MS = 18;
const MAX_RESULTS = 7;

// Every word typed has to appear somewhere in the title, the "why read
// this" line or the section name. Small, forgiving and instant: the whole
// hub is already on the page, so there is nothing to fetch.
function matches(entry: SearchEntry, words: string[]) {
  const haystack = `${entry.title} ${entry.whyRead} ${entry.section}`.toLowerCase();
  return words.every((word) => haystack.includes(word));
}

// The hub's search bar, modelled on the homepage one: while it is empty it
// types out example questions, and the questions follow the chosen stage
// (researching / already hosting). It is also a real search over every
// resource on the page.
//
// The typing is decoration only (aria-hidden, skipped for reduced motion)
// and sits inside a fixed-height bar, so it never moves the layout.
export function HubSearch({
  entries,
  prompts,
}: {
  entries: SearchEntry[];
  prompts: { researching: string[]; hosting: string[] };
}) {
  const stage = useStage();
  const listId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");
  const [focused, setFocused] = useState(false);

  // No stage chosen: alternate between the two sets.
  const active = useMemo(() => {
    if (stage) return prompts[stage];
    const mixed: string[] = [];
    const longest = Math.max(prompts.researching.length, prompts.hosting.length);
    for (let i = 0; i < longest; i++) {
      if (prompts.researching[i]) mixed.push(prompts.researching[i]);
      if (prompts.hosting[i]) mixed.push(prompts.hosting[i]);
    }
    return mixed;
  }, [stage, prompts]);

  const [typed, setTyped] = useState(active[0] ?? "");
  const idle = query === "" && !focused;

  useEffect(() => {
    if (!idle || active.length === 0) return;
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout>;
    const wait = (ms: number) => new Promise<void>((resolve) => (timer = setTimeout(resolve, ms)));
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    (async () => {
      let i = 0;
      setTyped(active[0]);
      if (reduced || active.length < 2) return;
      await wait(HOLD_MS);
      while (!cancelled) {
        const current = active[i];
        for (let n = current.length - 1; n >= 0 && !cancelled; n--) {
          setTyped(current.slice(0, n));
          await wait(ERASE_MS);
        }
        i = (i + 1) % active.length;
        const next = active[i];
        for (let n = 1; n <= next.length && !cancelled; n++) {
          setTyped(next.slice(0, n));
          await wait(TYPE_MS + Math.random() * 30);
        }
        await wait(HOLD_MS);
      }
    })();

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [active, idle]);

  const words = query.toLowerCase().split(/\s+/).filter((w) => w.length > 1);
  const results = words.length > 0 ? entries.filter((entry) => matches(entry, words)) : [];
  const shown = results.slice(0, MAX_RESULTS);
  const open = words.length > 0;

  return (
    <div className="relative mx-auto mt-9 w-full max-w-[720px] text-left">
      <form
        role="search"
        onSubmit={(e) => {
          e.preventDefault();
          // Enter goes to the first match.
          const first = document.querySelector<HTMLAnchorElement>(`[data-results="${listId}"] a`);
          first?.focus();
        }}
        className="relative flex items-center gap-3 rounded-[22px] border border-cream/35 bg-cream/15 py-2.5 pr-2.5 pl-5 backdrop-blur-xl transition-colors focus-within:border-cream focus-within:bg-cream/20"
      >
        <Search strokeWidth={2} className="h-5 w-5 shrink-0 text-cream" aria-hidden="true" />
        <div className="relative min-w-0 flex-1">
          <input
            ref={inputRef}
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            onKeyDown={(e) => {
              if (e.key === "Escape") setQuery("");
            }}
            aria-label="Search the Host Resource Hub"
            aria-controls={listId}
            autoComplete="off"
            enterKeyHint="search"
            placeholder={focused ? "Type a question or a topic" : ""}
            className="h-11 w-full bg-transparent text-[15px] text-cream outline-none placeholder:text-cream/60 sm:text-lg [&::-webkit-search-cancel-button]:hidden"
          />
          {idle && (
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 flex items-center truncate text-[15px] text-cream sm:text-lg"
            >
              <span className="truncate">{typed}</span>
              <span className="ml-0.5 inline-block h-[1.1em] w-0.5 shrink-0 animate-pulse bg-light-sage motion-reduce:animate-none" />
            </span>
          )}
        </div>
        {query ? (
          <button
            type="button"
            onClick={() => {
              setQuery("");
              inputRef.current?.focus();
            }}
            aria-label="Clear search"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-cream hover:bg-cream/15 focus-visible:outline focus-visible:outline-2 focus-visible:outline-cream"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        ) : (
          <button
            type="button"
            onClick={() => inputRef.current?.focus()}
            className="flex shrink-0 items-center gap-2 rounded-full bg-cream px-4 py-3 text-sm font-semibold text-maroon focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cream sm:px-6"
          >
            <span className="hidden sm:inline">Find a guide</span>
            <ArrowRight strokeWidth={2} className="h-4 w-4" aria-hidden="true" />
          </button>
        )}
      </form>

      <p role="status" className="sr-only">
        {open ? (results.length === 0 ? "No guides match." : `${results.length} guides match.`) : ""}
      </p>

      <div id={listId} data-results={listId}>
        {open && (
          <div className="absolute inset-x-0 top-full z-40 mt-2 overflow-hidden rounded-2xl border border-sage-grey/40 bg-bright-cream text-near-black shadow-xl">
            {shown.length > 0 ? (
              <ul>
                {shown.map((entry) => {
                  const body = (
                    <>
                      <span className="block text-[15px] font-semibold text-forest-green">
                        {entry.title}
                        {entry.external && <ArrowUpRight size={14} aria-hidden="true" className="ml-1 inline" />}
                      </span>
                      <span className="mt-0.5 block text-[13px] text-near-black/70">
                        {entry.section} · {entry.whyRead}
                      </span>
                    </>
                  );
                  const className =
                    "block px-5 py-3 hover:bg-light-forest-green focus-visible:bg-light-forest-green focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-forest-green";
                  return (
                    <li key={entry.id} className="border-b border-sage-grey/25 last:border-0">
                      {entry.external ? (
                        <a href={entry.href} target="_blank" rel="noopener noreferrer" className={className}>
                          {body}
                          <span className="sr-only"> (opens in a new tab)</span>
                        </a>
                      ) : (
                        <Link href={entry.href} className={className}>
                          {body}
                        </Link>
                      )}
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="px-5 py-4 text-sm text-near-black/75">
                Nothing matches that yet. Try a shorter word, or browse the sections below.
              </p>
            )}
            {results.length > shown.length && (
              <p className="border-t border-sage-grey/25 px-5 py-2.5 text-[13px] text-near-black/70">
                Showing {shown.length} of {results.length}. Keep typing to narrow it down.
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
