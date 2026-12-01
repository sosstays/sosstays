// Weekly job for the Short-Term Letting Law Tracker. Run by GitHub Actions
// (.github/workflows/tracker-weekly.yml), or by hand:
//
//   node --env-file=.env.local scripts/tracker/weekly.mjs --dry-run     check everything, write nothing
//   node --env-file=.env.local scripts/tracker/weekly.mjs --preview     also save .tracker-preview.json for local viewing
//   node --env-file=.env.local scripts/tracker/weekly.mjs --backfill    first load: every match is created as a DRAFT
//   node --env-file=.env.local scripts/tracker/weekly.mjs               the normal weekly run
//
// What a run does:
//   1. Fetches every application since the fetch-from date whose
//      description contains one of the wide search terms, from the
//      Department of Housing's National Planning Applications service.
//      Applicant name and address fields are never requested.
//   2. Classifies each one with scripts/tracker/rules.mjs.
//   3. Upserts into Sanity. New strict matches are published as
//      "auto-published (provisional)" only when TRACKER_AUTO_PUBLISH=on and
//      this is not a backfill; everything else arrives as a draft marked
//      "needs review". For records already there, only the register fields
//      are updated: review status, category (if locked), area and
//      description override are never touched, so exclusions persist.
//   4. Records which authorities are current in the dataset.
//   5. Checks a short list of official pages for changes to the law and
//      raises a DRAFT timeline entry for each. Never publishes one.
//   6. Updates the tracker's headline figures in the statistics hub.
//   7. Writes a run log with a plain-text digest.

import { appendFile, writeFile } from "node:fs/promises";
import { USER_AGENT, htmlToText, newFigureLines, robotsDecision, sha256, shortHash } from "../stats/lib.mjs";
import { draftSafeRef, sanityMutate, sanityQuery } from "../stats/sanity.mjs";
import { DATASET_NAME, DATASET_PAGE, DATASET_PUBLISHER, FEATURE_SERVICE, FETCH_FROM_DEFAULT, OUT_FIELDS, STALE_AFTER_DAYS, legalWatchList } from "./config.mjs";
import { FETCH_TERMS, REGISTER_FIELDS, START_DATE_DEFAULT, countyOf, isoDate, toRecord } from "./rules.mjs";

const MARKET = process.env.TRACKER_MARKET || "ie";
const has = (flag) => process.argv.includes(flag);
const PREVIEW = has("--preview");
// --out=<file> writes every new document as NDJSON instead of sending it,
// for loading with the Sanity CLI's own login (no token needed):
//   npx sanity dataset import <file> production --missing
const OUT_FILE = process.argv.find((arg) => arg.startsWith("--out="))?.slice(6);
const DRY_RUN = has("--dry-run") || PREVIEW || Boolean(OUT_FILE) || process.env.TRACKER_DRY_RUN === "1";
const BACKFILL = has("--backfill");
const AUTO_PUBLISH = (process.env.TRACKER_AUTO_PUBLISH || "off").toLowerCase() === "on" && !BACKFILL;
const SKIP_LEGAL = has("--skip-legal");
const fromArg = process.argv.find((arg) => arg.startsWith("--from="))?.slice(7);
const FETCH_FROM = fromArg || process.env.TRACKER_FETCH_FROM || FETCH_FROM_DEFAULT;

const now = new Date();
const stamp = now.toISOString();
const today = stamp.slice(0, 10);
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const errors = [];

async function getJson(url, params, attempt = 1) {
  const full = new URL(url);
  for (const [key, value] of Object.entries(params)) full.searchParams.set(key, value);
  try {
    const res = await fetch(full, { headers: { "User-Agent": USER_AGENT }, signal: AbortSignal.timeout(120_000) });
    const body = await res.json();
    if (body?.error) throw new Error(`${body.error.code}: ${body.error.message}`);
    return body;
  } catch (error) {
    if (attempt >= 4) throw error;
    await sleep(4000 * attempt);
    return getJson(url, params, attempt + 1);
  }
}

