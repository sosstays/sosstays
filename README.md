This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.

## Statistics hub (`/statistics`)

A citable set of facts and figures on short-term lets in Ireland. Every figure shows its original source, date and link. Content lives in Sanity (types in the Studio repo under `schemaTypes/documents/stats/`); the site code is in `src/lib/stats/`, `src/components/stats/` and `src/app/statistics/`.

**House rules.** A figure is published exactly as its source states it: never invented, estimated or rounded. If a source does not state a figure, it does not go on the page. Anything we work out ourselves is flagged "Sos Stays calculation" and must show its method. No income promises.

### Routes

| Route | What it is |
|---|---|
| `/statistics` | Hub: headline tiles, category sections, searchable table of every figure |
| `/statistics/<slug>` | One figure, **or** a category. One route serves both, because Next can't hold two dynamic segments at the same level. The Studio stops a figure from taking a category's slug |
| `/statistics/methodology` | How figures are collected, verified and corrected; sources and last-checked dates |
| `/statistics.csv`, `/statistics.json` | Every published figure with source, date and URL |
| `/statistics/<slug>/image.png`, `/image.svg` | The infographic, rendered on the server, with the source and a Sos Stays credit drawn in |
| `/embed/stat/<slug>` | The graphic alone, for other sites to frame. The only route that may be framed (see `next.config.ts`); it is `noindex` with a canonical to the figure's page |

Nothing under `/statistics` exists until at least one figure is published: the routes 404, and the footer link, sitemap entries, `llms.txt` section and the promo blocks on `/landlords`, `/pricing` and the blog all stay hidden. They appear by themselves on first publish.

### How to add a statistic

1. In the Studio, open **Ireland > Statistics > All statistics** and create a statistic.
2. Fill in the figure exactly as the source states it, the **answer sentence** (one sentence with the figure and its source; it must contain the value word for word), the period, place and category.
3. On the **Source** tab: pick the source, give the document title, publication date, the deep link to the page or PDF, and a short exact quote (under 15 words). If the page has no date, enter the day you read it and choose "Undated page".
4. Pick an infographic type. Bar, comparison and trend need the chart series, and every value in the series must come from the same source.
5. Open the source, confirm the figure, set **Last verified**, set status to **Published**, set **First published**, then publish the document.

A figure shows on the site only when the document is published in Sanity **and** its status is Published. The slug locks once "First published" is set: other sites link to it.

**Updating a figure.** Never edit a published value. Duplicate the statistic, enter the new figure, publish it, then set the old one to **Superseded** and point "Superseded by" at the new one. The old page stays up with a notice, drops out of the hub, feeds and sitemap, and is `noindex`.

**Going live.** Publishing fires the existing Sanity webhook (`/api/revalidate`), which refreshes the hub, the figure's page, its infographic, the CSV/JSON feeds, the sitemap and `llms.txt`. If the webhook has a filter on document types, add `statDataPoint`, `statCategory`, `statSource` and `statsHub` to it.

### Seed set

`scripts/stats/seed-data.json` holds the first 27 figures, each read in its original source on 1 December 2026, with 8 categories, 12 sources and the hub text.

```bash
STATS_SEED_PREVIEW=1 npm run dev     # see the seed on localhost before importing (ignored in production)
npm run stats:seed                   # dry run: lists what would be created
npm run stats:seed -- --write        # creates everything as DRAFTS (needs SANITY_WRITE_TOKEN)
```

The import never publishes and never overwrites: drafts you have edited and anything already published are left alone. Each figure arrives as "Needs review" with no verified date, so the Studio will not let it be published until someone has checked it. Internal notes on what to double-check are in each draft's "Internal review notes".

### Daily scan

`.github/workflows/stats-scan.yml` runs `scripts/stats/scan.mjs` once a day (06:17 UTC) on GitHub Actions, which is free for this volume. Scheduled workflows only run from the default branch, so the scan starts once this code is on it.

What it does:

