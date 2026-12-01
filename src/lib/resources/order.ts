import type { HubLink, ItemStage, ResourceHub, ResourceItem, ResourceSection, Stage } from "./types";

// Pure helpers for the hub's ordering rules. Kept free of Sanity and React
// so they can be unit-tested (tests/resources.test.ts).

export const GUIDE_PATHS: Record<Stage, string> = {
  researching: "/resources/getting-started",
  hosting: "/resources/for-hosts",
};

/** Slugs that belong to the two guide pages and can never be a section. */
export const RESERVED_SECTION_SLUGS = ["getting-started", "for-hosts"];

/**
 * Sections in a stage's order: the stage's own list first, then any section
 * the list leaves out, in the default order. A stage can only ever reorder.
 * It cannot drop a section.
 */
export function orderSections(hub: ResourceHub, stage: Stage | null): ResourceSection[] {
  if (!stage) return hub.sections;
  const bySlug = new Map(hub.sections.map((s) => [s.slug, s]));
  const ordered: ResourceSection[] = [];
  for (const slug of hub[stage].sectionOrder) {
    const section = bySlug.get(slug);
    if (section && !ordered.includes(section)) ordered.push(section);
  }
  for (const section of hub.sections) if (!ordered.includes(section)) ordered.push(section);
  return ordered;
}

/** Position of every section for a stage, keyed by slug (0-based). */
export function sectionRanks(hub: ResourceHub, stage: Stage): Record<string, number> {
  return Object.fromEntries(orderSections(hub, stage).map((s, i) => [s.slug, i]));
}

export function matchesStage(itemStage: ItemStage, stage: Stage): boolean {
  return itemStage === "both" || itemStage === stage;
}

/**
 * Items in a stage's order: those written for the stage (or for both) first,
 * the rest after, each group keeping the editor's order. Nothing is removed.
 */
export function orderItems(items: ResourceItem[], stage: Stage | null): ResourceItem[] {
  if (!stage) return items;
  return [...items.filter((i) => matchesStage(i.stage, stage)), ...items.filter((i) => !matchesStage(i.stage, stage))];
}

/** The items shown as cards on the hub: the featured ones, or the first four. */
export function hubCards(section: ResourceSection): ResourceItem[] {
  const featured = section.items.filter((i) => i.featured);
  return featured.length > 0 ? featured : section.items.slice(0, 4);
}

/** Most recent "last checked" date among a section's items (ISO), if any. */
export function sectionLastChecked(section: ResourceSection): string | null {
  const dates = section.items.map((i) => i.lastChecked).filter((d): d is string => Boolean(d));
  return dates.length ? dates.sort().at(-1)! : null;
}

/** The section's next step: its own, else the next section in the given order. */
export function resolveNextStep(section: ResourceSection, ordered: ResourceSection[]): HubLink {
  if (section.nextStep?.label && section.nextStep.href) return section.nextStep;
  const next = ordered[ordered.indexOf(section) + 1];
  return next
    ? { label: `Next: ${next.title}`, href: `/resources/${next.slug}` }
    : { label: "Next: tell us about your home", href: "/resources#fit" };
}

export function resolveSoftLink(section: ResourceSection): HubLink {
  return section.softLink?.label && section.softLink.href
    ? section.softLink
    : { label: "See how Sos Stays management works", href: "/landlords" };
}

const dateFormatter = new Intl.DateTimeFormat("en-IE", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

/** "2026-12-01" → "1 December 2026". Returns "" for a missing or invalid date. */
export function formatDate(iso?: string | null): string {
  if (!iso) return "";
  const date = new Date(`${iso.slice(0, 10)}T00:00:00Z`);
  return Number.isNaN(date.getTime()) ? "" : dateFormatter.format(date);
}