// ---- 1. fetch ----

const layer = `${FEATURE_SERVICE}/0`;
const where = `ReceivedDate >= DATE '${FETCH_FROM}' AND (${FETCH_TERMS.map((term) => `DevelopmentDescription LIKE '%${term}%'`).join(" OR ")})`;

const meta = await getJson(layer, { f: "json" });
const dataAsOf = meta.editingInfo?.dataLastEditDate ? new Date(meta.editingInfo.dataLastEditDate).toISOString() : null;
const pageSize = Math.min(meta.maxRecordCount || 1000, 2000);

const features = [];
for (let offset = 0; offset < 200_000; offset += pageSize) {
  const page = await getJson(`${layer}/query`, {
    where,
    outFields: OUT_FIELDS.join(","),
    returnGeometry: "false",
    orderByFields: "OBJECTID",
    resultOffset: String(offset),
    resultRecordCount: String(pageSize),
    f: "json",
  });
  features.push(...(page.features ?? []).map((feature) => feature.attributes));
  if ((page.features ?? []).length < pageSize) break;
  await sleep(1000);
}

// ---- 2. classify ----

const matched = new Map();
for (const attributes of features) {
  const record = toRecord(attributes, MARKET, now.getTime());
  if (record) matched.set(record._id, record);
}
const strictCount = [...matched.values()].filter((r) => r.confidence === "strict").length;
console.log(`Tracker ${stamp}: fetched ${features.length} candidate(s) since ${FETCH_FROM}; ${matched.size} matched (${strictCount} strict). ${DRY_RUN ? "DRY RUN. " : ""}${BACKFILL ? "BACKFILL: drafts only. " : ""}Auto-publish: ${AUTO_PUBLISH ? "ON" : "off"}.`);

// ---- 4. coverage ----

const coverageStats = await getJson(`${layer}/query`, {
  where: "1=1",
  groupByFieldsForStatistics: "PlanningAuthority",
  outStatistics: JSON.stringify([{ statisticType: "max", onStatisticField: "ReceivedDate", outStatisticFieldName: "latest" }]),
  f: "json",
});
const asOfMs = dataAsOf ? Date.parse(dataAsOf) : now.getTime();
const coverage = (coverageStats.features ?? [])
  .map(({ attributes }, i) => {
    const latestReceived = isoDate(attributes.latest, now.getTime());
    return {
      _key: `c${i}`,
      _type: "coverageRow",
      authority: String(attributes.PlanningAuthority ?? "").trim(),
      county: countyOf(attributes.PlanningAuthority),
      latestReceived: latestReceived ?? undefined,
      stale: !latestReceived || asOfMs - Date.parse(latestReceived) > STALE_AFTER_DAYS * 86_400_000,
    };
  })
  .filter((row) => row.authority)
  .sort((a, b) => a.authority.localeCompare(b.authority));
const staleAuthorities = coverage.filter((row) => row.stale);

// ---- 3. upsert ----

const canRead = Boolean(process.env.SANITY_WRITE_TOKEN);
let existing = [];
let hub = null;
let state = null;
try {
  hub = await sanityQuery(`*[_id == $id][0]{ countStartDate, countStartLabel }`, { id: `trackerHub-${MARKET}` });
  if (canRead) {
    existing = await sanityQuery(`*[_type == "trackerApplication" && market == $market]{ _id, reviewStatus, categoryLocked, category, area, ${REGISTER_FIELDS.join(", ")} }`, { market: MARKET }, { perspective: "raw" });
    state = await sanityQuery(`*[_id == $id][0]{ watchJson }`, { id: `trackerState-${MARKET}` }, { perspective: "raw" });
  }
} catch (error) {
  errors.push(`Could not read Sanity: ${error.message}`);
}
const startDate = hub?.countStartDate || START_DATE_DEFAULT;

