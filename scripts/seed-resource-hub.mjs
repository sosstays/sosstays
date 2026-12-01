// Seeds the Host Resource Hub in Sanity from data/resource-hub.seed.json.
//
//   node --env-file=.env.local scripts/seed-resource-hub.mjs            (dry run: lists what it would create)
//   SANITY_WRITE_TOKEN=… node --env-file=.env.local scripts/seed-resource-hub.mjs --write
//
// What it does, and does not do:
//   - Creates DRAFTS only ("drafts.<id>"). It never publishes anything.
//   - Uses createIfNotExists, so running it again never overwrites a draft
//     an editor has already changed. Pass --replace to overwrite the drafts.
//   - Skips any document that is already published.
//   - Skips an item whose blog post cannot be found (published or draft)
//     and says so.
//
// The token needs Editor rights on the dataset. It is read from the
// environment and never written anywhere.

import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

const args = new Set(process.argv.slice(2));
const WRITE = args.has("--write");
const REPLACE = args.has("--replace");

const projectId = process.env.NEXT_PUBLIC_SANITY_PROJECT_ID;
const dataset = process.env.NEXT_PUBLIC_SANITY_DATASET;
const token = process.env.SANITY_WRITE_TOKEN;
const API = "v2024-01-01";

if (!projectId || !dataset) {
  console.error("Missing NEXT_PUBLIC_SANITY_PROJECT_ID / NEXT_PUBLIC_SANITY_DATASET. Run with --env-file=.env.local");
  process.exit(1);
}
if (WRITE && !token) {
  console.error("--write needs SANITY_WRITE_TOKEN (an Editor token for this dataset).");
  process.exit(1);
}

const seedPath = fileURLToPath(new URL("../data/resource-hub.seed.json", import.meta.url));
const seed = JSON.parse(await readFile(seedPath, "utf8"));
const market = seed.market;

async function query(groq, params = {}) {
  const url = new URL("https://" + projectId + ".api.sanity.io/" + API + "/data/query/" + dataset);
  url.searchParams.set("query", groq);
  url.searchParams.set("perspective", "raw");
  for (const [name, value] of Object.entries(params)) url.searchParams.set("$" + name, JSON.stringify(value));
  const res = await fetch(url, { headers: token ? { Authorization: "Bearer " + token } : {} });
  if (!res.ok) throw new Error("Query failed: " + res.status + " " + (await res.text()));
  return (await res.json()).result;
}

const key = (prefix, i) => prefix + i.toString(36);
const itemId = (k) => ("resourceItem-" + market + "-" + k).slice(0, 120);
const sectionId = (slug) => "resourceSection-" + market + "-" + slug;
const hubId = "resourceHub-" + market;

// A reference from one draft to a document that may itself only exist as a
// draft has to be weak until both are published. This is the same shape the
// Studio writes; it becomes a normal reference on publish.
function ref(id, type, k) {
  const out = { _type: "reference", _ref: id, _weak: true, _strengthenOnPublish: { type } };
  return k ? { _key: k, ...out } : out;
}

// --- look up the blog posts the items point at (published or draft) ---
const postSlugs = Object.values(seed.items)
  .filter((i) => i.linkType === "post")
  .map((i) => i.postSlug);
const posts = await query('*[_type == "blogPost" && market == $market && slug.current in $slugs]{ _id, "slug": slug.current }', {
  market,
  slugs: postSlugs,
});
const postIdBySlug = new Map();
for (const post of posts) postIdBySlug.set(post.slug, post._id.replace(/^drafts\./, ""));

const docs = [];
const skipped = [];
const validItemKeys = new Set();

for (const [k, item] of Object.entries(seed.items)) {
  const doc = {
    _id: itemId(k),
    _type: "resourceItem",
    market,
    linkType: item.linkType,
    whyRead: item.whyRead,
    stage: item.stage,
    format: item.format,
    featured: Boolean(item.featured),
  };
  if (item.lastChecked) doc.lastChecked = item.lastChecked;
  if (item.linkType === "post") {
    const postId = postIdBySlug.get(item.postSlug);
    if (!postId) {
      skipped.push(k + ': no blog post with slug "' + item.postSlug + '"' + (item.newPage ? " (new page not drafted yet)" : ""));
      continue;
    }
    doc.post = ref(postId, "blogPost");
  } else if (item.linkType === "page") {
    doc.path = item.path;
    doc.title = item.title;
  } else {
    doc.url = item.url;
    doc.source = item.source;
    doc.title = item.title;
  }
  validItemKeys.add(k);
  docs.push(doc);
}

