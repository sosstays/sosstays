import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { buildMetadata, SITE_URL } from "@/sanity/metadata";
import { JsonLd, buildBreadcrumbSchema, buildFaqSchema, buildStatsHubDatasetSchema } from "@/sanity/jsonld";
import { HeroNav } from "@/components/HeroNav";
import { FaqSection } from "@/components/FaqSection";
import { getGuestSiteNavLinks } from "@/lib/navLinks";
import { featuredStats, getStatsData, latestUpdate } from "@/lib/stats/data";
import { HUB_NAME, STATS_PATH, formatDate, formatSourceDate, sourceLabel, statYear } from "@/lib/stats/format";
import { StatTile } from "@/components/stats/StatTile";
import { StatsTable, type StatsTableRow } from "@/components/stats/StatsTable";
import { LastUpdated, StatsBreadcrumb } from "@/components/stats/StatsChrome";
import { TrackerPromo } from "@/components/tracker/TrackerPromo";

export const revalidate = 60;

const FALLBACK_INTRO =
  "Facts and figures on short-term lets in Ireland, each with its original source, date and link. We publish only what a source states.";

const FALLBACK_SEO = {
  title: "Irish Short-Term Rental Statistics | Sos Stays",
  description:
    "Sourced facts and figures on short-term lets in Ireland: market size, seasonality, pricing, the register, planning and tax. Every figure links to its source.",
};

export async function generateMetadata(): Promise<Metadata> {
  const { hub, current } = await getStatsData();
  if (current.length === 0) return {};
  const seo = hub?.seo;
  return buildMetadata(
    {
      // The projection falls back to the page's own H1, which makes a poor
      // search title on its own.
      title: seo?.title && seo.title !== hub?.title ? seo.title : FALLBACK_SEO.title,
      description: seo?.description && seo.description !== hub?.intro ? seo.description : FALLBACK_SEO.description,
      image: seo?.image,
      noIndex: seo?.noIndex,
    },
    STATS_PATH
  );
}

const LINK_ON_DARK =
  "inline-flex min-h-11 items-center rounded-full border border-cream/40 px-4 py-2 text-sm font-semibold text-cream transition-colors hover:bg-cream hover:text-deep-forest focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cream";

