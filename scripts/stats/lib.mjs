// Pure helpers shared by the statistics scripts (scan.mjs, seed-import.mjs)
// and covered by tests/stats.test.ts. No network, no dependencies.

import { createHash } from "node:crypto";

export const USER_AGENT = "SosStaysStatsBot/1.0 (+https://sosstays.com/statistics/methodology)";
export const ROBOTS_TOKEN = "sosstaysstatsbot";

// Sites whose published terms of use forbid automated access (checked
// 2026-12-01, see the README). The scan refuses these hosts whatever the
// Studio says, so ticking "Include in the daily scan" by mistake can't
// breach them. Remove a host here only with the site's written permission.
export const BLOCKED_HOSTS = ["failteireland.ie", "rtb.ie", "airroi.com"];

// Sites that allow a plain change check but reserve their content against
// AI use (robots.txt content signals), or whose terms forbid storing
// copies. The optional AI step never sees their text, and no page text
// from them is stored in a review task: only the fact that it changed.
export const NO_TEXT_HOSTS = ["housingagency.ie", "tourismireland.com"];

export const hostMatches = (hostname, list) => list.some((h) => hostname === h || hostname.endsWith("." + h));

export const sha256 = (text) => createHash("sha256").update(text).digest("hex");
export const shortHash = (text) => sha256(text).slice(0, 12);

// ---- robots.txt ----

// Parses robots.txt into groups of { agents, rules, crawlDelay }.
export function parseRobots(text) {
  const groups = [];
  let current = null;
  let lastWasAgent = false;
  for (const raw of String(text).split(/\r?\n/)) {
    const line = raw.replace(/#.*$/, "").trim();
    const match = line.match(/^([A-Za-z-]+)\s*:\s*(.*)$/);
    if (!match) continue;
    const field = match[1].toLowerCase();
    const value = match[2].trim();
    if (field === "user-agent") {
      if (!current || !lastWasAgent) {
        current = { agents: [], rules: [], crawlDelay: null };
        groups.push(current);
      }
      current.agents.push(value.toLowerCase());
      lastWasAgent = true;
      continue;
    }
    lastWasAgent = false;
    if (!current) continue;
    if (field === "allow" || field === "disallow") current.rules.push({ allow: field === "allow", path: value });
    if (field === "crawl-delay" && Number.isFinite(Number(value))) current.crawlDelay = Number(value);
  }
  return groups;
}

function ruleRegex(path) {
  const anchored = path.endsWith("$");
  const body = (anchored ? path.slice(0, -1) : path)
    .split("*")
    .map((part) => part.replace(/[.+?^${}()|[\]\\]/g, "\\$&"))
    .join(".*");
  return new RegExp("^" + body + (anchored ? "$" : ""));
}

// Standard robots matching: the group naming our bot wins over "*", the
// longest matching rule wins, and Allow beats Disallow on a tie.
export function robotsDecision(robotsText, pathWithQuery, token = ROBOTS_TOKEN) {
  const groups = parseRobots(robotsText);
  const own = groups.filter((g) => g.agents.some((a) => a !== "*" && token.includes(a)));
  const chosen = own.length > 0 ? own : groups.filter((g) => g.agents.includes("*"));
  let best = null;
  let crawlDelay = null;
  for (const group of chosen) {
    if (group.crawlDelay !== null) crawlDelay = Math.max(crawlDelay ?? 0, group.crawlDelay);
    for (const rule of group.rules) {
      if (rule.path === "") continue; // "Disallow:" with no path allows everything
      if (!ruleRegex(rule.path).test(pathWithQuery)) continue;
      if (!best || rule.path.length > best.path.length || (rule.path.length === best.path.length && rule.allow)) best = rule;
    }
  }
  return { allowed: best ? best.allow : true, crawlDelay, rule: best ? (best.allow ? "Allow: " : "Disallow: ") + best.path : null };
}

// ---- text extraction and change detection ----

const ENTITIES = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", euro: "€", pound: "£", ndash: "–", mdash: "—", rsquo: "’", lsquo: "‘", ldquo: "“", rdquo: "”", hellip: "…" };

export function htmlToText(html) {
  return String(html)
    .replace(/<(script|style|noscript|svg|template)\b[\s\S]*?<\/\1>/gi, " ")
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/<\/(p|div|li|tr|h[1-6]|section|article|td|th|dd|dt|blockquote)>|<br\s*\/?>/gi, "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&([a-z]+);/gi, (m, name) => ENTITIES[name.toLowerCase()] ?? m)
    .split("\n")
    .map((line) => line.replace(/[ \t ]+/g, " ").trim())
    .filter(Boolean)
    .join("\n");
}

// The lines worth a reviewer's eye: ones that carry a number.
export function figureLines(text, { maxLength = 300 } = {}) {
  const seen = new Set();
  const lines = [];
  for (const raw of String(text).split("\n")) {
    const line = raw.trim();
    if (line.length < 12 || !/\d/.test(line) || !/[A-Za-z]{3}/.test(line)) continue;
    const clipped = line.length > maxLength ? line.slice(0, maxLength - 1) + "…" : line;
    if (seen.has(clipped)) continue;
    seen.add(clipped);
    lines.push(clipped);
  }
  return lines;
}

// Figure lines in `next` that were not in the previous run, by fingerprint.
export function newFigureLines(nextText, previousFingerprints = []) {
  const before = new Set(previousFingerprints);
  const lines = figureLines(nextText);
  return { lines: lines.filter((line) => !before.has(shortHash(line))), fingerprints: lines.map(shortHash) };
}

// ---- quoting rules (shared by the seed check and the AI step) ----

export const wordCount = (text) => String(text).trim().split(/\s+/).filter(Boolean).length;

const squash = (text) =>
  String(text)
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[‐-―]/g, "-")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();

