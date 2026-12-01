// Imports the tracker's hub text and legal timeline
// (scripts/tracker/seed-data.json) into Sanity as DRAFTS for review.
// Nothing is published and nothing existing is overwritten.
//
//   node --env-file=.env.local scripts/tracker/seed-import.mjs           dry run
//   node --env-file=.env.local scripts/tracker/seed-import.mjs --write   creates the drafts (needs SANITY_WRITE_TOKEN)
//
// The planning applications themselves are loaded by the backfill:
//   node --env-file=.env.local scripts/tracker/backfill.mjs

import { readFile, writeFile } from "node:fs/promises";
import { sanityConfig, sanityMutate, sanityQuery } from "../stats/sanity.mjs";

const seed = JSON.parse(await readFile(new URL("./seed-data.json", import.meta.url), "utf8"));
const write = process.argv.includes("--write");
const market = seed.market;

const blocks = (paragraphs) =>
  (paragraphs ?? []).map((text, i) => ({
    _type: "block",
    _key: `b${i}`,
    style: "normal",
    markDefs: [],
    children: [{ _type: "span", _key: `s${i}`, text, marks: [] }],
  }));

const { hub } = seed;
const docs = [
  {
    _id: `drafts.trackerHub-${market}`,
    _type: "trackerHub",
    title: hub.title,
    intro: hub.intro,
    seoTitle: hub.seoTitle,
    seoDescription: hub.seoDescription,
    statusItems: hub.statusItems.map((item, i) => ({ _type: "statusItem", _key: `i${i}`, ...item })),
    relatedLinks: hub.relatedLinks.map((link, i) => ({ _type: "relatedLink", _key: `l${i}`, ...link })),
    faqs: hub.faqs.map((faq, i) => ({ _type: "faq", _key: `q${i}`, ...faq })),
    countStartDate: hub.countStartDate,
    countStartLabel: hub.countStartLabel,
    countStartSourceUrl: hub.countStartSourceUrl,
    minDecidedForRates: hub.minDecidedForRates,
    minForCountyPage: hub.minForCountyPage,
    methodology: blocks(hub.methodology),
    knownGaps: blocks(hub.knownGaps),
    correctionPolicy: blocks(hub.correctionPolicy),
    correctionsEmail: hub.correctionsEmail,
  },
  ...seed.milestones.map(({ key, ...m }) => ({
    _id: `drafts.trackerMilestone-${market}-${key}`,
    _type: "trackerMilestone",
    market,
    sourceDate: "2026-12-01",
    ...m,
  })),
];

for (const m of seed.milestones) {
  if (!m.title || !m.date || !m.summary || !/^https:\/\//.test(m.sourceUrl ?? "")) {
    console.error(`Milestone ${m.key} is missing a title, date, summary or https source link. Nothing imported.`);
    process.exit(1);
  }
}

console.log(`Tracker seed for "${market}": 1 hub document, ${seed.milestones.length} milestones.`);
for (const m of seed.milestones) console.log(`  ${m.date}  ${m.confirmed ? "         " : "(unconf.)"} ${m.title}`);

// --out=<file> writes the drafts as NDJSON instead of sending them, for
// loading with the Sanity CLI's own login (no token needed):
//   npx sanity dataset import <file> production --missing
// "--missing" skips anything that already exists, published or draft.
const outFile = process.argv.find((arg) => arg.startsWith("--out="))?.slice(6);
if (outFile) {
  await writeFile(outFile, docs.map((doc) => JSON.stringify(doc)).join("\n") + "\n");
  console.log(`\nWrote ${docs.length} draft(s) to ${outFile}. Nothing sent to Sanity.`);
  process.exit(0);
}

if (!write) {
  console.log("\nDry run: nothing written. Re-run with --write to create these as drafts.");
  process.exit(0);
}

const { projectId, dataset } = sanityConfig();
const published = new Set(await sanityQuery("*[_id in $ids]._id", { ids: docs.map((d) => d._id.replace(/^drafts\./, "")) }));
const fresh = docs.filter((d) => !published.has(d._id.replace(/^drafts\./, "")));
await sanityMutate(JSON.parse(JSON.stringify(fresh)).map((doc) => ({ createIfNotExists: doc })));
console.log(`\nDone: ${fresh.length} draft(s) sent to ${projectId}/${dataset}. Nothing was published.`);
if (published.size > 0) console.log(`${published.size} already published and left untouched.`);
console.log('Review them in the Studio under Ireland > Law tracker.');
