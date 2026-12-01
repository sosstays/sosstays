// Run with: npx tsx --env-file=.env.local --test tests/tracker.test.ts
//
// Tests for the Short-Term Letting Law Tracker: the matching rules (each
// case below is a real description shape seen in the planning data), the
// handling of applicant names, outcome normalisation, the counts, the
// feeds and the structured data.
import { test } from "node:test";
import assert from "node:assert/strict";
import seed from "../scripts/tracker/seed-data.json";
import { OUT_FIELDS, legalWatchList } from "../scripts/tracker/config.mjs";
import { areaFromAddress, classify, countyOf, isoDate, normaliseOutcome, scrubDescription, toRecord } from "../scripts/tracker/rules.mjs";
import type { TrackerApplication, TrackerData } from "../src/lib/tracker/types";
import { byCounty, countiesWithPages, grantRate, sinceStart, summarise, weeklySeries } from "../src/lib/tracker/compute";
import { buildTrackerGraphic } from "../src/lib/tracker/graphics";
import { buildTrackerCsv, buildTrackerJson } from "../src/lib/tracker/feeds";
import { renderStatSvg } from "../src/lib/stats/svg";
import { buildTrackerDatasetSchema } from "../src/sanity/jsonld";

// ---- matching rules ----

const STRICT = [
  "for change of use of dwelling house from residential to short term letting accommodation together with all associated site development works",
  "CHANGE OF USE OF EXISTING DWELLING HOUSE FROM PERMANENT RESIDENTIAL USE TO SHORT-TERM LETTING",
  "change of use of existing dwelling house to short term rental accommodation",
  "CHANGE OF USE OF EXISTING DWELLING TO AIRBNB",
  "planning permission to retain change of use of domestic dwelling house for use as an AirBnB home",
  "Permission for the change of use of the existing dwelling from residential use to short-term tourist accommodation/holiday letting, including use as an Airbnb",
  "To change the use of the existing first floor residential accommodation to short-term holiday letting",
  "retention permission for the change of use of an existing outbuilding to a residential Air B & B designed for short term stays",
];

const REVIEW = [
  // negation
  "retention of extension to house (the accommodation is not proposed for short-term letting purposes)",
  // the other direction
  "to retain indefinitely the material change of use of the existing holiday home from short-term letting/holiday accommodation to permanent residential use",
  // new build
  "(1) ERECTION OF 10 NO. CABINS FOR USE AS SHORT TERM LETTING ACCOMMODATION, (2) ERECTION OF A COMMUNAL FACILITY BUILDING",
  // no change of use or retention stated
  "a two-bed unit for short term letting and revised waste water treatment plant",
  // looser wording with a change of use
  "change the use from residential to a farmhouse holiday let, complete with all associated works",
  "change-of-use of derelict out-building to holiday cottage and all ancillary site services",
  "for the change of use of an existing agricultural building to one self-catering tourist accommodation",
  "change of use of an existing single-storey bungalow to guest accommodation (comprising 4 no. en-suite guest bedrooms)",
  // student accommodation that mentions short-term lets
  "change of use of student accommodation to allow short-term letting outside term time",
];

const IGNORED = [
  "bicycle parking (16 no. long & 4 short stay spaces, covered and secure bicycle parking), ESB substations",
  "The proposed building will accommodate waste handling, segregation and short-term storage operations",
  "All apartments will be for long term letting",
  "construction of a dwelling house, garage and wastewater treatment system",
  "",
];

test("unambiguous change-of-use and retention wording is strict", () => {
  for (const description of STRICT) {
    const match = classify(description, "Permission");
    assert.equal(match?.confidence, "strict", description);
    assert.ok(["change-of-use", "retention"].includes(match!.category), description);
  }
});

test("warning signs and looser wording go to review, never straight to the counts", () => {
  for (const description of REVIEW) assert.equal(classify(description, "Permission")?.confidence, "needs-review", description);
  assert.equal(classify(REVIEW[1])?.category, "reverse");
  assert.equal(classify(REVIEW[2])?.category, "new-build");
});

test("unrelated wording is not picked up at all", () => {
  for (const description of IGNORED) assert.equal(classify(description, "Permission"), null, description);
});

test("an application of type Retention is categorised as retention", () => {
  assert.equal(classify("AN EXISTING SHORT-TERM LET USE, FOR AN EXISTING COTTAGE", "RETENTION")?.category, "retention");
  assert.equal(classify("AN EXISTING SHORT-TERM LET USE, FOR AN EXISTING COTTAGE", "RETENTION")?.confidence, "strict");
});

// ---- personal details ----

test("applicant fields are never requested from the service", () => {
  assert.equal(OUT_FIELDS.some((field) => /applicant/i.test(field)), false);
});

test("an applicant named at the start of a description is cut off", () => {
  const { text, scrubbed } = scrubDescription("Mary Murphy intends to apply for permission for change of use of dwelling to short term letting");
  assert.equal(scrubbed, true);
  assert.equal(/murphy/i.test(text), false);
  assert.ok(text.startsWith("Permission for change of use"));
});