const byId = new Map(); // published id -> { published, draft }
for (const doc of existing) {
  const id = doc._id.replace(/^drafts\./, "");
  const entry = byId.get(id) ?? {};
  entry[doc._id.startsWith("drafts.") ? "draft" : "published"] = doc;
  byId.set(id, entry);
}

const mutations = [];
const created = [];
const changedRecords = [];
const strip = (obj) => Object.fromEntries(Object.entries(obj).filter(([, value]) => value !== undefined && value !== null && value !== ""));

for (const record of matched.values()) {
  const entry = byId.get(record._id);
  const { _id, category, area, ...register } = record;
  if (!entry) {
    const publish = AUTO_PUBLISH && record.confidence === "strict";
    mutations.push({
      createIfNotExists: strip({
        _id: publish ? _id : `drafts.${_id}`,
        _type: "trackerApplication",
        market: MARKET,
        ...register,
        category,
        area,
        reviewStatus: publish ? "auto" : "needs-review",
        firstSeen: stamp,
        lastUpdated: stamp,
        lastChecked: stamp,
      }),
    });
    created.push({ ...record, published: publish });
    continue;
  }
  for (const doc of [entry.published, entry.draft]) {
    if (!doc) continue;
    const set = {};
    const unset = [];
    for (const field of REGISTER_FIELDS) {
      const next = register[field];
      if ((doc[field] ?? undefined) === (next ?? undefined)) continue;
      if (next === undefined || next === "") unset.push(field);
      else set[field] = next;
    }
    // The rules' category follows the register unless a person locked it.
    if (!doc.categoryLocked && category && doc.category !== category) set.category = category;
    if (Object.keys(set).length === 0 && unset.length === 0) continue;
    mutations.push({ patch: { id: doc._id, set: { ...set, lastUpdated: stamp, lastChecked: stamp }, ...(unset.length ? { unset } : {}) } });
    if (doc === (entry.published ?? entry.draft)) {
      changedRecords.push({ ...record, what: [...Object.keys(set), ...unset].filter((f) => f !== "matchRule").join(", ") });
    }
  }
}

// Counted = published and approved or auto-published, with this run's facts.
const counted = [];
for (const [id, entry] of byId) {
  const doc = entry.published;
  if (!doc || !["approved", "auto"].includes(doc.reviewStatus)) continue;
  counted.push({ ...doc, ...(matched.get(id) ?? {}) });
}
for (const record of created) if (record.published) counted.push(record);
const sinceStart = counted.filter((r) => r.receivedDate && r.receivedDate >= startDate);
const tally = (outcome) => sinceStart.filter((r) => r.outcome === outcome).length;

// ---- 5. legal pages ----

let watch = {};
try {
  watch = state?.watchJson ? JSON.parse(state.watchJson) : {};
} catch {
  watch = {};
}
const legalChanges = [];
const robotsCache = new Map();
const lastHit = new Map();

async function polite(url) {
  const host = new URL(url).host;
  const wait = (lastHit.get(host) ?? 0) + 5000 - Date.now();
  if (wait > 0) await sleep(wait);
  lastHit.set(host, Date.now());
  return fetch(url, { headers: { "User-Agent": USER_AGENT }, redirect: "follow", signal: AbortSignal.timeout(30_000) });
}

