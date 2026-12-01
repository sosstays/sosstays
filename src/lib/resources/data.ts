import { cache } from "react";
import { client } from "@/sanity/client";
import { RESOURCE_BACKLINK_QUERY, RESOURCE_HUB_QUERY } from "@/sanity/queries";
import { MARKET } from "@/lib/market";
import { RESERVED_SECTION_SLUGS } from "./order";
import type { ResourceHub, ResourceItem, ResourceSection, StageConfig } from "./types";
import seed from "../../../data/resource-hub.seed.json";

// Local preview of the hub before anything is published in Sanity:
//   RESOURCES_SEED_PREVIEW=1 npm run dev
// reads data/resource-hub.seed.json instead of the published hub. Ignored
// in production builds, so the live site only ever shows published content.
export const SEED_PREVIEW = process.env.RESOURCES_SEED_PREVIEW === "1" && process.env.NODE_ENV !== "production";

type RawItem = Partial<ResourceItem> | null;

function cleanItems(items: RawItem[] | null | undefined): ResourceItem[] {
  const seen = new Set<string>();
  const out: ResourceItem[] = [];
  for (const item of items ?? []) {
    // Dropped: dangling references, and items whose target isn't published
    // yet (no title or no href), so the hub never shows a dead link.
    if (!item?.id || !item.title || !item.href || !item.whyRead || seen.has(item.id)) continue;
    seen.add(item.id);
    out.push({
      id: item.id,
      title: item.title,
      href: item.href,
      external: Boolean(item.external),
      source: item.source ?? null,
      postSlug: item.postSlug ?? null,
      image: item.image?.asset ? item.image : null,
      whyRead: item.whyRead,
      stage: item.stage === "researching" || item.stage === "hosting" ? item.stage : "both",
      format: item.format ?? "guide",
      featured: Boolean(item.featured),
      lastChecked: item.lastChecked ?? null,
    });
  }
  return out;
}

/* eslint-disable @typescript-eslint/no-explicit-any */
function cleanStage(raw: any, fallbackLabel: string, fallbackHeading: string, fallbackPrompts: string[]): StageConfig {
  const prompts = (raw?.searchPrompts ?? []).filter((p: unknown) => typeof p === "string" && p.trim());
  return {
    buttonLabel: raw?.buttonLabel || fallbackLabel,
    sectionOrder: (raw?.sectionOrder ?? []).filter(Boolean),
    leadHeading: raw?.leadHeading || fallbackHeading,
    leadText: raw?.leadText ?? null,
    featuredItems: cleanItems(raw?.featuredItems),
    cta: raw?.cta?.label && raw?.cta?.href ? { label: raw.cta.label, href: raw.cta.href } : null,
    searchPrompts: prompts.length > 0 ? prompts : fallbackPrompts,
    guideTitle: raw?.guideTitle || fallbackHeading,
    guideIntro: raw?.guideIntro || "",
    guideSeoTitle: raw?.guideSeoTitle ?? null,
    guideSeoDescription: raw?.guideSeoDescription ?? null,
  };
}