export default async function StatisticsHubPage() {
  const [data, navLinks] = await Promise.all([getStatsData(), getGuestSiteNavLinks()]);
  const { hub, categories, current } = data;
  // No published figures yet: no hub. Nothing links here until there are.
  if (current.length === 0) notFound();

  const title = hub?.title || HUB_NAME;
  const intro = hub?.intro || FALLBACK_INTRO;
  const updated = latestUpdate(data);
  const headline = featuredStats(data);
  const sections = categories
    .map((category) => ({ category, stats: current.filter((s) => s.category?.slug === category.slug) }))
    .filter((section) => section.stats.length > 0);

  const rows: StatsTableRow[] = current.map((s) => ({
    slug: s.slug,
    title: s.title,
    value: s.value,
    period: s.periodLabel,
    year: statYear(s),
    geographyType: s.geographyType,
    geographyName: s.geographyName,
    category: s.category?.title ?? "",
    source: sourceLabel(s),
    sourceUrl: s.sourceUrl,
    sourceDate: formatSourceDate(s.sourceDate, s.sourceDatePrecision),
    verified: formatDate(s.lastVerified),
  }));

  const faqs = (hub?.faqs ?? []).filter((f) => f.question && f.answer);
  const faqSchema = buildFaqSchema(faqs);

  return (
    <>
      <JsonLd data={buildStatsHubDatasetSchema({ name: title, description: intro, stats: current, dateModified: updated })} />
      <JsonLd
        data={buildBreadcrumbSchema([
          { name: "Home", url: SITE_URL },
          { name: "Statistics", url: `${SITE_URL}${STATS_PATH}` },
        ])}
      />
      {faqSchema && <JsonLd data={faqSchema} />}
      <HeroNav links={navLinks} ctaHref="/landlords" ctaLabel="For property owners" sticky />

      <main className="bg-cream font-sans text-near-black">
        {/* HERO: headline figures */}
        <section className="bg-deep-forest text-cream">
          <div className="mx-auto max-w-7xl px-4 pt-10 pb-16 sm:px-8 sm:pb-20">
            <StatsBreadcrumb tone="dark" items={[{ name: "Home", href: "/" }, { name: "Statistics" }]} />
            <h1 className="mt-6 max-w-3xl font-serif text-4xl leading-[1.08] font-semibold tracking-tight sm:text-5xl">{title}</h1>
            <p className="mt-5 max-w-2xl text-base leading-relaxed text-cream/85 sm:text-lg">{intro}</p>
            <LastUpdated date={updated} className="mt-4 text-sm text-light-sage" />
            <div className="mt-6 flex flex-wrap gap-3">
              <a href="/statistics.csv" className={LINK_ON_DARK}>
                Download CSV
              </a>
              <a href="/statistics.json" className={LINK_ON_DARK}>
                Download JSON
              </a>
              <Link href={`${STATS_PATH}/methodology`} className={LINK_ON_DARK}>
                Methodology
              </Link>
            </div>

            <h2 className="sr-only">Headline figures</h2>
            <ul className="mt-10 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {headline.map((stat) => (
                <StatTile key={stat.slug} stat={stat} tone="dark" headingLevel="h3" />
              ))}
            </ul>
          </div>
        </section>

        {/* CATEGORY JUMP LINKS */}
        {sections.length > 1 && (
          <nav aria-label="Statistics categories" className="border-b border-sage-grey/40 bg-bright-cream">
            <ul className="mx-auto flex max-w-7xl gap-2 overflow-x-auto px-4 py-3 text-sm sm:flex-wrap sm:px-8">
              {sections.map(({ category }) => (
                <li key={category.slug} className="shrink-0">
                  <a
                    href={`#${category.slug}`}
                    className="inline-flex min-h-11 items-center rounded-full border border-sage-grey/60 px-4 font-medium text-forest-green hover:border-forest-green focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-forest-green"
                  >
                    {category.title}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
        )}

        {/* CATEGORY SECTIONS */}
        <div className="mx-auto max-w-7xl px-4 sm:px-8">
          {sections.map(({ category, stats }) => (
            <section key={category.slug} id={category.slug} aria-labelledby={`${category.slug}-heading`} className="scroll-mt-24 py-12 sm:py-14">
              <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-3">
                <div className="max-w-2xl">
                  <h2 id={`${category.slug}-heading`} className="font-serif text-3xl font-semibold text-forest-green">
                    {category.title}
                  </h2>
                  {category.intro && <p className="mt-2 text-near-black/75">{category.intro}</p>}
                </div>
                <Link
                  href={`${STATS_PATH}/${category.slug}`}
                  className="inline-flex min-h-11 items-center text-sm font-semibold text-forest-green underline underline-offset-2 hover:text-deep-forest"
                >
                  All {category.title.toLowerCase()} statistics ({stats.length})
                </Link>
              </div>
              <ul className="mt-7 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {stats.slice(0, 3).map((stat) => (
                  <StatTile key={stat.slug} stat={stat} />
                ))}
              </ul>
            </section>
          ))}
        </div>

        {/* LIVE FIGURES FROM THE LAW TRACKER */}
        <TrackerPromo variant="preview" />

        {/* EVERY FIGURE */}
        <section id="all" aria-labelledby="all-heading" className="scroll-mt-24 border-t border-sage-grey/40 bg-pale-sage/30">
          <div className="mx-auto max-w-7xl px-4 py-14 sm:px-8">
            <h2 id="all-heading" className="font-serif text-3xl font-semibold text-forest-green">
              All statistics
            </h2>
            <p className="mt-2 max-w-2xl text-near-black/75">
              Every published figure with its source. Search or filter, or take the whole set as{" "}
              <a href="/statistics.csv" className="font-semibold text-forest-green underline underline-offset-2">
                CSV
              </a>{" "}
              or{" "}
              <a href="/statistics.json" className="font-semibold text-forest-green underline underline-offset-2">
                JSON
              </a>
              .
            </p>
            <div className="mt-7">
              <StatsTable rows={rows} />
            </div>
          </div>
        </section>

        {/* HOW TO CITE */}
        <section aria-labelledby="cite-heading" className="mx-auto max-w-7xl px-4 py-14 sm:px-8">
          <div className="max-w-3xl">
            <h2 id="cite-heading" className="font-serif text-3xl font-semibold text-forest-green">
              How to cite these figures
            </h2>
            <p className="mt-3 leading-relaxed text-near-black/85">
              {hub?.howToCite ||
                "Credit the original publisher of the figure first, then Sos Stays as the place you found it, with a link to the statistic's page."}
            </p>
            <p className="mt-3 text-near-black/85">
              Read{" "}
              <Link href={`${STATS_PATH}/methodology`} className="font-semibold text-forest-green underline underline-offset-2">
                how we collect, verify and correct figures
              </Link>
              .
            </p>
          </div>
        </section>

        {faqs.length > 0 && <FaqSection id="faq" heading="Questions about these statistics" items={faqs} />}
      </main>
    </>
  );
}
