// Daily data scan for the statistics hub. Run by GitHub Actions
// (.github/workflows/stats-scan.yml), or by hand:
//
//   node --env-file=.env.local scripts/stats/scan.mjs --dry-run
//
// What it does, once a day:
//   1. Reads the approved sources from Sanity: published "Statistics
//      Source" documents with "Include in the daily scan" switched on.
//   2. For each watched URL: checks robots.txt, waits between requests to
//      the same site, and makes one conditional GET (ETag / Last-Modified).
//   3. Compares the page with what it looked like last time (hash, then the
//      lines that carry figures).
//   4. For each change, creates a "Statistics Review Task" with the link
//      and the new figure-bearing lines, copied as they appear.
//   5. Writes a "Statistics Scan Log" with a plain-text digest.
//
// What it never does: publish anything, edit a published statistic, or
// write a number that is not quoted from the page it came from.
//
// The optional AI step (STATS_SCAN_AI=on, off by default) asks Claude to
// propose figures from the changed lines. Each proposal must carry a quote
// that is literally present in the page; proposals that fail that check
// are thrown away. Survivors are saved as DRAFT statistics with status
// "Needs review". See the README for what it costs.

import { appendFile } from "node:fs/promises";
import {
  BLOCKED_HOSTS,
  NO_TEXT_HOSTS,
  USER_AGENT,
  hostMatches,
  htmlToText,
  newFigureLines,
  quoteIsVerbatim,
  robotsDecision,
  sha256,
  shortHash,
} from "./lib.mjs";
import { draftSafeRef, sanityMutate, sanityQuery } from "./sanity.mjs";

const MARKET = process.env.STATS_SCAN_MARKET || "ie";
const DRY_RUN =
  process.argv.includes("--dry-run") || process.argv.some((arg) => arg.startsWith("--test-url=")) || process.env.STATS_SCAN_DRY_RUN === "1";
const AI_ON = (process.env.STATS_SCAN_AI || "off").toLowerCase() === "on";
const AI_MODEL = process.env.STATS_SCAN_AI_MODEL || "claude-sonnet-5-5";
const AI_MAX_CALLS = Number(process.env.STATS_SCAN_AI_MAX_CALLS || 5);
const AI_MAX_INPUT_CHARS = 24_000; // about 6,000 tokens of changed lines per call
const MIN_DELAY_MS = 5_000; // between two requests to the same host
const TIMEOUT_MS = 25_000;
const MAX_BYTES = 6 * 1024 * 1024;
const MAX_URLS = 60;
const MAX_LINES_PER_TASK = 40;

const now = new Date();
const stamp = now.toISOString();
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const lastRequestAt = new Map();
const robotsCache = new Map();