1. Reads the approved sources from Sanity: **published** "Statistics Source" documents with **Include in the daily scan** switched on. Sources are off by default; switching one on is the approval.
2. For each watched URL it obeys `robots.txt`, leaves at least 5 seconds between requests to the same site, identifies itself as `SosStaysStatsBot`, and makes one conditional request (ETag / Last-Modified).
3. It compares the page with last time (hash, then the lines that contain figures).
4. For each change it creates a **Statistics Review Task** with the link and the new figure-bearing lines, copied as they appear, and writes a **Statistics Scan Log** with a plain-text digest. Both show in the Studio under **Statistics > Stats needing review**. The digest is also on the workflow run's summary page.

It never publishes, never edits a published figure, and never writes a number that is not quoted from the page.

**Sites it will not touch.** Terms of use were checked on 1 December 2026. Fáilte Ireland, the RTB and AirROI forbid automated access, so those hosts are refused in code (`BLOCKED_HOSTS` in `scripts/stats/lib.mjs`) whatever the Studio says. The Housing Agency and Tourism Ireland restrict storing or AI use of their content, so the scan only records that a page changed, not its text (`NO_TEXT_HOSTS`). gov.ie and iscf.ie turn away non-browser clients, so check those by hand. The seed's source notes carry the finding for each site.

Setup (GitHub repository settings > Secrets and variables > Actions):

| Name | Kind | Value |
|---|---|---|
| `SANITY_PROJECT_ID`, `SANITY_DATASET` | Variable | Same as the site's `NEXT_PUBLIC_SANITY_*` |
| `SANITY_STATS_WRITE_TOKEN` | Secret | A Sanity API token with Editor rights |
| `STATS_DIGEST_WEBHOOK_URL` | Secret, optional | A webhook you control (Zapier, Make, Slack) that receives `{subject, text}` when there is something to review, for an emailed digest |

Try it without writing anything:

```bash
npm run stats:scan -- --dry-run
npm run stats:scan -- --test-url=https://www.cso.ie/en/csolatestreleases/   # how the scan treats one page
```

### Optional AI step (off by default)

With the AI step on, each changed page's new lines are sent to Claude, which proposes figures. A proposal is kept only if its quote is found word for word in the page text, is under 15 words and contains the value; the rest are discarded. Survivors are saved as **draft** statistics with status "Needs review" and linked from the review task. A person still has to open the source and complete and publish each one.

To turn it on, set the repository variable `STATS_SCAN_AI` to `on` and add the secret `ANTHROPIC_API_KEY`. To turn it off, delete the variable or set it to `off`.

**What it costs.** Nothing while it is off. When on, you pay Anthropic per token, in US dollars, and only on days when a page actually changed. Each call sends at most about 7,000 input tokens and gets back at most about 2,500 output tokens, and a run makes at most 5 calls (`STATS_SCAN_AI_MAX_CALLS`).

| Model (`STATS_SCAN_AI_MODEL`) | Price per million tokens (in / out) | Most one call can cost | Worst case: 5 calls every day for a month |
|---|---|---|---|
| `claude-sonnet-5-5` (default) | $2 / $10 | about $0.04 | about $6 |
| `claude-opus-5-5` | $4 / $20 | about $0.08 | about $12 |
| `claude-haiku-5-5` | $0.10 / $0.50 | about $0.002 | about $0.30 |

These are our own estimates from Anthropic's list prices on 1 December 2026 (7,000 input tokens and 2,500 output tokens per call). Sources change far less often than daily, so a real month should be a fraction of the worst case. Check current prices before switching it on, and set a monthly spend limit on the API key.

The AI step is never run on sites that reserve their content against AI use (`NO_TEXT_HOSTS`).

### Tests

```bash
npm run test:stats
```