const itemRefs = (keys, prefix) =>
  keys.filter((k) => validItemKeys.has(k)).map((k, i) => ref(itemId(k), "resourceItem", key(prefix, i)));

for (const section of seed.sections) {
  docs.push({
    _id: sectionId(section.slug),
    _type: "resourceSection",
    market,
    title: section.title,
    slug: { _type: "slug", current: section.slug },
    intro: section.intro,
    icon: section.icon,
    rulesContent: Boolean(section.rulesContent),
    items: itemRefs(section.items, "i"),
    nextStep: section.nextStep,
    softLink: section.softLink,
    seoTitle: section.seoTitle,
    seoDescription: section.seoDescription,
  });
}

const stage = (s, prefix) => ({
  buttonLabel: s.buttonLabel,
  sectionOrder: s.sectionOrder.map((slug, i) => ref(sectionId(slug), "resourceSection", key(prefix + "s", i))),
  leadHeading: s.leadHeading,
  leadText: s.leadText,
  featuredItems: itemRefs(s.featuredItems, prefix + "f"),
  cta: s.cta,
  searchPrompts: s.searchPrompts,
  guideTitle: s.guideTitle,
  guideIntro: s.guideIntro,
  guideSeoTitle: s.guideSeoTitle,
  guideSeoDescription: s.guideSeoDescription,
});

const hub = seed.hub;
docs.push({
  _id: hubId,
  _type: "resourceHub",
  title: hub.title,
  intro: hub.intro,
  stageQuestion: hub.stageQuestion,
  showAllLabel: hub.showAllLabel,
  sections: hub.sections.map((slug, i) => ref(sectionId(slug), "resourceSection", key("s", i))),
  keyDates: (hub.keyDates ?? []).map((d, i) => ({ _key: key("d", i), _type: "keyDate", ...d })),
  ...(hub.keyDatesLastChecked ? { keyDatesLastChecked: hub.keyDatesLastChecked } : {}),
  formHeading: hub.formHeading,
  formIntro: hub.formIntro,
  faqs: hub.faqs.map((f, i) => ({ _key: key("q", i), _type: "faq", ...f })),
  researching: stage(hub.researching, "r"),
  hosting: stage(hub.hosting, "h"),
  seoTitle: hub.seoTitle,
  seoDescription: hub.seoDescription,
});

// --- never touch anything already published ---
const ids = docs.map((d) => d._id);
const found = await query("*[_id in $ids || _id in $draftIds]._id", { ids, draftIds: ids.map((id) => "drafts." + id) });
const existing = new Set(found);
const toCreate = [];
for (const doc of docs) {
  if (existing.has(doc._id)) skipped.push(doc._id + ": already published, left alone");
  else if (existing.has("drafts." + doc._id) && !REPLACE)
    skipped.push(doc._id + ": draft already exists, left alone (use --replace to overwrite)");
  else toCreate.push({ ...doc, _id: "drafts." + doc._id });
}

const count = (type) => toCreate.filter((d) => d._type === type).length;
console.log((WRITE ? "Creating " : "Would create ") + toCreate.length + " drafts in " + projectId + "/" + dataset + " (market: " + market + "):");
console.log("  " + count("resourceItem") + " items, " + count("resourceSection") + " sections, " + count("resourceHub") + " hub");
if (!WRITE) for (const doc of toCreate) console.log("  + " + doc._id);
if (skipped.length) {
  console.log("\nSkipped " + skipped.length + ":");
  for (const line of skipped) console.log("  - " + line);
}

if (!WRITE) {
  console.log("\nDry run. Nothing was written. Add --write (with SANITY_WRITE_TOKEN set) to create the drafts.");
  process.exit(0);
}

const res = await fetch("https://" + projectId + ".api.sanity.io/" + API + "/data/mutate/" + dataset, {
  method: "POST",
  headers: { "Content-Type": "application/json", Authorization: "Bearer " + token },
  body: JSON.stringify({
    mutations: toCreate.map((doc) => (REPLACE ? { createOrReplace: doc } : { createIfNotExists: doc })),
  }),
});
if (!res.ok) {
  console.error("Write failed: " + res.status + " " + (await res.text()));
  process.exit(1);
}
console.log("\nDone. " + toCreate.length + " drafts created. Nothing is published: review them in Studio under Ireland > Host Resource Hub.");