async function politeFetch(url, headers = {}) {
  const host = new URL(url).host;
  const wait = (lastRequestAt.get(host) ?? 0) + (robotsCache.get(host)?.delayMs ?? MIN_DELAY_MS) - Date.now();
  if (wait > 0) await sleep(wait);
  lastRequestAt.set(host, Date.now());
  return fetch(url, {
    headers: { "User-Agent": USER_AGENT, Accept: "text/html,application/json,application/xml;q=0.9,*/*;q=0.5", ...headers },
    redirect: "follow",
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
}

// robots.txt, once per host per run. No file (4xx) means no restrictions;
// a server error or timeout means we can't know, so the host is skipped.
async function robotsFor(url) {
  const { origin, host } = new URL(url);
  if (robotsCache.has(host)) return robotsCache.get(host);
  let entry;
  try {
    const res = await politeFetch(`${origin}/robots.txt`);
    const body = res.ok ? await res.text() : "";
    if (res.status >= 500) entry = { ok: false, reason: `robots.txt returned ${res.status}` };
    // Some sites answer 200 with an HTML error page: that is "no robots file".
    else entry = { ok: true, text: res.ok && !/^\s*</.test(body) ? body : "" };
  } catch (error) {
    entry = { ok: false, reason: `robots.txt could not be fetched (${error.name})` };
  }
  robotsCache.set(host, entry);
  return entry;
}

async function checkUrl(source, watch, previous) {
  const url = new URL(watch.url);
  const base = { url: watch.url, label: watch.label, sourceId: source._id, sourceName: source.name };

  if (hostMatches(url.hostname, BLOCKED_HOSTS)) {
    return { ...base, result: "skipped", detail: "This site's terms of use forbid automated access." };
  }
  const robots = await robotsFor(watch.url);
  if (!robots.ok) return { ...base, result: "skipped", detail: robots.reason };
  const decision = robotsDecision(robots.text, url.pathname + url.search);
  if (!decision.allowed) return { ...base, result: "skipped", detail: `robots.txt (${decision.rule})` };
  if (decision.crawlDelay) robotsCache.get(url.host).delayMs = Math.max(MIN_DELAY_MS, decision.crawlDelay * 1000);

  let res;
  try {
    res = await politeFetch(watch.url, {
      ...(previous?.etag ? { "If-None-Match": previous.etag } : {}),
      ...(previous?.lastModified ? { "If-Modified-Since": previous.lastModified } : {}),
    });
  } catch (error) {
    return { ...base, result: "error", detail: `Request failed (${error.name})` };
  }

  if (res.status === 304) return { ...base, result: "unchanged", detail: "304 Not Modified", state: { ...previous, checkedAt: stamp } };
  if (res.status === 404 || res.status === 410) {
    const state = { ...previous, checkedAt: stamp, gone: true };
    return previous && !previous.gone
      ? { ...base, result: "changed", changeType: "gone", detail: `Now returns ${res.status}`, lines: [], state }
      : { ...base, result: "unchanged", detail: `Returns ${res.status}`, state };
  }
  if (res.status === 401 || res.status === 403 || res.status === 429) {
    return { ...base, result: "skipped", detail: `The site refused the request (${res.status}). Not retried.` };
  }
  if (!res.ok) return { ...base, result: "error", detail: `HTTP ${res.status}` };

  const length = Number(res.headers.get("content-length") || 0);
  if (length > MAX_BYTES) return { ...base, result: "skipped", detail: "File is larger than 6 MB" };
  const buffer = Buffer.from(await res.arrayBuffer());
  if (buffer.length > MAX_BYTES) return { ...base, result: "skipped", detail: "File is larger than 6 MB" };

  const type = (res.headers.get("content-type") || "").toLowerCase();
  const isText = /text|json|xml|csv/.test(type);
  const text = isText ? (type.includes("html") || type.includes("xml") ? htmlToText(buffer.toString("utf8")) : buffer.toString("utf8")) : "";
  // Hash the readable text where there is some, so a rotating script tag
  // or tracking token in the markup does not count as a change.
  const hash = sha256(isText ? text : buffer);
  const diff = isText ? newFigureLines(text, previous?.fingerprints) : { lines: [], fingerprints: [] };
  const state = {
    hash,
    etag: res.headers.get("etag") || null,
    lastModified: res.headers.get("last-modified") || null,
    fingerprints: diff.fingerprints.slice(0, 3000),
    checkedAt: stamp,
    changedAt: previous?.hash === hash ? previous?.changedAt ?? null : stamp,
  };

  if (!previous?.hash) return { ...base, result: "baseline", detail: "First check: recorded for comparison", state };
  if (previous.hash === hash) return { ...base, result: "unchanged", detail: "Same content", state };
  if (isText && diff.lines.length === 0) return { ...base, result: "unchanged", detail: "Wording changed, no new figures", state };
  return {
    ...base,
    result: "changed",
    changeType: "changed",
    detail: isText ? `${diff.lines.length} new line(s) with figures` : "File changed (not text: open it to see what is new)",
    lines: diff.lines,
    text,
    state,
  };
}

// ---- optional AI step ----

const PROPOSAL_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["figures"],
  properties: {
    figures: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["title", "value", "period", "geography", "quote"],
        properties: {
          title: { type: "string", description: "Plain statement of what is measured, without the number." },
          value: { type: "string", description: "The figure exactly as written in the text, e.g. '44.9%' or '€16,648'." },
          period: { type: "string", description: "The period the figure refers to as the text states it, or '' if not stated." },
          geography: { type: "string", description: "The place as the text states it, or '' if not stated." },
          quote: { type: "string", description: "Verbatim words from the text, under 15 words, containing the value." },
        },
      },
    },
  },
};

const AI_SYSTEM = `You help a human editor who maintains a public page of statistics about short-term rental accommodation in Ireland (Airbnb-style lets, self-catering, holiday homes, tourism demand, and the rules and taxes that apply to them).

You will be given lines of text that newly appeared on a source's web page. Pick out the figures an editor of that page would want to consider. For each one, copy the value exactly as written and give a short verbatim quote that contains it. The editor checks every proposal against the original page before anything is published, and a program discards any proposal whose quote is not literally present in the text, so a paraphrased or tidied quote is wasted work.

Only propose figures that are stated in the text. Do not calculate, convert, round, combine or infer anything: if the text says "almost two thirds", there is no percentage to propose. Skip figures that have nothing to do with short-term rentals, tourism accommodation or their regulation, and skip page furniture such as dates in navigation, phone numbers and reference codes. If nothing qualifies, return an empty list: that is a normal and useful answer.`;

