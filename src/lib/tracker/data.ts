import { cache } from "react";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { client } from "@/sanity/client";
import { TRACKER_DATA_QUERY } from "@/sanity/queries";
import type { TrackerApplication, TrackerCoverageRow, TrackerData, TrackerHub, TrackerMilestone } from "./types";

// Local-only preview before anything is in Sanity:
//   node --env-file=.env.local scripts/tracker/weekly.mjs --preview
//   TRACKER_PREVIEW=1 npm run dev
// Reads the snapshot that command writes (.tracker-preview.json, never
// committed) plus scripts/tracker/seed-data.json, and shows unambiguous
// matches as if they had been published. Ignored in production builds.
const PREVIEW = process.env.TRACKER_PREVIEW === "1" && process.env.NODE_ENV !== "production";

export const TRACKER_PATH = "/short-term-letting-law-tracker";
export const PLANNING_PATH = `${TRACKER_PATH}/planning-applications`;

const DEFAULT_START = "2026-09-29";
// Only applications about making or keeping a short-term let are counted.
// New-build units, changes away from short-term letting and anything
// unclassified stay out unless a reviewer reclassifies them in the Studio.
const COUNTED_CATEGORIES = new Set(["change-of-use", "retention"]);

const toBlocks = (paragraphs: string[] | undefined) =>
  (paragraphs ?? []).map((text, i) => ({
    _type: "block",
    _key: `p${i}`,
    style: "normal",
    markDefs: [],
    children: [{ _type: "span", _key: `s${i}`, text, marks: [] }],
  }));

type Raw = {
  hub: TrackerHub | null;
  state: { dataAsOf?: string | null; updatedAt?: string | null; coverage?: TrackerCoverageRow[] | null } | null;
  milestones: TrackerMilestone[] | null;
  applications: TrackerApplication[] | null;
};

async function loadPreview(): Promise<Raw> {
  const seed = (await import("../../../scripts/tracker/seed-data.json")).default as unknown as {
    hub: Omit<TrackerHub, "methodology" | "knownGaps" | "correctionPolicy"> & { methodology: string[]; knownGaps: string[]; correctionPolicy: string[]; seoTitle: string; seoDescription: string };
    milestones: (Omit<TrackerMilestone, "_id"> & { key: string })[];
  };
  let snapshot: { dataAsOf?: string; coverage?: TrackerCoverageRow[]; applications?: TrackerApplication[] } = {};
  try {
    snapshot = JSON.parse(await readFile(join(process.cwd(), ".tracker-preview.json"), "utf8"));
  } catch {
    // No snapshot yet: the legal pages still preview, with no applications.
  }
  return {
    hub: {
      ...seed.hub,
      _updatedAt: "2026-12-01T00:00:00Z",
      methodology: toBlocks(seed.hub.methodology),
      knownGaps: toBlocks(seed.hub.knownGaps),
      correctionPolicy: toBlocks(seed.hub.correctionPolicy),
      seo: { title: seed.hub.seoTitle, description: seed.hub.seoDescription },
    },
    state: { dataAsOf: snapshot.dataAsOf ?? null, coverage: snapshot.coverage ?? [] },
    milestones: seed.milestones.map(({ key, ...m }) => ({ ...m, _id: key, sourceDate: "2026-12-01" })).sort((a, b) => b.date.localeCompare(a.date)),
    applications: (snapshot.applications ?? []).filter((a) => a.reviewStatus === "auto" && a.receivedDate).sort((a, b) => b.receivedDate.localeCompare(a.receivedDate)),
  };
}

// Everything the tracker's pages, feeds, graphics and sitemap need, in one
// request-deduplicated fetch.
export const getTrackerData = cache(async (): Promise<TrackerData> => {
  const raw = PREVIEW ? await loadPreview() : ((await client.fetch(TRACKER_DATA_QUERY)) as unknown as Raw);
  const hub = raw.hub ?? null;
  return {
    hub,
    dataAsOf: raw.state?.dataAsOf ?? raw.state?.updatedAt ?? null,
    coverage: raw.state?.coverage ?? [],
    milestones: (raw.milestones ?? []).filter((m) => m.sourceUrl && m.sourceName),
    applications: (raw.applications ?? []).filter((a) => a.planningRef && a.planningAuthority && a.county && (!a.category || COUNTED_CATEGORIES.has(a.category))),
    startDate: hub?.countStartDate || DEFAULT_START,
    startLabel: hub?.countStartLabel || "the day the short-term letting retention regulations (S.I. No. 500 of 2026) were made",
    startSourceUrl: hub?.countStartSourceUrl || "https://www.irishstatutebook.ie/eli/2026/si/500/made/en/html",
    minDecidedForRates: hub?.minDecidedForRates ?? 30,
    minForCountyPage: hub?.minForCountyPage ?? 5,
  };
});

// The section exists once its hub document is published. Until then every
// tracker URL 404s and nothing links to it.
export async function trackerIsLive(): Promise<boolean> {
  try {
    return Boolean((await getTrackerData()).hub?.title);
  } catch {
    return false;
  }
}
