// Run with: npx tsx --env-file=.env.local --test tests/stats.test.ts
//
// Tests for the statistics hub: the seed set obeys the house rules, the
// feeds and citations carry every figure's source, the Dataset JSON-LD has
// the properties schema.org and Google's dataset guidelines ask for, the
// infographic prints its source, and the scan's robots.txt and "quote must
// be on the page" checks behave.
import { test } from "node:test";
import assert from "node:assert/strict";
import seed from "../scripts/stats/seed-data.json";
import type { Stat } from "../src/lib/stats/types";
import { buildStatsCsv, buildStatsJson } from "../src/lib/stats/feeds";
import { apaCitation, embedSnippet, formatSourceDate, plainCitation } from "../src/lib/stats/format";
import { effectiveChartType, renderStatSvg } from "../src/lib/stats/svg";
import { buildStatDatasetSchema, buildStatsHubDatasetSchema, temporalCoverageOf } from "../src/sanity/jsonld";
import { BLOCKED_HOSTS, figureLines, hostMatches, htmlToText, newFigureLines, quoteIsVerbatim, robotsDecision, validateSeed } from "../scripts/stats/lib.mjs";

const stats: Stat[] = seed.stats.map((s) => {
  const source = seed.sources.find((x) => x.key === s.source)!;
  const category = seed.categories.find((x) => x.slug === s.category)!;
  return {
    ...s,
    _id: s.slug,
    _updatedAt: "2026-12-01T00:00:00Z",
    publishedAt: "2026-12-01T00:00:00Z",
    status: "published",
    category: { title: category.title, slug: category.slug },
    source: { name: source.name, publisher: source.publisher, url: source.url, licence: source.licence },
  } as unknown as Stat;
});
const donut = stats.find((s) => s.slug === "summer-share-of-short-let-guest-nights-2025")!;
const bars = stats.find((s) => s.slug === "airbnb-short-term-lets-ireland-september-2025")!;
const undated = stats.find((s) => s.sourceDatePrecision === "accessed")!;

test("seed set passes every house rule", () => {
  assert.deepEqual(validateSeed(seed), []);
  assert.ok(seed.stats.length >= 20 && seed.stats.length <= 30, "seed holds 20 to 30 figures");
});

test("seed never switches a source on for scanning", () => {
  // scanRecommended is advice for the reviewer; the importer always writes scanEnabled: false.
  for (const source of seed.sources) assert.equal("scanEnabled" in source, false);
});

test("validateSeed catches a rounded statement and an over-long quote", () => {
  const broken = structuredClone(seed);
  broken.stats[0].statement = "About 8.4 million guest nights.";
  broken.stats[1].sourceQuote = "one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen";
  const problems = validateSeed(broken);
  assert.equal(problems.length, 2);
});

test("CSV has one row per figure, with source, date and link", () => {
  const csv = buildStatsCsv(stats);
  const lines = csv.trim().split("\r\n");
  assert.equal(lines.length, stats.length + 1);
  assert.ok(lines[0].includes("source_url") && lines[0].includes("source_date"));
  assert.ok(csv.includes('"8,419,318"'), "values with commas are quoted");
  assert.ok(csv.includes("https://iscf.ie/irelands-str-eurostat-data-reveals/"));
});

test("CSV neutralises spreadsheet formulas", () => {
  const csv = buildStatsCsv([{ ...donut, title: "=HYPERLINK(1)" }]);
  assert.ok(csv.includes("'=HYPERLINK(1)"));
});

test("JSON feed carries every figure with its series and images", () => {
  const json = buildStatsJson(stats, "2026-12-01T00:00:00Z");
  assert.equal(json.count, stats.length);
  const row = json.statistics.find((s) => s.slug === bars.slug)!;
  assert.equal(row.series.length, 8);
  assert.equal(row.source_url, bars.sourceUrl);
  assert.ok(String(row.image_png).endsWith("/image.png"));
});

test("citations credit the original source first and link both pages", () => {
  const apa = apaCitation(donut);
  assert.ok(apa.startsWith("The Irish Self Catering Federation (ISCF). (2026, November)."));
  assert.ok(apa.includes(donut.sourceUrl) && apa.includes("/statistics/" + donut.slug));
  assert.ok(plainCitation(donut).includes("44.9%"));
  // An undated page is "n.d." with a retrieval date, never an invented date.
  assert.ok(apaCitation(undated).includes("(n.d.)") && apaCitation(undated).includes("Retrieved 1 December 2026"));
  assert.equal(formatSourceDate("2026-01-01", "year"), "2026");
});