test("a description that still seems to name someone is held for review", () => {
  const record = toRecord({ PlanningAuthority: "Clare County Council", ApplicationNumber: "26/1", ApplicationType: "Retention", DevelopmentDescription: "I, John Smith, seek retention of airbnb use of house" }, "ie");
  assert.equal(record?.confidence, "needs-review");
  assert.match(record!.matchRule, /possible name/);
  const clean = toRecord({ PlanningAuthority: "Clare County Council", ApplicationNumber: "26/2", ApplicationType: "Permission", DevelopmentDescription: STRICT[0] }, "ie");
  assert.equal(clean?.confidence, "strict");
});

test("area is a town or locality, never a street or house", () => {
  assert.equal(areaFromAddress("15 Lakeview Villas, Aghadoe, Killarney, Co. Kerry V93 X3V5"), "Killarney");
  assert.equal(areaFromAddress("Main St, Portlaoise, Co.Laois"), "Portlaoise");
  assert.equal(areaFromAddress("Doolin, Co Clare"), "Doolin");
  assert.equal(areaFromAddress("12 Church Road"), "");
  assert.equal(areaFromAddress(""), "");
});

// ---- normalisation ----

test("council decision wording folds into outcomes without guessing", () => {
  assert.equal(normaliseOutcome({ decision: "CONDITIONAL", status: "APPLICATION FINALISED" }), "granted");
  assert.equal(normaliseOutcome({ decision: "GRANT PERMISSION" }), "granted");
  assert.equal(normaliseOutcome({ decision: "REFUSE RETENTION PERMISSI" }), "refused");
  assert.equal(normaliseOutcome({ decision: "N/A", status: "INCOMPLETED APPLICATION" }), "invalid");
  assert.equal(normaliseOutcome({ decision: "N/A", status: "WITHDRAWN" }), "withdrawn");
  assert.equal(normaliseOutcome({ decision: "N/A", status: "FURTHER INFORMATION" }), "pending");
  assert.equal(normaliseOutcome({ decision: "", status: "NEW APPLICATION" }), "pending");
  assert.equal(normaliseOutcome({ decision: "SPLIT DECISION" }), "other");
  assert.equal(normaliseOutcome({ decision: "SOMETHING UNSEEN BEFORE" }), "other");
});

test("counties and dates", () => {
  assert.equal(countyOf("Dun Laoghaire Rathdown County Council"), "Dublin");
  assert.equal(countyOf("Waterford City and County Council"), "Waterford");
  assert.equal(countyOf("Cork City Council"), "Cork");
  assert.equal(countyOf("Clare County Council"), "Clare");
  const now = Date.UTC(2026, 11, 1);
  assert.equal(isoDate(Date.UTC(2026, 10, 25), now), "2026-11-25");
  assert.equal(isoDate(Date.UTC(2075, 11, 3), now), null, "the dataset's 2075 decision date is dropped");
  assert.equal(isoDate(null as unknown as number, now), null);
});

// ---- counts, graphics, feeds ----

const app = (n: number, over: Partial<TrackerApplication> = {}): TrackerApplication => ({
  _id: `a${n}`,
  planningRef: `26/${n}`,
  planningAuthority: "Clare County Council",
  county: "Clare",
  receivedDate: "2026-10-15",
  outcome: "pending",
  category: "change-of-use",
  reviewStatus: "auto",
  description: "change of use of dwelling to short-term letting",
  fileUrl: "http://www.eplanning.ie/ClareCC/AppFileRefDetails/26" + n + "/0",
  ...over,
});

const data: TrackerData = {
  hub: { title: "Short-Term Letting Law Tracker" },
  dataAsOf: "2026-12-01T10:00:00.000Z",
  coverage: [
    { authority: "Clare County Council", county: "Clare", latestReceived: "2026-11-25", stale: false },
    { authority: "Cork City Council", county: "Cork", latestReceived: "2025-11-04", stale: true },
  ],
  milestones: [],
  applications: [
    app(1, { outcome: "granted", reviewStatus: "approved" }),
    app(2, { outcome: "granted" }),
    app(3, { outcome: "refused", appealRef: "ABP-1" }),
    app(4),
    app(5, { outcome: "withdrawn" }),
    app(6, { county: "Donegal", planningAuthority: "Donegal County Council" }),
    app(7, { receivedDate: "2026-06-10" }), // before the start date: trend only
  ],
  startDate: "2026-09-29",
  startLabel: "the day S.I. No. 500 of 2026 was made",
  startSourceUrl: "https://www.irishstatutebook.ie/eli/2026/si/500/made/en/html",
  minDecidedForRates: 30,
  minForCountyPage: 5,
};

test("totals add up from the rows and only count from the start date", () => {
  const apps = sinceStart(data);
  const s = summarise(apps);
  assert.equal(s.received, 6);
  assert.deepEqual([s.granted, s.refused, s.pending, s.withdrawn, s.appealed, s.decided, s.provisional], [2, 1, 2, 1, 1, 3, 5]);
  assert.equal(s.granted + s.refused + s.pending + s.withdrawn + s.invalid + s.other, s.received);
});