async function proposeFigures(change) {
  // The SDK is installed only when the AI step is on (see the workflow).
  const { default: Anthropic } = await import("@anthropic-ai/sdk");
  const client = new Anthropic();
  const lines = change.lines.join("\n").slice(0, AI_MAX_INPUT_CHARS);
  const response = await client.beta.messages.create({
    model: AI_MODEL,
    max_tokens: 4000,
    // If the model declines a request, the API re-runs it on its default
    // fallback model rather than returning nothing.
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    output_config: { effort: "low", format: { type: "json_schema", schema: PROPOSAL_SCHEMA } },
    system: AI_SYSTEM,
    messages: [
      {
        role: "user",
        content: `Source: ${change.sourceName}\nPage: ${change.url}\n\nNew lines on the page:\n<lines>\n${lines}\n</lines>`,
      },
    ],
  });
  const usage = { input: response.usage?.input_tokens ?? 0, output: response.usage?.output_tokens ?? 0 };
  if (response.stop_reason !== "end_turn") return { figures: [], usage, note: `stopped: ${response.stop_reason}` };
  const text = response.content.find((block) => block.type === "text")?.text ?? "";
  let figures = [];
  try {
    figures = JSON.parse(text).figures ?? [];
  } catch {
    return { figures: [], usage, note: "unparseable reply" };
  }
  // The gate that matters: keep only what can be quoted from the page.
  const kept = figures.filter((f) => quoteIsVerbatim({ quote: f.quote, value: f.value, sourceText: change.text }));
  return { figures: kept.slice(0, 8), usage, note: `${figures.length} proposed, ${kept.length} verifiable` };
}

const slugify = (text) =>
  text
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);

// ---- run ----

// --test-url=<url> checks one page without touching Sanity's source list
// (always a dry run): a way to see how the scan treats a site before you
// approve it in the Studio.
const testUrl = process.argv.find((arg) => arg.startsWith("--test-url="))?.slice("--test-url=".length);
const sources = testUrl
  ? [{ _id: "test", name: "Test", watchUrls: [{ label: "Test URL", url: testUrl }] }]
  : await sanityQuery(
      `*[_type == "statSource" && market == $market && scanEnabled == true]{ _id, name, "watchUrls": watchUrls[]{ label, url } }`,
      { market: MARKET }
    );
const stateDocId = `statScanState-${MARKET}`;
const stateDoc = testUrl ? null : await sanityQuery(`*[_id == $id][0]{ json }`, { id: stateDocId });
let state = {};
try {
  state = stateDoc?.json ? JSON.parse(stateDoc.json) : {};
} catch {
  state = {};
}

const watches = sources.flatMap((source) => (source.watchUrls ?? []).filter((w) => w?.url).map((watch) => ({ source, watch }))).slice(0, MAX_URLS);
console.log(`Scan ${stamp}: ${sources.length} approved source(s), ${watches.length} URL(s). AI step: ${AI_ON ? "ON" : "off"}. ${DRY_RUN ? "DRY RUN." : ""}`);

const results = [];
for (const { source, watch } of watches) {
  let result;
  try {
    result = await checkUrl(source, watch, state[watch.url]);
  } catch (error) {
    result = { url: watch.url, label: watch.label, sourceId: source._id, sourceName: source.name, result: "error", detail: String(error.message ?? error).slice(0, 160) };
  }
  if (result.state) state[watch.url] = result.state;
  results.push(result);
  console.log(`  [${result.result}] ${watch.url} - ${result.detail}`);
}

const changes = results.filter((r) => r.result === "changed");
const mutations = [];
const taskIds = [];
let aiCalls = 0;
const aiUsage = { input: 0, output: 0 };
const aiNotes = [];