test("embed code is an iframe plus one plain, visible attribution link", () => {
  const html = embedSnippet(donut);
  assert.ok(html.includes('<iframe src="https://sosstays.com/embed/stat/' + donut.slug + '"'));
  assert.ok(html.includes('<a href="https://sosstays.com/statistics/' + donut.slug + '">Source: Sos Stays Irish short-let statistics</a>'));
  assert.equal(/display\s*:\s*none|hidden|rel="/.test(html), false);
});

test("infographic prints its source, date and credit, with a text alternative", () => {
  const svg = renderStatSvg(donut);
  assert.ok(svg.includes("Data: Irish Self-Catering Federation, November 2026"));
  assert.ok(svg.includes("Source: Sos Stays, sosstays.com/statistics"));
  assert.ok(svg.includes("<title") && svg.includes("<desc") && svg.includes('role="img"'));
  assert.ok(svg.includes("44.9%"));
  const barSvg = renderStatSvg(bars);
  for (const point of bars.chartSeries!) assert.ok(barSvg.includes(point.display));
});

test("a chart type without its data falls back to the plain number", () => {
  assert.equal(effectiveChartType({ ...donut, numericValue: null }), "big-number");
  assert.equal(effectiveChartType({ ...bars, chartSeries: [] }), "big-number");
  assert.equal(effectiveChartType({ ...donut, unit: "eur" }), "big-number");
});

test("infographic escapes markup in editor-entered text", () => {
  const svg = renderStatSvg({ ...donut, title: 'A <script>alert(1)</script> & "b"' });
  assert.equal(svg.includes("<script>"), false);
});

test("stat Dataset JSON-LD has creator, publisher, coverage and distribution", () => {
  const ld = buildStatDatasetSchema(donut) as Record<string, any>;
  assert.equal(ld["@type"], "Dataset");
  assert.ok(ld.name && ld.description.length >= 50);
  assert.equal(ld.creator.name, "The Irish Self Catering Federation (ISCF)", "the figure's author is its source");
  assert.equal(ld.publisher.name, "Sos Stays");
  assert.equal(ld.temporalCoverage, "2025-06-01/2025-08-31");
  assert.deepEqual(ld.spatialCoverage, { "@type": "Country", name: "Ireland" });
  assert.ok(ld.distribution.every((d: any) => d["@type"] === "DataDownload" && d.contentUrl && d.encodingFormat));
  assert.equal(ld.isBasedOn.url, donut.sourceUrl);
  assert.equal(ld.variableMeasured.value, 44.9);
  // No publication date is asserted for an undated page.
  assert.equal("datePublished" in (buildStatDatasetSchema(undated) as any).isBasedOn, false);
});

test("hub Dataset JSON-LD spans all figures and lists the downloads", () => {
  const ld = buildStatsHubDatasetSchema({ name: "Irish short-term rental statistics", description: seed.hub.intro, stats }) as Record<string, any>;
  assert.equal(ld.hasPart.length, stats.length);
  assert.match(ld.temporalCoverage, /^\d{4}-\d{2}-\d{2}\/\d{4}-\d{2}-\d{2}$/);
  assert.deepEqual(ld.distribution.map((d: any) => d.encodingFormat), ["text/csv", "application/json"]);
  assert.equal(temporalCoverageOf("2026-12-02", null), "2026-12-02");
  assert.equal(temporalCoverageOf(null, "2028-10-23"), "../2028-10-23");
});

test("robots.txt: longest rule wins, our own group beats the wildcard", () => {
  const robots = "User-agent: *\nDisallow: /documents/\nAllow: /documents/public/\nCrawl-delay: 10\n\nUser-agent: GPTBot\nDisallow: /";
  assert.equal(robotsDecision(robots, "/documents/a.pdf").allowed, false);
  assert.equal(robotsDecision(robots, "/documents/public/a.pdf").allowed, true);
  assert.equal(robotsDecision(robots, "/news").allowed, true);
  assert.equal(robotsDecision(robots, "/news").crawlDelay, 10);
  assert.equal(robotsDecision("User-agent: SosStaysStatsBot\nDisallow: /\n\nUser-agent: *\nAllow: /", "/x").allowed, false);
  assert.equal(robotsDecision("User-agent: *\nDisallow: /*?*p_p_id=search", "/eurostat/en/search?p_p_id=search").allowed, false);
  assert.equal(robotsDecision("", "/anything").allowed, true);
});

test("sites whose terms forbid bots are refused, subdomains included", () => {
  assert.ok(hostMatches("assets.failteireland.ie", BLOCKED_HOSTS));
  assert.ok(hostMatches("www.airroi.com", BLOCKED_HOSTS));
  assert.ok(hostMatches("rtb.ie", BLOCKED_HOSTS));
  assert.equal(hostMatches("www.cso.ie", BLOCKED_HOSTS), false);
  assert.equal(hostMatches("notrtb.ie", BLOCKED_HOSTS), false);
});

test("change detection reports only figure-bearing lines that are new", () => {
  const before = htmlToText("<p>The register opens on 1 December 2026.</p><p>Contact us for details.</p><script>var x = 123456;</script>");
  const after = htmlToText("<p>The register opens on 2 December 2026.</p><p>Contact us for details.</p><p>The annual fee is &euro;25.00 per unit.</p>");
  assert.deepEqual(figureLines(before), ["The register opens on 1 December 2026."]);
  const first = newFigureLines(before, []);
  const second = newFigureLines(after, first.fingerprints);
  assert.deepEqual(second.lines, ["The register opens on 2 December 2026.", "The annual fee is €25.00 per unit."]);
  assert.deepEqual(newFigureLines(after, second.fingerprints).lines, []);
});

test("an AI proposal survives only if its quote is on the page", () => {
  const sourceText = "In 2025, the three summer months (June–August) generated 44.9% of total annual STR demand.";
  assert.ok(quoteIsVerbatim({ quote: "summer months (June-August) generated 44.9% of total annual STR demand", value: "44.9%", sourceText }));
  assert.equal(quoteIsVerbatim({ quote: "summer generated about 45% of demand", value: "45%", sourceText }), false, "paraphrase");
  assert.equal(quoteIsVerbatim({ quote: "generated 44.9% of total annual STR demand", value: "45%", sourceText }), false, "rounded value");
  assert.equal(quoteIsVerbatim({ quote: sourceText + " " + sourceText, value: "44.9%", sourceText: sourceText + " " + sourceText }), false, "too long");
});
