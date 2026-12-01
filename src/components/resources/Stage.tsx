"use client";

import {
  createContext,
  useContext,
  useEffect,
  useSyncExternalStore,
  type CSSProperties,
  type ElementType,
  type ReactNode,
} from "react";
import { isStage, type Stage } from "@/lib/resources/types";

// The visitor's stage on /resources ("researching" / "hosting" / none).
//
// The page is server-rendered in full, in the default order, for everyone.
// A stage only changes the ORDER of what is already on the page:
//
//  1. An inline script (see StageBootScript) sets data-stage on the root
//     before first paint, and CSS `order` rules in globals.css reorder the
//     blocks. So a returning visitor never sees the page jump.
//  2. After hydration, <StageOrder> moves the same blocks in the DOM to
//     match, so keyboard and screen-reader order follow what is on screen.
//
// Nothing is hidden for either stage, and the canonical URL stays /resources.

const STORAGE_KEY = "sos-resources-stage";
const PARAM = "stage";

// `undefined` = not read from the URL / storage yet.
let current: Stage | null | undefined;
const listeners = new Set<() => void>();

function readInitial(): Stage | null {
  try {
    const fromUrl = new URLSearchParams(window.location.search).get(PARAM);
    if (isStage(fromUrl)) return fromUrl;
  } catch {
    // Ignore: fall through to storage.
  }
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    if (isStage(stored)) return stored;
  } catch {
    // Storage can be blocked (private mode, strict settings). Not an error.
  }
  return null;
}

