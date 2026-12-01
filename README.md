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