if (!SKIP_LEGAL) {
  for (const item of legalWatchList(now)) {
    try {
      const { origin, host, pathname, search } = new URL(item.url);
      if (!robotsCache.has(host)) {
        const res = await polite(`${origin}/robots.txt`);
        const body = res.ok ? await res.text() : "";
        robotsCache.set(host, res.status >= 500 ? null : /^\s*</.test(body) ? "" : body);
      }
      const robots = robotsCache.get(host);
      if (robots === null) throw new Error("robots.txt unavailable");
      if (!robotsDecision(robots, pathname + search).allowed) {
        console.log(`  [skipped] ${item.url} - robots.txt`);
        continue;
      }
      const res = await polite(item.url);
      if (res.status === 404) {
        console.log(`  [not found] ${item.url}`);
        continue;
      }
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const raw = await res.text();
      // The Oireachtas API reply is read as its list of stages and dates.
      const text = item.json ? JSON.stringify(JSON.parse(raw).results?.[0]?.bill?.stages ?? [], null, 1) : htmlToText(raw);
      const relevant = item.keep ? text.split("\n").filter((line) => item.keep.test(line)).join("\n") : text;
      const hash = sha256(relevant);
      const previous = watch[item.url];
      const diff = newFigureLines(relevant, previous?.fingerprints);
      watch[item.url] = { hash, fingerprints: diff.fingerprints.slice(0, 2000), checkedAt: stamp };
      if (!previous) console.log(`  [baseline] ${item.url}`);
      else if (previous.hash === hash || diff.lines.length === 0) console.log(`  [unchanged] ${item.url}`);
      else {
        console.log(`  [changed] ${item.url} - ${diff.lines.length} new line(s)`);
        legalChanges.push({ ...item, lines: diff.lines.slice(0, 25) });
      }
    } catch (error) {
      errors.push(`${item.label}: ${String(error.message ?? error).slice(0, 140)}`);
      console.log(`  [error] ${item.url} - ${error.message}`);
    }
  }
}

for (const change of legalChanges) {
  mutations.push({
    createIfNotExists: {
      _id: `drafts.trackerMilestone-${MARKET}-watch-${today}-${shortHash(change.url)}`,
      _type: "trackerMilestone",
      market: MARKET,
      title: `Change detected: ${change.label}`.slice(0, 140),
      date: today,
      kind: "other",
      summary: "An official page changed. Read the source, then rewrite this entry in plain words, or delete it if nothing of substance changed.",
      sourceName: change.sourceName,
      sourceUrl: change.publicUrl || change.url,
      sourceDate: today,
      confirmed: false,
      unconfirmedNote: "Raised automatically. Not yet read by a person.",
      reviewNotes: `New text seen on ${today}:\n${change.lines.join("\n")}`,
    },
  });
}

// ---- 6. statistics hub figures ----