function getSnapshot(): Stage | null {
  if (current === undefined) current = readInitial();
  return current;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

// Keeps the choice in localStorage and in the address bar (?stage=…), so a
// link can be shared. The canonical tag still points at /resources.
function persist(stage: Stage | null) {
  try {
    if (stage) window.localStorage.setItem(STORAGE_KEY, stage);
    else window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore: the choice still applies for this visit.
  }
  try {
    const url = new URL(window.location.href);
    if (stage) url.searchParams.set(PARAM, stage);
    else url.searchParams.delete(PARAM);
    if (url.href !== window.location.href) window.history.replaceState(window.history.state, "", url);
  } catch {
    // Ignore.
  }
}

function setStage(stage: Stage | null) {
  current = stage;
  persist(stage);
  listeners.forEach((listener) => listener());
}

const StageContext = createContext<Stage | null>(null);

export function useStage(): Stage | null {
  return useContext(StageContext);
}

/** Wraps the hub. Its data-stage attribute drives the CSS reorder. */
export function StageRoot({ children, className }: { children: ReactNode; className?: string }) {
  const stage = useSyncExternalStore(subscribe, getSnapshot, () => null);

  useEffect(() => {
    // A stage in the URL wins over a remembered one (a shared link, or a
    // client-side navigation to /resources?stage=…).
    let fromUrl: string | null = null;
    try {
      fromUrl = new URLSearchParams(window.location.search).get(PARAM);
    } catch {
      // Ignore.
    }
    if (isStage(fromUrl) && fromUrl !== getSnapshot()) setStage(fromUrl);
    else persist(getSnapshot());
  }, []);

  return (
    <StageContext.Provider value={stage}>
      <div data-stage={stage ?? undefined} suppressHydrationWarning className={`group/stage ${className ?? ""}`}>
        {children}
      </div>
    </StageContext.Provider>
  );
}

type OrderItem = {
  id: string;
  /** Position when "researching" is chosen. */
  r: number;
  /** Position when "hosting" is chosen. */
  h: number;
  node: ReactNode;
};

/**
 * Renders every item, always. With a stage chosen, the items are sorted by
 * that stage's position. `--o-r` / `--o-h` feed the CSS `order` rules that
 * do the same reorder before hydration, so the parent must be a flex or
 * grid container.
 */
export function StageOrder({
  items,
  as: Tag = "div",
  itemAs: ItemTag = "div",
  className,
  itemClassName = "",
}: {
  items: OrderItem[];
  as?: ElementType;
  itemAs?: ElementType;
  className?: string;
  itemClassName?: string;
}) {
  const stage = useStage();
  const sorted = stage ? [...items].sort((a, b) => (stage === "researching" ? a.r - b.r : a.h - b.h)) : items;
  return (
    <Tag className={className}>
      {sorted.map((item) => (
        <ItemTag
          key={item.id}
          className={`sos-stage-item ${itemClassName}`}
          style={{ "--o-r": item.r, "--o-h": item.h } as CSSProperties}
        >
          {item.node}
        </ItemTag>
      ))}
    </Tag>
  );
}

type Labels = { researching: string; hosting: string; all: string };

const OPTION_BASE =
  "rounded-full border font-semibold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 motion-reduce:transition-none";

/** The question at the top of the hub: two choices and "show me everything". */
export function StageQuestion({ question, labels }: { question: string; labels: Labels }) {
  const stage = useStage();
  return (
    <div role="group" aria-labelledby="stage-question" className="mx-auto mt-8 max-w-[640px]">
      <h2 id="stage-question" className="mb-3.5 font-serif text-xl font-bold tracking-tight text-cream sm:text-2xl">
        {question}
      </h2>
      <div className="flex flex-col items-stretch justify-center gap-3 sm:flex-row">
        {(["researching", "hosting"] as const).map((option) => (
          <button
            key={option}
            type="button"
            aria-pressed={stage === option}
            onClick={() => setStage(option)}
            className={`${OPTION_BASE} border-cream px-6 py-3.5 text-[15px] text-cream hover:bg-cream/15 focus-visible:outline-cream ${
              option === "researching"
                ? "group-data-[stage=researching]/stage:bg-cream group-data-[stage=researching]/stage:text-maroon"
                : "group-data-[stage=hosting]/stage:bg-cream group-data-[stage=hosting]/stage:text-maroon"
            }`}
          >
            {labels[option]}
          </button>
        ))}
      </div>
      <button
        type="button"
        onClick={() => setStage(null)}
        className="mt-2 rounded-sm px-3 py-2.5 text-sm font-medium text-cream underline underline-offset-4 hover:opacity-80 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cream"
      >
        {labels.all}
      </button>
      <p className="mt-3 text-[13px] text-cream/75">Your choice only changes the order. Nothing is hidden.</p>
    </div>
  );
}

const BAR_OPTION = `${OPTION_BASE} border-forest-green/40 px-3.5 py-2.5 text-[13px] text-forest-green hover:bg-light-forest-green focus-visible:outline-forest-green`;

/** Sticky control so the stage can be switched from anywhere on the page. */
export function StageBar({ labels }: { labels: Labels }) {
  const stage = useStage();
  return (
    <div className="sticky top-0 z-30 border-b border-sage-grey/40 bg-cream/95 backdrop-blur">
      <div
        role="group"
        aria-label="Change the order of this page"
        className="mx-auto flex max-w-6xl flex-wrap items-center gap-2 px-4 py-2.5 sm:px-8"
      >
        <span className="mr-1 text-[13px] font-medium text-near-black/70">Show first:</span>
        <button
          type="button"
          aria-pressed={stage === "researching"}
          onClick={() => setStage("researching")}
          className={`${BAR_OPTION} group-data-[stage=researching]/stage:border-forest-green group-data-[stage=researching]/stage:bg-forest-green group-data-[stage=researching]/stage:text-cream`}
        >
          <span aria-hidden="true">Researching</span>
          <span className="sr-only">{labels.researching}</span>
        </button>
        <button
          type="button"
          aria-pressed={stage === "hosting"}
          onClick={() => setStage("hosting")}
          className={`${BAR_OPTION} group-data-[stage=hosting]/stage:border-forest-green group-data-[stage=hosting]/stage:bg-forest-green group-data-[stage=hosting]/stage:text-cream`}
        >
          <span aria-hidden="true">Already hosting</span>
          <span className="sr-only">{labels.hosting}</span>
        </button>
        <button
          type="button"
          aria-pressed={stage === null}
          onClick={() => setStage(null)}
          className={`${BAR_OPTION} group-[:not([data-stage])]/stage:border-forest-green group-[:not([data-stage])]/stage:bg-forest-green group-[:not([data-stage])]/stage:text-cream`}
        >
          <span aria-hidden="true">Everything</span>
          <span className="sr-only">{labels.all}</span>
        </button>
        <span role="status" className="sr-only">
          {stage === "researching"
            ? "Showing guides for people researching first. Nothing is hidden."
            : stage === "hosting"
              ? "Showing guides for hosts first. Nothing is hidden."
              : "Showing everything in the default order."}
        </span>
      </div>
    </div>
  );
}