Covers the seed's house rules, the CSV/JSON feeds, citations, the embed code, the infographic, the Dataset JSON-LD, and the scan's robots.txt and quote checks. After a deploy, paste a figure's URL into the [Schema Markup Validator](https://validator.schema.org/) and Google's [Rich Results Test](https://search.google.com/test/rich-results) to confirm the structured data.

## Short-Term Letting Law Tracker (`/short-term-letting-law-tracker`)

Tracks Ireland's short-term letting rules: a status panel, a timeline of legal milestones, and a weekly-updated tracker of planning applications for short-term letting. Content types are in the Studio repo under `schemaTypes/documents/tracker/`; the site code is in `src/lib/tracker/`, `src/components/tracker/` and `src/app/short-term-letting-law-tracker/`; the job is in `scripts/tracker/`. It reuses the statistics hub's graphic renderer, share panel and embed document.

**House rules.** Every count is a "Sos Stays calculation" and says so, with its "as of" date, its start date and its method. Keyword-matched counts are never presented as official statistics. Legal dates come from official sources and show the source; anything reported but not confirmed is labelled. No applicant names or addresses are stored or shown. This is general information, not legal advice, and every page says so.

### Routes

| Route | What it is |
|---|---|
| `/short-term-letting-law-tracker` | Hub: "Where the law stands today", headline tiles, recent milestones, dates coming up, guides |
| `.../planning-applications` | Totals since the start date, weekly trend, by county (grid and table), by planning authority, granted and refused, and every counted application with a link to the official file |
| `.../planning-applications/<county>` | One page per county, only while the county has at least 5 counted applications (the threshold is on the hub document) |
| `.../timeline` | Every legal milestone with date, what changed and source |
| `.../methodology` | Sources, matching rules, known gaps, how current each authority is, corrections, licence |
| `.../planning-applications.csv`, `.json` | The counted applications |
| `.../graphics/<id>/image.png`, `.svg` | Chart downloads: `received`, `by-county`, `weekly-trend`, `outcomes` |
| `/embed/tracker/<id>` | The same charts for other sites to frame |

Nothing exists until the **Law Tracker Hub** document is published: the routes 404 and the footer link, sitemap entries, `llms.txt` section and promo blocks stay hidden. The planning pages additionally need at least one counted application.

### Where the data comes from

[National Planning Applications](https://data.gov.ie/dataset/national-planning-applications), Department of Housing, Local Government and Heritage, CC BY 4.0, updated weekly. It is an ArcGIS feature service: at most 2,000 records per request, paged with `resultOffset`. It has no per-record "last updated" field, so each run re-fetches every candidate since the fetch-from date (a few hundred rows) and compares.

Things to know about it (checked 1 December 2026):

- **Applicant names and addresses are in the dataset.** The job never requests those fields (`OUT_FIELDS` in `scripts/tracker/config.mjs`; a test guards this). Descriptions that open with the applicant's name have that opening cut off, and anything that still seems to name a person goes to review.
- **Some authorities are late.** Cork City had nothing after November 2025 and Dublin City nothing after July 2026. Each run records the newest application per authority; any more than 28 days behind is shown as "not current" on the site.
- **Section 5 (now Section 10) declarations are not in it**, apart from two Dublin authorities. They are on each council's own register.
- **Form No. 24 retention applications are in it but unlabelled.** They appear as retention applications; nothing marks which form was used.
- Decisions are free text and differ by council. `normaliseOutcome` folds them into granted, refused, pending, withdrawn, invalid and other, and the original wording is shown on each row.

### How the weekly job works

`.github/workflows/tracker-weekly.yml` runs `scripts/tracker/weekly.mjs` every Wednesday at 07:23 UTC on GitHub Actions (free; it uses the same repository variables and `SANITY_STATS_WRITE_TOKEN` secret as the statistics scan). Scheduled workflows only run from the default branch.

Each run:

1. Fetches candidates since `TRACKER_FETCH_FROM` (default 1 January 2026, to feed the trend chart) using a wide set of search terms.
2. Classifies each with `scripts/tracker/rules.mjs` as **strict**, **needs review**, or not a match.
3. Upserts into Sanity. New matches arrive as drafts marked "Needs review". Records already there get their register fields updated (status, decision, dates, appeal). Review fields are never touched.
4. Records how current each planning authority is.
5. Checks a short list of official pages (Oireachtas API, Irish Statute Book indexes, the Department of Enterprise's guidance and news, the Planning Regulator's circulars library) and raises a **draft** timeline entry when one changes. It never publishes one.
6. Creates or updates the tracker's three headline figures in the statistics hub (`statDataPoint-ie-tracker-received`, `-granted`, `-refused`). They are created as drafts. Once you publish one, later runs keep its value in step with the tracker; it stays labelled "Sos Stays calculation".
7. Writes a **Tracker: Run Log** with a plain-text digest (also on the workflow run's summary page, and sent to `STATS_DIGEST_WEBHOOK_URL` if set).

**Auto-publishing** is off by default. Set the repository variable `TRACKER_AUTO_PUBLISH` to `on` and new strict matches are published straight away with review status "Auto-published", shown on the site as "provisional". Leave it off until you have reviewed the backfill and are happy with what the strict rules catch.

### First load (backfill)

```bash
npm run tracker:seed                       # dry run: the hub text and 11 timeline entries
npm run tracker:seed -- --write            # creates them as DRAFTS
npm run tracker:backfill -- --dry-run      # lists every match since 1 January 2026
npm run tracker:backfill                   # creates them as DRAFTS (auto-publish is forced off)
npm run tracker:backfill -- --from=2026-04-04
```

All need `SANITY_WRITE_TOKEN` except the dry runs. On 1 December 2026 the backfill found 326 matches for 2026, 196 of them strict; from the 29 September 2026 start date, 42 strict.

To see it locally before anything is in Sanity:

```bash
node --env-file=.env.local scripts/tracker/weekly.mjs --preview   # writes .tracker-preview.json (git-ignored)
TRACKER_PREVIEW=1 npm run dev
```

### How to review and exclude records

In the Studio: **Ireland > Law tracker > Tracker: needs review**.

- **Approve:** set Review status to "Approved" and publish. It is now counted and listed.
- **Exclude:** set Review status to "Excluded" and publish. It disappears from the site and every count, and stays excluded on every later run (the record is kept so the job does not pick it up again).
- **Reclassify:** change "What the application is for" and turn on "Keep my category". Only "Change of use" and "Retention" are counted; new-build units and changes away from short-term letting are not.
- **Area** is a town or locality guessed from the address; correct it if needed. Never enter a street or house name.
- **Description shown on the site:** fill this in to replace the register's wording if it names a person.

The website shows an application only when it is published **and** its review status is Approved or Auto-published.

### How to tune the matching rules

Everything is in `scripts/tracker/rules.mjs`:

- `CORE_RULES`: unambiguous phrases. With a change of use or retention and no warning sign, these are **strict**.
- `AMBIGUOUS_RULES`: looser phrases ("holiday home", "self-catering"). Always **needs review**.
- The warning patterns (`NEGATION`, `REVERSE`, `OTHER_USE`, `NEW_BUILD`) send a core match to review.
- `FETCH_TERMS`: the wide net sent to the service. Add a term here if a whole phrase family is being missed.

Add a description to `STRICT`, `REVIEW` or `IGNORED` in `tests/tracker.test.ts` for every rule you change, run `npm run test:stats`, then `npm run tracker:weekly -- --dry-run` to see the effect on live data. If you change a rule, update the plain-English list on the methodology page (`COUNTED_STRAIGHT_AWAY`, `CHECKED_FIRST`, `SENT_TO_REVIEW` in its `page.tsx`) and note the change in the hub's correction policy, because it changes the figures.

### Settings that change the figures

On the **Law Tracker Hub** document: the "since the new rules" start date (default 29 September 2026, the day S.I. No. 500 of 2026 was made), the minimum decided applications before a grant rate is shown (30), and the minimum applications before a county gets a page (5).

### Costs

None. The dataset is free and open, the job runs on GitHub Actions' free tier with no dependencies, and volumes (a few hundred documents a year) are well inside Sanity's free plan. There is no AI step.

## Host Resource Hub (`/resources`)

One structured home for everything a short-term rental host in Ireland needs. The hub does not hold content itself: every item points at a blog post where it already lives, at another page on this site, or at an official external source. No blog URL changes.

| URL | What it is |
| --- | --- |
| `/resources` | The hub. Every section and every item, server-rendered in the default order. |
| `/resources?stage=researching` / `?stage=hosting` | The same page, reordered in the browser. Canonical stays `/resources`. |
| `/resources/getting-started` | Fixed-order guide for people researching. Own title, description and intro. |
| `/resources/for-hosts` | Fixed-order guide for people already hosting. |
| `/resources/<section>` | Every item in one section. |

**Nothing shows until the hub is published in Sanity.** With no published hub, every `/resources` URL returns 404 and the nav link, footer link, sitemap entries, `llms.txt` block and the "Part of the Host Resource Hub" line on blog posts all stay hidden.

### How the stage switch works

- The page is rendered in full, in the default order, for everyone (search engines and AI crawlers included). A stage only changes the **order**. It never hides anything.
- An inline script sets `data-stage` before first paint and CSS `order` does the reorder, so there is no layout shift. After hydration the same blocks are moved in the DOM, so keyboard and screen-reader order match what is on screen.
- The choice is kept in `localStorage` (wrapped in try/catch) and mirrored to `?stage=…` so it can be shared.
- Code: `src/components/resources/Stage.tsx`, `StageBootScript.tsx`, and two rules at the end of `src/app/globals.css`.

### Look and motion

- **Search bar:** the hub hero has a search over every resource on the page. While empty it types out example questions, which follow the chosen stage. Edit them under each stage tab (**Search bar example questions**).
- **Section sliders:** each section shows all its items as a sliding row of cards (featured first) with arrows, a pause button and a "See all" button to the section page. Cards use the blog post cover photo; items without one get an icon tile.
- **Motion:** the hero illustration, sliders and scroll-in effects are decoration only. All content is in the HTML without them, sliders stop on hover, focus, touch or pause, and everything is still for visitors who prefer reduced motion.

### Editing in Studio (Ireland > Host Resource Hub)

**Add an item**

1. *All items* > create a **Resource Item**. Choose what it links to: a blog post, a page path on this site (e.g. `/pricing`), or an external official source (title, URL and who publishes it).
2. Write the one-line "Why read this", pick who it is for (researching / hosting / both) and the format.
3. Tick **Featured** if it should show as a card in its section on the hub. For rules, tax or insurance content, set **Last checked**.
4. Open the section it belongs to, add it under **Items, in order**, and drag it into place. Publish the item, then the section.

An item whose blog post is still a draft is left off the site until the post is published.

**Reorder a stage**

Open *Hub page, stages & FAQs* and pick the **Stage: researching** or **Stage: already hosting** tab.

- **Section order for this stage**: drag the sections. A section left out is still shown, after the listed ones.
- **Featured items for this stage**: what the stage leads with ("Start here" / "Fix the thing that's costing you time"). For researching, put them in reading order.
- The default order (no stage chosen, and what search engines see) is **Sections, in default order** on the *Hub page* tab.
- Order within a section is the section's own **Items, in order**. With a stage chosen, items for that stage are shown first, in that order.

**Add a section**

1. *Sections* > create a **Resource Section**: title, slug, intro, icon (a name from lucide.dev/icons), SEO title and description. The slugs `getting-started` and `for-hosts` are taken by the guide pages.
2. Turn on **Rules, tax or insurance content?** if it needs the "general information, not advice" note and the last-checked date.
3. Add its items, then publish it.
4. On the hub document, add it to **Sections, in default order** and to both stages' **Section order**, then publish the hub. The page, sitemap entry and `llms.txt` line appear on their own.

**Compliance dates** are on the hub document (*Hub page* tab). Take each one from the official source, link it, and update **Compliance dates last checked** whenever you re-check them.

### Seeding and local preview

- `data/resource-hub.seed.json` is the approved mapping: the hub, six sections and their items.
- `RESOURCES_SEED_PREVIEW=1 npm run dev` shows the hub locally from that file before anything is published. It is ignored in production builds. Items for pages that are still drafts show with "(draft)" after the title.
- `node --env-file=.env.local scripts/seed-resource-hub.mjs` is a dry run that lists what would be created. Add `--write` with `SANITY_WRITE_TOKEN` (an Editor token) set to create the documents **as drafts**. It never publishes, never overwrites a draft unless you pass `--replace`, and leaves anything already published alone. Deploy the Studio schema first.
- Publish order: items, then sections, then the hub.
- Tests: `npx tsx --test tests/resources.test.ts`.
- `src/sanity/sanity.types.ts` is not regenerated for the hub; its types are hand-written in `src/lib/resources/types.ts`.