// Our own counts, fed into the statistics hub so the two sections agree.
// Each is created once as a draft for review. Once you publish one, later
// runs keep its value in step with the tracker; it stays labelled "Sos
// Stays calculation" and its method note says it changes weekly.
const fmt = (n) => n.toLocaleString("en-IE");
const longDate = (iso) => new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-IE", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
const asOfDay = (dataAsOf ?? stamp).slice(0, 10);
const METHOD = `Sos Stays calculation. We search the development descriptions in the ${DATASET_PUBLISHER}'s ${DATASET_NAME} dataset (${DATASET_PAGE}, CC BY 4.0) for short-term letting wording, then count applications received on or after ${longDate(startDate)} that are unambiguous or that we have reviewed by hand. This is a keyword-matched count, not an official statistic. It misses applications worded differently, excludes authorities whose data is not current, and is updated weekly, so the figure changes. Full method: https://sosstays.com/short-term-letting-law-tracker/methodology`;
const hubFigures = [
  { key: "received", n: sinceStart.length, title: "Planning applications for short-term letting received since the 2026 retention regulations", verb: "received" },
  { key: "granted", n: tally("granted"), title: "Planning applications for short-term letting granted since the 2026 retention regulations", verb: "granted" },
  { key: "refused", n: tally("refused"), title: "Planning applications for short-term letting refused since the 2026 retention regulations", verb: "refused" },
];
if (canRead && sinceStart.length > 0) {
  const ids = hubFigures.flatMap((f) => [`statDataPoint-${MARKET}-tracker-${f.key}`, `drafts.statDataPoint-${MARKET}-tracker-${f.key}`]);
  let present = [];
  try {
    present = await sanityQuery(`*[_id in $ids]{ _id, value }`, { ids }, { perspective: "raw" });
  } catch (error) {
    errors.push(`Could not read statistics hub figures: ${error.message}`);
  }
  for (const figure of hubFigures) {
    const id = `statDataPoint-${MARKET}-tracker-${figure.key}`;
    const value = fmt(figure.n);
    const live = {
      value,
      numericValue: figure.n,
      statement: `Irish planning authorities ${figure.verb === "received" ? "received" : figure.verb} ${value} planning applications to change a property to short-term letting, or to retain that use, ${figure.verb === "received" ? "" : "out of those received "}between ${longDate(startDate)} and ${longDate(asOfDay)}, according to a Sos Stays calculation from the ${DATASET_PUBLISHER}'s ${DATASET_NAME} data.`.replace("  ", " "),
      periodLabel: `${longDate(startDate)} to ${longDate(asOfDay)}`,
      periodEnd: asOfDay,
      sourceDate: asOfDay,
      methodNote: METHOD,
    };
    const docs = present.filter((d) => d._id.replace(/^drafts\./, "") === id);
    if (docs.length === 0) {
      mutations.push({
        createIfNotExists: {
          _id: `drafts.${id}`,
          _type: "statDataPoint",
          market: MARKET,
          title: figure.title,
          slug: { _type: "slug", current: `short-term-letting-planning-applications-${figure.key}` },
          unit: "count",
          unitLabel: `applications ${figure.verb} (provisional)`,
          explanation: "A provisional, keyword-matched count from public planning data. It is not an official statistic.",
          periodStart: startDate,
          geographyType: "national",
          geographyName: "Ireland",
          category: draftSafeRef(`statCategory-${MARKET}-planning`, "statCategory"),
          source: draftSafeRef(`statSource-${MARKET}-dhlgh`, "statSource"),
          sourceTitle: DATASET_NAME,
          sourceDatePrecision: "day",
          sourceUrl: DATASET_PAGE,
          isOwnCalculation: true,
          chartType: "big-number",
          status: "needs-review",
          reviewNotes: "Created by the law tracker's weekly job. Once published, the job keeps the value in step with the tracker each week.",
          ...live,
        },
      });
    } else {
      for (const doc of docs) if (doc.value !== value) mutations.push({ patch: { id: doc._id, set: live } });
    }
  }
}

// ---- 7. log, state, digest ----

const digest = [
  `Short-Term Letting Law Tracker, ${longDate(today)}${BACKFILL ? " (backfill)" : ""}`,
  `Dataset last edited: ${dataAsOf ? longDate(dataAsOf.slice(0, 10)) : "unknown"}. Fetched ${features.length} candidates since ${longDate(FETCH_FROM)}; ${matched.size} matched the rules (${strictCount} strict, ${matched.size - strictCount} for review).`,
  "",
  `New this run: ${created.length} (${created.filter((r) => r.published).length} auto-published, ${created.filter((r) => !r.published).length} drafts to review).`,
  ...created.slice(0, 25).map((r) => `- ${r.planningAuthority} ${r.planningRef} [${r.confidence}] ${String(r.description ?? "").slice(0, 110)}`),
  ...(created.length > 25 ? [`- and ${created.length - 25} more`] : []),
  "",
  `Changed on the register: ${changedRecords.length}.`,
  ...changedRecords.slice(0, 25).map((r) => `- ${r.planningAuthority} ${r.planningRef}: ${r.what}`),
  "",
  `Counted since ${longDate(startDate)}: ${sinceStart.length} received, ${tally("granted")} granted, ${tally("refused")} refused, ${tally("pending")} pending, ${sinceStart.filter((r) => r.appealRef).length} appealed.`,
  staleAuthorities.length > 0 ? `Not current in the dataset: ${staleAuthorities.map((row) => `${row.authority} (latest ${row.latestReceived ?? "none"})`).join("; ")}.` : "All authorities are current in the dataset.",
  "",
  legalChanges.length > 0 ? `Official pages changed (${legalChanges.length}): draft timeline entries raised.` : "No changes on the watched official pages.",
  ...legalChanges.map((c) => `- ${c.label}\n  ${c.publicUrl || c.url}`),
  ...(errors.length > 0 ? ["", "Errors:", ...errors.map((e) => `- ${e}`)] : []),
  "",
  "Review in the Studio: Law tracker > Tracker: needs review.",
].join("\n");

