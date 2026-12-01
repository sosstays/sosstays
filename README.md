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
