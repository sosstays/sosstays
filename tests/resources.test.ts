// Run with: npx tsx --test tests/resources.test.ts
//
// The Host Resource Hub's ordering rules and its seed file. The rule that
// matters most: choosing a stage may reorder sections and items, but it
// must never drop one.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  RESERVED_SECTION_SLUGS,
  formatDate,
  hubCards,
  orderItems,
  orderSections,
  resolveNextStep,
  sectionLastChecked,
  sectionRanks,
} from "../src/lib/resources/order";
import type { ResourceHub, ResourceItem, ResourceSection, StageConfig } from "../src/lib/resources/types";

const item = (id: string, over: Partial<ResourceItem> = {}): ResourceItem => ({
  id,
  title: id,
  href: "/blog/" + id,
  external: false,
  whyRead: "Why.",
  stage: "both",
  format: "guide",
  featured: false,
  ...over,
});

const section = (slug: string, items: ResourceItem[] = [item(slug + "-1")]): ResourceSection => ({
  id: slug,
  slug,
  title: slug,
  intro: "",
  rulesContent: false,
  items,
});

const stage = (sectionOrder: string[]): StageConfig => ({
  buttonLabel: "x",
  sectionOrder,
  leadHeading: "x",
  featuredItems: [],
  searchPrompts: [],
  guideTitle: "x",
  guideIntro: "x",
});

const hub = (sections: ResourceSection[], researching: string[], hosting: string[]): ResourceHub => ({
  title: "Hub",
  intro: "",
  stageQuestion: "?",
  showAllLabel: "all",
  sections,
  keyDates: [],
  formHeading: "",
  faqs: [],
  researching: stage(researching),
  hosting: stage(hosting),
});

test("no stage keeps the default section order", () => {
  const h = hub([section("a"), section("b"), section("c")], ["c"], ["b"]);
  assert.deepEqual(orderSections(h, null).map((s) => s.slug), ["a", "b", "c"]);
});

test("a stage reorders sections and never drops one it leaves out", () => {
  const h = hub([section("a"), section("b"), section("c")], ["c", "a"], ["b"]);
  assert.deepEqual(orderSections(h, "researching").map((s) => s.slug), ["c", "a", "b"]);
  assert.deepEqual(orderSections(h, "hosting").map((s) => s.slug), ["b", "a", "c"]);
});

test("unknown or repeated slugs in a stage order are ignored", () => {
  const h = hub([section("a"), section("b")], ["zzz", "b", "b"], []);
  assert.deepEqual(orderSections(h, "researching").map((s) => s.slug), ["b", "a"]);
  assert.deepEqual(sectionRanks(h, "researching"), { b: 0, a: 1 });
});

test("items for the chosen stage come first, and none are removed", () => {
  const items = [item("h1", { stage: "hosting" }), item("r1", { stage: "researching" }), item("b1"), item("h2", { stage: "hosting" })];
  assert.deepEqual(orderItems(items, "researching").map((i) => i.id), ["r1", "b1", "h1", "h2"]);
  assert.deepEqual(orderItems(items, "hosting").map((i) => i.id), ["h1", "b1", "h2", "r1"]);
  assert.deepEqual(orderItems(items, null), items);
});

test("hub cards are the featured items, or the first four when none are featured", () => {
  const five = ["1", "2", "3", "4", "5"].map((id) => item(id));
  assert.deepEqual(hubCards(section("s", five)).map((i) => i.id), ["1", "2", "3", "4"]);
  five[4].featured = true;
  assert.deepEqual(hubCards(section("s", five)).map((i) => i.id), ["5"]);
});

test("a section's last-checked date is the most recent among its items", () => {
  const s = section("s", [item("a", { lastChecked: "2026-11-01" }), item("b"), item("c", { lastChecked: "2026-12-01" })]);
  assert.equal(sectionLastChecked(s), "2026-12-01");
  assert.equal(sectionLastChecked(section("t")), null);
});