mutations.push({
  createOrReplace: {
    _id: `trackerState-${MARKET}`,
    _type: "trackerState",
    market: MARKET,
    updatedAt: stamp,
    ...(dataAsOf ? { dataAsOf } : {}),
    coverage,
    watchJson: JSON.stringify(watch),
  },
});
mutations.push({
  create: {
    _id: `trackerRunLog-${MARKET}-${stamp.replace(/[^0-9]/g, "").slice(0, 14)}`,
    _type: "trackerRunLog",
    market: MARKET,
    ranAt: stamp,
    mode: BACKFILL ? "backfill" : AUTO_PUBLISH ? "weekly (auto-publish on)" : "weekly (drafts only)",
    fetched: features.length,
    matched: matched.size,
    newMatches: created.length,
    changed: changedRecords.length,
    legalChanges: legalChanges.length,
    errors: errors.length,
    ...(dataAsOf ? { dataAsOf } : {}),
    digest,
  },
});

console.log("\n" + digest);
if (process.env.GITHUB_STEP_SUMMARY) await appendFile(process.env.GITHUB_STEP_SUMMARY, "```\n" + digest + "\n```\n");

if (PREVIEW) {
  // A local snapshot for `TRACKER_PREVIEW=1 npm run dev`: strict matches
  // shown as if approved. Never committed (.gitignore) and never deployed.
  const snapshot = {
    generatedAt: stamp,
    dataAsOf,
    startDate,
    coverage,
    applications: [...matched.values()].map((r) => ({ ...r, reviewStatus: r.confidence === "strict" ? "auto" : "needs-review", firstSeen: stamp, lastUpdated: stamp })),
  };
  await writeFile(new URL("../../.tracker-preview.json", import.meta.url), JSON.stringify(snapshot));
  console.log("\nPreview snapshot written to .tracker-preview.json");
}

if (OUT_FILE) {
  const documents = JSON.parse(JSON.stringify(mutations))
    .map((m) => m.createIfNotExists ?? m.createOrReplace ?? m.create)
    .filter(Boolean);
  await writeFile(OUT_FILE, documents.map((doc) => JSON.stringify(doc)).join("\n") + "\n");
  console.log(`\nWrote ${documents.length} document(s) to ${OUT_FILE}. Nothing sent to Sanity.`);
} else if (DRY_RUN) {
  console.log(`\nDry run: ${mutations.length} mutation(s) prepared. Nothing saved.`);
} else {
  // Sanity accepts large transactions, but smaller ones fail more usefully.
  const clean = JSON.parse(JSON.stringify(mutations));
  for (let i = 0; i < clean.length; i += 100) await sanityMutate(clean.slice(i, i + 100));
  console.log(`\nSaved ${clean.length} mutation(s).`);
  if (process.env.STATS_DIGEST_WEBHOOK_URL && (created.length > 0 || changedRecords.length > 0 || legalChanges.length > 0 || errors.length > 0)) {
    try {
      await fetch(process.env.STATS_DIGEST_WEBHOOK_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ subject: `Sos Stays law tracker: ${created.length} new, ${changedRecords.length} changed`, text: digest }),
        signal: AbortSignal.timeout(10_000),
      });
    } catch (error) {
      console.error("Digest webhook failed:", error.message);
    }
  }
}
if (errors.length > 0 && !DRY_RUN) process.exitCode = 1;