function cleanHub(raw: any): ResourceHub | null {
  if (!raw?.title) return null;
  const sections: ResourceSection[] = (raw.sections ?? [])
    .filter((s: any) => s?.slug && s.title && !RESERVED_SECTION_SLUGS.includes(s.slug))
    .map((s: any) => ({ ...s, intro: s.intro ?? "", rulesContent: Boolean(s.rulesContent), items: cleanItems(s.items) }))
    // A section with nothing published in it yet stays off the site.
    .filter((s: ResourceSection) => s.items.length > 0);
  if (sections.length === 0) return null;
  return {
    title: raw.title,
    intro: raw.intro ?? "",
    stageQuestion: raw.stageQuestion || "Where are you right now?",
    showAllLabel: raw.showAllLabel || "Show me everything",
    sections,
    keyDates: (raw.keyDates ?? []).filter((d: any) => d?.date && d.label && d.sourceUrl),
    keyDatesLastChecked: raw.keyDatesLastChecked ?? null,
    formHeading: raw.formHeading || "Is your home a fit for Sos Stays?",
    formIntro: raw.formIntro ?? null,
    faqs: (raw.faqs ?? []).filter((f: any) => f?.question && f.answer),
    researching: cleanStage(raw.researching, "I'm researching short-term letting", "Start here", [
      "Is short-term letting right for my home?",
      "Do I need planning permission?",
      "Long-term let or holiday let?",
    ]),
    hosting: cleanStage(raw.hosting, "I'm already hosting", "Fix the thing that's costing you time", [
      "How do I stop double bookings?",
      "How should I reply to a bad review?",
      "How do I get more direct bookings?",
    ]),
    seoTitle: raw.seoTitle ?? null,
    seoDescription: raw.seoDescription ?? null,
    seoImage: raw.seoImage ?? null,
    noIndex: raw.noIndex ?? null,
    updatedAt: raw.updatedAt ?? null,
  };
}

// Builds the same shape the GROQ query returns, from the seed file. Blog
// post titles come from Sanity (published posts only); a new page that is
// still a draft uses the working title in the seed.
async function hubFromSeed(): Promise<ResourceHub | null> {
  if (seed.market !== MARKET) return null;
  const items = seed.items as Record<string, any>;
  const slugs = Object.values(items)
    .filter((i) => i.linkType === "post")
    .map((i) => i.postSlug);
  const posts: { slug: string; title: string; coverImage?: any }[] = await client.fetch(
    `*[_type == "blogPost" && market == $market && slug.current in $slugs]{ "slug": slug.current, title, coverImage }`,
    { slugs }
  );
  const titles = new Map(posts.map((p) => [p.slug, p.title]));
  const covers = new Map(posts.map((p) => [p.slug, p.coverImage]));
  const toItem = (key: string): RawItem => {
    const item = items[key];
    if (!item) return null;
    const isPost = item.linkType === "post";
    return {
      id: key,
      title: isPost ? titles.get(item.postSlug) ?? (item.title ? `${item.title} (draft)` : undefined) : item.title,
      href: isPost ? `/blog/${item.postSlug}` : item.linkType === "page" ? item.path : item.url,
      external: item.linkType === "external",
      source: item.source,
      postSlug: isPost ? item.postSlug : null,
      image: isPost ? covers.get(item.postSlug) : null,
      whyRead: item.whyRead,
      stage: item.stage,
      format: item.format,
      featured: item.featured,
      lastChecked: item.lastChecked,
    };
  };
  const stage = (s: any) => ({ ...s, featuredItems: s.featuredItems.map(toItem) });
  return cleanHub({
    ...seed.hub,
    sections: seed.sections.map((s) => ({ ...s, id: s.slug, items: s.items.map(toItem) })),
    researching: stage(seed.hub.researching),
    hosting: stage(seed.hub.hosting),
  });
}
/* eslint-enable @typescript-eslint/no-explicit-any */

/**
 * The published hub for this market, or null when it isn't published yet
 * (every /resources URL then 404s and no link to it is shown anywhere).
 * Deduped per request.
 */
export const getResourceHub = cache(async (): Promise<ResourceHub | null> => {
  if (SEED_PREVIEW) return hubFromSeed();
  return cleanHub(await client.fetch(RESOURCE_HUB_QUERY));
});

/** The hub section that lists a blog post, for the link back from the post. */
export async function getPostHubSection(postId: string, postSlug: string): Promise<{ title: string; slug: string } | null> {
  if (SEED_PREVIEW) {
    const hub = await getResourceHub();
    const section = hub?.sections.find((s) => s.items.some((i) => i.postSlug === postSlug));
    return section ? { title: section.title, slug: section.slug } : null;
  }
  const section = await client.fetch(RESOURCE_BACKLINK_QUERY, { postId });
  return section?.slug && section.title ? { title: section.title, slug: section.slug } : null;
}