for (const change of changes) {
  const host = new URL(change.url).hostname;
  const noText = hostMatches(host, NO_TEXT_HOSTS);
  const taskId = `statReviewTask-${MARKET}-${stamp.slice(0, 10)}-${shortHash(change.url)}`;
  const proposed = [];

  if (AI_ON && !noText && change.lines.length > 0 && aiCalls < AI_MAX_CALLS) {
    aiCalls += 1;
    try {
      const { figures, usage, note } = await proposeFigures(change);
      aiUsage.input += usage.input;
      aiUsage.output += usage.output;
      aiNotes.push(`${change.sourceName}: ${note}`);
      for (const figure of figures) {
        const id = `statDataPoint-${MARKET}-scan-${stamp.slice(0, 10)}-${shortHash(change.url + figure.quote)}`;
        proposed.push(id);
        mutations.push({
          createIfNotExists: {
            _id: `drafts.${id}`,
            _type: "statDataPoint",
            market: MARKET,
            title: figure.title.slice(0, 120),
            slug: { _type: "slug", current: slugify(figure.title) },
            value: figure.value,
            periodLabel: figure.period || undefined,
            geographyName: figure.geography || undefined,
            source: draftSafeRef(change.sourceId.replace(/^drafts\./, ""), "statSource"),
            sourceUrl: change.url,
            sourceQuote: figure.quote,
            chartType: "big-number",
            status: "needs-review",
            reviewNotes: `Proposed by the scan's AI step on ${stamp.slice(0, 10)} from ${change.url}. The quote was found word for word on the page, but nothing else has been checked: open the source, confirm the figure, period and place, then complete the remaining fields.`,
          },
        });
      }
    } catch (error) {
      aiNotes.push(`${change.sourceName}: AI step failed (${String(error.message ?? error).slice(0, 120)})`);
    }
  }

  taskIds.push(taskId);
  mutations.push({
    createIfNotExists: {
      _id: taskId,
      _type: "statReviewTask",
      market: MARKET,
      title: `${change.sourceName}: ${change.label || change.url}`.slice(0, 140),
      status: "open",
      source: { _type: "reference", _ref: change.sourceId, _weak: true },
      url: change.url,
      changeType: change.changeType,
      detectedAt: stamp,
      changedText: noText
        ? "This site's terms do not allow copies of its pages to be stored, so the changed text is not shown. Open the link to see what is new."
        : change.lines.slice(0, MAX_LINES_PER_TASK).join("\n") || change.detail,
      ...(proposed.length > 0 ? { proposedStats: proposed.map((id, i) => ({ _key: `p${i}`, _type: "reference", _ref: id, _weak: true })) } : {}),
    },
  });
}

const count = (kind) => results.filter((r) => r.result === kind).length;
const digestLines = [
  `Sos Stays statistics scan, ${now.toLocaleDateString("en-IE", { day: "numeric", month: "long", year: "numeric" })}`,
  `${watches.length} page(s) checked across ${sources.length} approved source(s): ${changes.length} changed, ${count("unchanged")} unchanged, ${count("baseline")} recorded for the first time, ${count("skipped")} skipped, ${count("error")} error(s).`,
  "",
  changes.length > 0 ? "Needs review:" : "Nothing new to review today.",
  ...changes.map((c) => `- ${c.sourceName}: ${c.detail}\n  ${c.url}`),
  ...(count("skipped") + count("error") > 0
    ? ["", "Skipped or failed:", ...results.filter((r) => r.result === "skipped" || r.result === "error").map((r) => `- ${r.url}: ${r.detail}`)]
    : []),
  ...(AI_ON
    ? ["", `AI step (${AI_MODEL}): ${aiCalls} call(s), ${aiUsage.input} input and ${aiUsage.output} output tokens.`, ...aiNotes.map((n) => `- ${n}`)]
    : []),
  "",
  "Nothing was published. Review in the Studio: Statistics > Stats needing review.",
];
const digest = digestLines.join("\n");

mutations.push({
  createOrReplace: { _id: stateDocId, _type: "statScanState", market: MARKET, updatedAt: stamp, json: JSON.stringify(state) },
});
mutations.push({
  create: {
    _id: `statScanLog-${MARKET}-${stamp.replace(/[^0-9]/g, "").slice(0, 14)}`,
    _type: "statScanLog",
    market: MARKET,
    ranAt: stamp,
    checked: watches.length,
    changed: changes.length,
    skipped: count("skipped"),
    errors: count("error"),
    aiEnabled: AI_ON,
    digest,
    entries: results.map((r, i) => ({ _key: `e${i}`, _type: "scanEntry", url: r.url, sourceName: r.sourceName, result: r.result, detail: r.detail })),
    tasks: taskIds.map((id, i) => ({ _key: `t${i}`, _type: "reference", _ref: id, _weak: true })),
  },
});

console.log("\n" + digest);
if (process.env.GITHUB_STEP_SUMMARY) await appendFile(process.env.GITHUB_STEP_SUMMARY, "```\n" + digest + "\n```\n");

if (DRY_RUN) {
  console.log(`\nDry run: ${mutations.length} document(s) would be written. Nothing saved.`);
} else {
  await sanityMutate(JSON.parse(JSON.stringify(mutations)));
  console.log(`\nSaved: ${changes.length} review task(s), the scan log and the scan state.`);
  // Optional: send the digest to a webhook you control (for example a
  // Zapier or Make hook that emails it on). Only sent when there is
  // something to review.
  if (process.env.STATS_DIGEST_WEBHOOK_URL && changes.length > 0) {
    try {
      await fetch(process.env.STATS_DIGEST_WEBHOOK_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ subject: `Sos Stays statistics: ${changes.length} change(s) to review`, text: digest }),
        signal: AbortSignal.timeout(10_000),
      });
    } catch (error) {
      console.error("Digest webhook failed:", error.message);
    }
  }
}
