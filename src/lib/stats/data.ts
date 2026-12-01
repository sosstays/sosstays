import { cache } from "react";
import { client } from "@/sanity/client";
import { STATS_DATA_QUERY } from "@/sanity/queries";
import { MARKET } from "@/lib/market";
import type { Stat, StatCategory, StatSourceRef, StatsData, StatsHub } from "./types";

// Local-only preview of the seed set before it is imported into Sanity:
//   STATS_SEED_PREVIEW=1 npm run dev
// Reads scripts/stats/seed-data.json and treats every figure as published.
// Ignored in production builds, so unreviewed figures can never go live
// this way.
const SEED_PREVIEW = process.env.STATS_SEED_PREVIEW === "1" && process.env.NODE_ENV !== "production";

type SeedFile = {
  market: string;
  hub: Record<string, unknown> & { featured?: string[] };
  categories: { slug: string; title: string; order: number; intro: string }[];
  sources: (StatSourceRef & { key: string })[];
  stats: (Omit<Stat, "_id" | "category" | "source" | "status"> & { category: string; source: string })[];
};

const toBlocks = (paragraphs: unknown) =>
  Array.isArray(paragraphs)
    ? paragraphs.map((text, i) => ({
        _type: "block",
        _key: `p${i}`,
        style: "normal",
        markDefs: [],
        children: [{ _type: "span", _key: `s${i}`, text: String(text), marks: [] }],
      }))
    : null;

async function loadSeed(): Promise<StatsData> {
  const seed = (await import("../../../scripts/stats/seed-data.json")).default as unknown as SeedFile;
  const categories: StatCategory[] = seed.categories.map((c) => ({
    ...c,
    seo: { title: c.title, description: c.intro },
  }));
  const sources: StatSourceRef[] = seed.sources.map(({ key, ...s }) => ({ _id: key, ...s }));
  const stats: Stat[] = seed.stats.map((s) => {
    const category = categories.find((c) => c.slug === s.category);
    const source = seed.sources.find((src) => src.key === s.source);
    return {
      ...s,
      _id: `seed-${s.slug}`,
      _updatedAt: "2026-12-01T00:00:00Z",
      publishedAt: "2026-12-01T00:00:00Z",
      lastVerified: "2026-12-01",
      status: "published",
      category: category ? { title: category.title, slug: category.slug } : null,
      source: source ? { name: source.name, publisher: source.publisher, url: source.url, licence: source.licence } : null,
      seo: { title: s.title, description: s.statement },
    } as Stat;
  });
  const hub = seed.hub as Record<string, unknown>;
  return {
    hub: {
      _updatedAt: "2026-12-01T00:00:00Z",
      title: hub.title as string,
      intro: hub.intro as string,
      featuredSlugs: seed.hub.featured ?? [],
      howToCite: hub.howToCite as string,
      faqs: hub.faqs as StatsHub["faqs"],
      methodology: toBlocks(hub.methodology),
      correctionPolicy: toBlocks(hub.correctionPolicy),
      correctionsEmail: hub.correctionsEmail as string,
      seo: { title: hub.seoTitle as string, description: hub.seoDescription as string },
    },
    categories,
    sources,
    stats,
    current: stats,
  };
}

// Everything the statistics pages, feeds, embeds and sitemap need, in one
// request-deduplicated fetch.
export const getStatsData = cache(async (): Promise<StatsData> => {
  if (SEED_PREVIEW) return loadSeed();
  const raw = (await client.fetch(STATS_DATA_QUERY)) as unknown as {
    hub: StatsHub | null;
    categories: StatCategory[] | null;
    sources: StatSourceRef[] | null;
    stats: Stat[] | null;
  };
  // A figure with no source or statement can't be cited, so it is never
  // shown, whatever its status says.
  const stats = (raw.stats ?? []).filter((s) => s.slug && s.value && s.statement && s.sourceUrl && s.source?.name);
  return {
    hub: raw.hub ?? null,
    categories: raw.categories ?? [],
    sources: raw.sources ?? [],
    stats,
    current: stats.filter((s) => s.status === "published"),
  };
});

// The hub exists for a market once it has at least one published figure.
// Until then every /statistics URL 404s and nothing links to it, so an
// empty or half-built hub is never indexed.
export async function statsHubIsLive(): Promise<boolean> {
  try {
    return (await getStatsData()).current.length > 0;
  } catch {
    return false;
  }
}

export const STATS_MARKET = MARKET;

export function featuredStats(data: StatsData, limit = 6): Stat[] {
  const bySlug = new Map(data.current.map((s) => [s.slug, s]));
  const picked = (data.hub?.featuredSlugs ?? []).map((slug) => bySlug.get(slug)).filter((s): s is Stat => Boolean(s));
  return (picked.length > 0 ? picked : data.current).slice(0, limit);
}

export function relatedStats(data: StatsData, stat: Stat, limit = 3): Stat[] {
  const others = data.current.filter((s) => s.slug !== stat.slug);
  const sameCategory = others.filter((s) => s.category?.slug === stat.category?.slug);
  const sameSource = others.filter((s) => s.source?.name === stat.source?.name && !sameCategory.includes(s));
  return [...sameCategory, ...sameSource].slice(0, limit);
}

// Newest of the hub's own edit date and every figure's edit date: the
// "Last updated" shown on the hub and used for dateModified.
export function latestUpdate(data: StatsData, stats: Stat[] = data.current): string | null {
  const dates = [...stats.map((s) => s._updatedAt), stats === data.current ? data.hub?._updatedAt : null].filter(
    (d): d is string => Boolean(d)
  );
  return dates.length > 0 ? dates.sort().at(-1)! : null;
}