test("no rate below the minimum sample, and no thin county pages", () => {
  const s = summarise(sinceStart(data));
  assert.equal(grantRate(s, 30), null);
  assert.equal(grantRate(s, 3)?.display, "66.7%");
  assert.deepEqual(byCounty(sinceStart(data)).map((r) => [r.name, r.received]), [["Clare", 5], ["Donegal", 1]]);
  assert.deepEqual(countiesWithPages(data).map((r) => r.slug), ["clare"]);
});

test("weekly trend uses complete weeks and leaves out the part-loaded one", () => {
  const series = weeklySeries(data.applications, "2026-12-01", 26);
  assert.equal(series.length, 26);
  assert.equal(series.at(-1)!.weekStart, "2026-11-23");
  assert.equal(series.find((p) => p.weekStart === "2026-10-12")!.received, 6);
  assert.equal(series.reduce((sum, p) => sum + p.received, 0), 7);
});

test("graphics carry provisional, the data licence and the Sos Stays credit", () => {
  const svg = renderStatSvg(buildTrackerGraphic("received", data)!);
  assert.ok(svg.includes("PROVISIONAL"));
  assert.ok(svg.includes("Data: Department of Housing, Local Government and Heritage, CC BY 4.0"));
  assert.ok(svg.includes("Source: Sos Stays, sosstays.com"));
  assert.ok(svg.includes("as of 1 December 2026"));
  // Below the minimum sample the outcomes chart shows counts, not a percentage.
  const outcomes = buildTrackerGraphic("outcomes", data)!;
  assert.equal(outcomes.chartType, "comparison");
  assert.equal(outcomes.value, "2 of 3");
  assert.equal(buildTrackerGraphic("outcomes", { ...data, minDecidedForRates: 3 })!.chartType, "donut");
  assert.equal(buildTrackerGraphic("received", { ...data, applications: [] }), null);
});

test("feeds list the counted applications with their official file and no applicant columns", () => {
  const csv = buildTrackerCsv(data);
  const lines = csv.trim().split("\r\n");
  assert.equal(lines.length, 7);
  assert.equal(/applicant|forename|surname/i.test(lines[0]), false);
  assert.ok(lines[0].includes("official_file") && lines[0].includes("provisional"));
  const json = buildTrackerJson(data);
  assert.equal(json.applications.length, 6);
  assert.equal(json.totals.received, 6);
  assert.equal(json.as_of, "2026-12-01");
  assert.deepEqual(json.authorities_not_current, [{ authority: "Cork City Council", latest_received: "2025-11-04" }]);
});

test("Dataset JSON-LD names the licence, the source dataset and the coverage", () => {
  const ld = buildTrackerDatasetSchema({ name: "x", description: "y".repeat(60), url: "https://sosstays.com/short-term-letting-law-tracker/planning-applications", startDate: "2026-09-29", asOf: "2026-12-01", count: 6 }) as Record<string, any>;
  assert.equal(ld["@type"], "Dataset");
  assert.equal(ld.license, "https://creativecommons.org/licenses/by/4.0/");
  assert.equal(ld.temporalCoverage, "2026-09-29/2026-12-01");
  assert.equal(ld.creator.name, "Sos Stays");
  assert.equal(ld.isBasedOn.publisher.name, "Department of Housing, Local Government and Heritage");
  assert.deepEqual(ld.distribution.map((d: any) => d.encodingFormat), ["text/csv", "application/json"]);
  const county = buildTrackerDatasetSchema({ name: "x", description: "y", url: "https://sosstays.com/x/clare", startDate: "2026-09-29", asOf: "2026-12-01", count: 5, county: "Clare" }) as Record<string, any>;
  assert.equal(county.spatialCoverage.name, "County Clare");
});

// ---- seed and watch list ----

test("every seeded milestone and status line has an https source", () => {
  for (const m of seed.milestones) assert.match(m.sourceUrl, /^https:\/\//, m.key);
  for (const item of seed.hub.statusItems) assert.match(item.sourceUrl, /^https:\/\//, item.label);
  assert.ok(seed.milestones.some((m) => m.confirmed === false), "the unconfirmed signing date is flagged");
  assert.match(seed.hub.intro, /not legal advice/);
});

test("the legal watch list avoids sites that forbid or block automated access", () => {
  for (const item of legalWatchList(new Date("2027-01-15T00:00:00Z"))) {
    const host = new URL(item.url).hostname;
    assert.equal(/failteireland\.ie|rtb\.ie|airroi\.com|(^|\.)gov\.ie$|pleanala\.ie/.test(host) && host !== "enterprise.gov.ie", false, host);
  }
  // Index pages follow the calendar year.
  assert.ok(legalWatchList(new Date("2027-01-15T00:00:00Z")).some((item) => item.url.includes("/eli/2027/acts.html")));
});
