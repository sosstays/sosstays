// Imports the seed set (scripts/stats/seed-data.json) into Sanity as DRAFTS
// for review. Nothing is published and nothing existing is overwritten.
//
//   node --env-file=.env.local scripts/stats/seed-import.mjs           dry run: lists what would be created
//   node --env-file=.env.local scripts/stats/seed-import.mjs --write   creates the drafts
//
// Needs SANITY_WRITE_TOKEN (an Editor token) for --write. Safe to re-run:
// every document is created with createIfNotExists under a fixed draft ID,
// so a draft you have already edited (or published) is left alone.
//
// Every statistic arrives with status "Needs review", no "last verified"
// date and no "first published" date, so the Studio will not let it be
// published until someone has opened the source and confirmed the figure.

import { readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { validateSeed } from "./lib.mjs";
import { draftSafeRef, sanityConfig, sanityMutate, sanityQuery } from "./sanity.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const seed = JSON.parse(await readFile(join(here, "seed-data.json"), "utf8"));
const write = process.argv.includes("--write");
const market = seed.market;

const problems = validateSeed(seed);
if (problems.length > 0) {
  console.error("The seed file breaks the house rules. Nothing imported.\n- " + problems.join("\n- "));
  process.exit(1);
}

const key = (prefix, i) => `${prefix}${i}`;
const blocks = (paragraphs) =>
  (paragraphs ?? []).map((text, i) => ({
    _type: "block",
    _key: key("b", i),
    style: "normal",
    markDefs: [],
    children: [{ _type: "span", _key: key("s", i), text, marks: [] }],
  }));

const categoryId = (slug) => `statCategory-${market}-${slug}`;
const sourceId = (k) => `statSource-${market}-${k}`;
const statId = (slug) => `statDataPoint-${market}-${slug}`;

const docs = [];

for (const c of seed.categories) {
  docs.push({
    _id: `drafts.${categoryId(c.slug)}`,
    _type: "statCategory",
    market,
    title: c.title,
    slug: { _type: "slug", current: c.slug },
    intro: c.intro,
    order: c.order,
  });
}

for (const s of seed.sources) {
  docs.push({
    _id: `drafts.${sourceId(s.key)}`,
    _type: "statSource",
    market,
    name: s.name,
    publisher: s.publisher,
    url: s.url,
    licence: s.licence,
    notes: s.notes + (s.scanRecommended ? " Scan: looks fine to enable." : " Scan: leave off."),
    checkFrequency: s.checkFrequency,
    // Always off: turning a source on for the daily scan is your decision.
    scanEnabled: false,
    watchUrls: (s.watchUrls ?? []).map((w, i) => ({ _type: "watchUrl", _key: key("w", i), label: w.label, url: w.url })),
  });
}

for (const s of seed.stats) {
  docs.push({
    _id: `drafts.${statId(s.slug)}`,
    _type: "statDataPoint",
    market,
    title: s.title,
    slug: { _type: "slug", current: s.slug },
    value: s.value,
    unit: s.unit,
    unitLabel: s.unitLabel,
    numericValue: s.numericValue,
    statement: s.statement,
    explanation: s.explanation,
    periodLabel: s.periodLabel,
    periodStart: s.periodStart,
    periodEnd: s.periodEnd,
    geographyType: s.geographyType,
    geographyName: s.geographyName,
    category: draftSafeRef(categoryId(s.category), "statCategory"),
    source: draftSafeRef(sourceId(s.source), "statSource"),
    sourceTitle: s.sourceTitle,
    sourceDate: s.sourceDate,
    sourceDatePrecision: s.sourceDatePrecision ?? "day",
    sourceUrl: s.sourceUrl,
    sourceLocation: s.sourceLocation,
    sourceQuote: s.sourceQuote,
    isOwnCalculation: false,
    methodNote: s.methodNote,
    chartType: s.chartType,
    chartSeries: (s.chartSeries ?? []).map((p, i) => ({ _type: "chartPoint", _key: key("p", i), ...p })),
    status: "needs-review",
    reviewNotes: ["Seed import. Read in the source on 2026-12-01; confirm again before publishing.", s.reviewNotes].filter(Boolean).join(" "),
  });
}

docs.push({
  _id: `drafts.statsHub-${market}`,
  _type: "statsHub",
  title: seed.hub.title,
  intro: seed.hub.intro,
  seoTitle: seed.hub.seoTitle,
  seoDescription: seed.hub.seoDescription,
  featuredStats: (seed.hub.featured ?? []).map((slug, i) => ({ _key: key("f", i), ...draftSafeRef(statId(slug), "statDataPoint") })),
  howToCite: seed.hub.howToCite,
  faqs: (seed.hub.faqs ?? []).map((f, i) => ({ _type: "faq", _key: key("q", i), ...f })),
  methodology: blocks(seed.hub.methodology),
  correctionPolicy: blocks(seed.hub.correctionPolicy),
  correctionsEmail: seed.hub.correctionsEmail,
});

// Drop undefined fields so the documents are clean.
const clean = (doc) => JSON.parse(JSON.stringify(doc));

const counts = docs.reduce((acc, d) => ({ ...acc, [d._type]: (acc[d._type] ?? 0) + 1 }), {});
console.log(`Seed for market "${market}":`, counts);

// --out=<file> writes the drafts as NDJSON instead of sending them, for
// loading with the Sanity CLI's own login (no token needed):
//   npx sanity dataset import <file> production --missing
// "--missing" skips anything that already exists, published or draft.
const outFile = process.argv.find((arg) => arg.startsWith("--out="))?.slice(6);
if (outFile) {
  await writeFile(outFile, docs.map((doc) => JSON.stringify(clean(doc))).join("\n") + "\n");
  console.log(`\nWrote ${docs.length} draft(s) to ${outFile}. Nothing sent to Sanity.`);
  process.exit(0);
}

if (!write) {
  for (const d of docs.filter((doc) => doc._type === "statDataPoint")) console.log(`  ${d.value.padEnd(18)} ${d.title}`);
  console.log("\nDry run: nothing written. Re-run with --write to create these as drafts.");
  process.exit(0);
}

// Anything already published under the same ID is skipped outright, so a
// re-run can never lay an old seed draft over a figure you have since
// published. (Existing drafts are protected by createIfNotExists.)
const { projectId, dataset } = sanityConfig();
const publishedIds = new Set(await sanityQuery("*[_id in $ids]._id", { ids: docs.map((d) => d._id.replace(/^drafts\./, "")) }));
const fresh = docs.filter((d) => !publishedIds.has(d._id.replace(/^drafts\./, "")));

await sanityMutate(fresh.map((doc) => ({ createIfNotExists: clean(doc) })));
console.log(`\nDone: ${fresh.length} draft(s) sent to ${projectId}/${dataset}. Nothing was published.`);
if (publishedIds.size > 0) console.log(`${publishedIds.size} already published and left untouched.`);
console.log('Review them in the Studio under Ireland > Statistics > "Stats needing review".');