test("next step: the section's own, else the next section, else the lead form", () => {
  const a = section("a");
  const b = section("b");
  assert.deepEqual(resolveNextStep(a, [a, b]), { label: "Next: b", href: "/resources/b" });
  assert.deepEqual(resolveNextStep(b, [a, b]).href, "/resources#fit");
  a.nextStep = { label: "Go", href: "/x" };
  assert.deepEqual(resolveNextStep(a, [a, b]), { label: "Go", href: "/x" });
});

test("dates are written the Irish way and bad input gives an empty string", () => {
  assert.equal(formatDate("2028-10-23"), "23 October 2028");
  assert.equal(formatDate(null), "");
  assert.equal(formatDate("not a date"), "");
});

// ---- the seed file ----

const seed = JSON.parse(readFileSync(new URL("../data/resource-hub.seed.json", import.meta.url), "utf8"));
const slugs: string[] = seed.sections.map((s: { slug: string }) => s.slug);

test("seed: no section uses a guide page's slug", () => {
  for (const slug of slugs) assert.equal(RESERVED_SECTION_SLUGS.includes(slug), false, slug);
});

test("seed: every item a section or stage lists exists, and each item sits in exactly one section", () => {
  const placed = new Map<string, number>();
  for (const s of seed.sections) {
    for (const key of s.items) {
      assert.ok(seed.items[key], "missing item " + key);
      placed.set(key, (placed.get(key) ?? 0) + 1);
    }
  }
  for (const key of Object.keys(seed.items)) assert.equal(placed.get(key), 1, key + " should be in one section");
  for (const name of ["researching", "hosting"]) {
    for (const key of seed.hub[name].featuredItems) assert.ok(seed.items[key], "missing featured item " + key);
  }
});

test("seed: both stage orders are the same six sections, reordered", () => {
  assert.equal(slugs.length, 6);
  for (const name of ["researching", "hosting"]) {
    assert.deepEqual([...seed.hub[name].sectionOrder].sort(), [...slugs].sort());
  }
  assert.deepEqual(seed.hub.sections, slugs);
});

test("seed: every item has what its link type needs and a short why-read line", () => {
  for (const [key, raw] of Object.entries(seed.items)) {
    const i = raw as Record<string, string>;
    assert.ok(i.whyRead && i.whyRead.length <= 160, key + " whyRead");
    assert.ok(["researching", "hosting", "both"].includes(i.stage), key + " stage");
    assert.ok(["guide", "checklist", "tool", "template", "official"].includes(i.format), key + " format");
    if (i.linkType === "post") assert.ok(i.postSlug, key);
    else if (i.linkType === "page") assert.ok(i.path?.startsWith("/") && i.title, key);
    else {
      assert.equal(i.linkType, "external", key);
      assert.ok(i.url?.startsWith("https://") && i.source && i.title && i.lastChecked, key);
    }
  }
});

test("seed: SEO titles and descriptions fit, and each page's are unique", () => {
  const titles = [seed.hub.seoTitle, seed.hub.researching.guideSeoTitle, seed.hub.hosting.guideSeoTitle, ...seed.sections.map((s: { seoTitle: string }) => s.seoTitle)];
  const descriptions = [seed.hub.seoDescription, seed.hub.researching.guideSeoDescription, seed.hub.hosting.guideSeoDescription, ...seed.sections.map((s: { seoDescription: string }) => s.seoDescription)];
  for (const t of titles) assert.ok(t.length <= 60, t);
  for (const d of descriptions) assert.ok(d.length <= 160, d);
  assert.equal(new Set(titles).size, titles.length);
  assert.equal(new Set(descriptions).size, descriptions.length);
});

test("seed: no income promises, and every compliance date names its source", () => {
  const text = JSON.stringify(seed).toLowerCase();
  for (const phrase of ["guarantee", "you will earn", "you'll earn", "passive income"]) assert.equal(text.includes(phrase), false, phrase);
  for (const d of seed.hub.keyDates) assert.ok(d.date && d.label && d.sourceName && d.sourceUrl.startsWith("https://"));
});