// A proposed figure is only kept if its quote is literally in the page
// text (ignoring whitespace and curly-quote differences), is under 15
// words, and contains the proposed value. Anything else is discarded:
// the scan never writes a number it cannot quote from the source.
export function quoteIsVerbatim({ quote, value, sourceText }) {
  if (!quote || !value) return false;
  if (wordCount(quote) >= 15) return false;
  if (!squash(quote).includes(squash(value))) return false;
  return squash(sourceText).includes(squash(quote));
}

export const RESERVED_SLUGS = ["methodology", "embed", "image", "category", "statistics"];

// Checks the seed file against the same rules the Studio enforces.
export function validateSeed(seed) {
  const problems = [];
  const categorySlugs = new Set(seed.categories.map((c) => c.slug));
  const sourceKeys = new Set(seed.sources.map((s) => s.key));
  const slugs = new Set();
  for (const stat of seed.stats) {
    const at = "stat " + stat.slug + ": ";
    if (slugs.has(stat.slug)) problems.push(at + "duplicate slug");
    slugs.add(stat.slug);
    if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(stat.slug)) problems.push(at + "slug is not kebab-case");
    if (RESERVED_SLUGS.includes(stat.slug) || categorySlugs.has(stat.slug)) problems.push(at + "slug clashes with a reserved path or a category");
    for (const field of ["title", "value", "unit", "statement", "explanation", "periodLabel", "geographyType", "geographyName", "sourceTitle", "sourceDate", "sourceUrl", "chartType"]) {
      if (!stat[field]) problems.push(at + "missing " + field);
    }
    if (!categorySlugs.has(stat.category)) problems.push(at + "unknown category " + stat.category);
    if (!sourceKeys.has(stat.source)) problems.push(at + "unknown source " + stat.source);
    if (stat.statement && !stat.statement.includes(stat.value)) problems.push(at + "statement does not contain the value exactly");
    if (stat.sourceQuote && wordCount(stat.sourceQuote) >= 15) problems.push(at + "source quote is 15 words or more");
    if (stat.sourceUrl && !/^https:\/\//.test(stat.sourceUrl)) problems.push(at + "sourceUrl is not https");
    const series = stat.chartSeries ?? [];
    if (stat.chartType === "comparison" && series.length !== 2) problems.push(at + "comparison needs exactly two series values");
    if ((stat.chartType === "bar" || stat.chartType === "trend") && series.length < 2) problems.push(at + "chart needs at least two series values");
    if (stat.chartType === "donut" && (typeof stat.numericValue !== "number" || stat.unit !== "percent")) problems.push(at + "donut needs a percentage numericValue");
  }
  for (const slug of seed.hub.featured ?? []) if (!slugs.has(slug)) problems.push("hub: featured stat " + slug + " does not exist");
  return problems;
}
