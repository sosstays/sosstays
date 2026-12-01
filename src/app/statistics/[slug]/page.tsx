import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { buildMetadata, SITE_URL } from "@/sanity/metadata";
import { JsonLd, buildBreadcrumbSchema, buildStatDatasetSchema, buildStatsHubDatasetSchema } from "@/sanity/jsonld";
import { HeroNav } from "@/components/HeroNav";
import { getGuestSiteNavLinks } from "@/lib/navLinks";
import { getStatsData, latestUpdate, relatedStats } from "@/lib/stats/data";
import { STATS_PATH, formatDate, formatSourceDate, sourceLabel, statPath, statUrl } from "@/lib/stats/format";
import type { Stat, StatCategory, StatsData } from "@/lib/stats/types";
import { StatGraphic } from "@/components/stats/StatGraphic";
import { StatTile } from "@/components/stats/StatTile";
import { SharePanel } from "@/components/stats/SharePanel";
import { CiteBox } from "@/components/stats/CiteBox";
import { LastUpdated, StatsBreadcrumb } from "@/components/stats/StatsChrome";

export const revalidate = 60;

// No paths are built ahead of time (the list lives in Sanity), but
// declaring this lets each one be rendered once on first request and then
// served from cache until revalidated, instead of on every request.
export async function generateStaticParams() {
  return [];
}

type Props = { params: Promise<{ slug: string }> };

// /statistics/<slug> is either a category or a single figure: Next can't
// hold two different dynamic segments at one level, so this route resolves
// both. The Studio stops a figure from taking a category's slug; if one
// ever did, the category wins.
function resolve(data: StatsData, slug: string): { category: StatCategory; stats: Stat[] } | { stat: Stat } | null {
  if (data.current.length === 0) return null;
  const category = data.categories.find((c) => c.slug === slug);
  if (category) {
    const stats = data.current.filter((s) => s.category?.slug === slug);
    return stats.length > 0 ? { category, stats } : null;
  }
  const stat = data.stats.find((s) => s.slug === slug);
  return stat ? { stat } : null;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const found = resolve(await getStatsData(), slug);
  if (!found) return {};
  if ("category" in found) {
    const { category } = found;
    const custom = category.seo?.title && category.seo.title !== category.title;
    return buildMetadata(
      {
        title: custom ? category.seo!.title : `${category.title}: Irish Short-Term Rental Statistics | Sos Stays`,
        description: category.seo?.description || category.intro || "",
        image: category.seo?.image,
        noIndex: category.seo?.noIndex,
      },
      statPath(slug)
    );
  }
  const { stat } = found;
  const custom = stat.seo?.title && stat.seo.title !== stat.title;
  return buildMetadata(
    {
      title: custom ? stat.seo!.title : `${stat.title}: ${stat.value} | Sos Stays`,
      description: stat.seo?.description || stat.statement,
      image: stat.seo?.image,
      // A superseded figure keeps its page for anyone following an old
      // link, but search engines should surface the current one.
      noIndex: stat.status === "superseded" ? true : stat.seo?.noIndex,
    },
    statPath(slug)
  );
}

export default async function StatisticsSlugPage({ params }: Props) {
  const { slug } = await params;
  const [data, navLinks] = await Promise.all([getStatsData(), getGuestSiteNavLinks()]);
  const found = resolve(data, slug);
  if (!found) notFound();

  return (
    <>
      <HeroNav links={navLinks} ctaHref="/landlords" ctaLabel="For property owners" sticky />
      {"category" in found ? (
        <CategoryView data={data} category={found.category} stats={found.stats} />
      ) : (
        <StatView data={data} stat={found.stat} />
      )}
    </>
  );
}

function CategoryView({ data, category, stats }: { data: StatsData; category: StatCategory; stats: Stat[] }) {
  const url = `${SITE_URL}${statPath(category.slug)}`;
  const updated = latestUpdate(data, stats) ?? category._updatedAt ?? null;
  const others = data.categories.filter((c) => c.slug !== category.slug && data.current.some((s) => s.category?.slug === c.slug));
  return (
    <>
      <JsonLd
        data={buildStatsHubDatasetSchema({
          name: `${category.title}: Irish short-term rental statistics`,
          description:
            `${category.intro ?? ""} Sourced figures on ${category.title.toLowerCase()} for short-term lets in Ireland, each with its original source, date and link.`.trim(),
          stats,
          dateModified: updated,
          url,
          id: `${url}#dataset`,
        })}
      />
      <JsonLd
        data={buildBreadcrumbSchema([
          { name: "Home", url: SITE_URL },
          { name: "Statistics", url: `${SITE_URL}${STATS_PATH}` },
          { name: category.title, url },
        ])}
      />
      <main className="bg-cream font-sans text-near-black">
        <div className="mx-auto max-w-7xl px-4 pt-10 pb-16 sm:px-8">
          <StatsBreadcrumb items={[{ name: "Home", href: "/" }, { name: "Statistics", href: STATS_PATH }, { name: category.title }]} />
          <h1 className="mt-6 max-w-3xl font-serif text-4xl leading-[1.08] font-semibold tracking-tight text-forest-green sm:text-5xl">
            {category.title}: Irish short-term rental statistics
          </h1>
          {category.intro && <p className="mt-4 max-w-2xl text-lg leading-relaxed text-near-black/80">{category.intro}</p>}
          <LastUpdated date={updated} className="mt-3 text-sm text-near-black/65" />

          <h2 className="mt-12 font-serif text-2xl font-semibold text-forest-green">
            {stats.length} {stats.length === 1 ? "statistic" : "statistics"} in this category
          </h2>
          <ul className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {stats.map((stat) => (
              <StatTile key={stat.slug} stat={stat} />
            ))}
          </ul>

          <h2 className="mt-14 font-serif text-2xl font-semibold text-forest-green">The figures in one sentence each</h2>
          <ul className="mt-5 max-w-3xl space-y-4">
            {stats.map((stat) => (
              <li key={stat.slug} className="leading-relaxed text-near-black/85">
                {stat.statement}{" "}
                <Link href={statPath(stat.slug)} className="font-semibold whitespace-nowrap text-forest-green underline underline-offset-2">
                  Source and details
                </Link>
              </li>
            ))}
          </ul>

          {others.length > 0 && (
            <nav aria-labelledby="other-categories" className="mt-14 border-t border-sage-grey/40 pt-8">
              <h2 id="other-categories" className="font-serif text-2xl font-semibold text-forest-green">
                Other categories
              </h2>
              <ul className="mt-4 flex flex-wrap gap-2">
                {others.map((c) => (
                  <li key={c.slug}>
                    <Link
                      href={statPath(c.slug)}
                      className="inline-flex min-h-11 items-center rounded-full border border-sage-grey/60 px-4 text-sm font-medium text-forest-green hover:border-forest-green"
                    >
                      {c.title}
                    </Link>
                  </li>
                ))}
                <li>
                  <Link
                    href={STATS_PATH}
                    className="inline-flex min-h-11 items-center rounded-full bg-forest-green px-4 text-sm font-semibold text-cream hover:bg-deep-forest"
                  >
                    All statistics
                  </Link>
                </li>
              </ul>
            </nav>
          )}
        </div>
      </main>
    </>
  );
}

function StatView({ data, stat }: { data: StatsData; stat: Stat }) {
  const url = statUrl(stat.slug);
  const related = relatedStats(data, stat);
  const superseded = stat.status === "superseded";
  const sourceDate = formatSourceDate(stat.sourceDate, stat.sourceDatePrecision);
  const crumbs = [
    { name: "Home", url: SITE_URL },
    { name: "Statistics", url: `${SITE_URL}${STATS_PATH}` },
    ...(stat.category ? [{ name: stat.category.title, url: `${SITE_URL}${statPath(stat.category.slug)}` }] : []),
    { name: stat.title, url },
  ];
  return (
    <>
      <JsonLd data={buildStatDatasetSchema(stat)} />
      <JsonLd data={buildBreadcrumbSchema(crumbs)} />
      <main className="bg-cream font-sans text-near-black">
        <article className="mx-auto max-w-6xl px-4 pt-10 pb-16 sm:px-8">
          <StatsBreadcrumb
            items={[
              { name: "Home", href: "/" },
              { name: "Statistics", href: STATS_PATH },
              ...(stat.category ? [{ name: stat.category.title, href: statPath(stat.category.slug) }] : []),
              { name: stat.title },
            ]}
          />

          <header className="mt-6 max-w-3xl">
            <h1 className="font-serif text-3xl leading-[1.12] font-semibold tracking-tight text-forest-green sm:text-[2.6rem]">{stat.title}</h1>
            {/* Answer first: the figure and who published it, in one
                sentence that can be quoted on its own. */}
            <p className="mt-5 text-xl leading-relaxed font-medium text-near-black">{stat.statement}</p>
            <div className="mt-4 flex flex-wrap gap-x-5 gap-y-1 text-sm text-near-black/65">
              <LastUpdated date={stat._updatedAt} />
              {stat.lastVerified && (
                <p>
                  Last verified against the source: <time dateTime={stat.lastVerified}>{formatDate(stat.lastVerified)}</time>
                </p>
              )}
            </div>
          </header>

          {superseded && (
            <div role="note" className="mt-6 max-w-3xl rounded-xl border border-maroon/30 bg-warm-cream p-5 text-near-black">
              <p className="font-semibold text-maroon">This figure has been superseded.</p>
              <p className="mt-1 text-sm">
                It is kept here for the record.
                {stat.supersededBy && (
                  <>
                    {" "}
                    The current figure is{" "}
                    <Link href={statPath(stat.supersededBy.slug)} className="font-semibold text-forest-green underline underline-offset-2">
                      {stat.supersededBy.value}: {stat.supersededBy.title}
                    </Link>
                    .
                  </>
                )}
              </p>
            </div>
          )}

          <div className="mt-9 grid grid-cols-1 gap-10 lg:grid-cols-[minmax(0,1fr)_360px] lg:gap-12">
            <div className="min-w-0">
              <StatGraphic stat={stat} />

              {stat.explanation && (
                <section aria-labelledby="meaning-heading" className="mt-10">
                  <h2 id="meaning-heading" className="font-serif text-2xl font-semibold text-forest-green">
                    What this means
                  </h2>
                  <p className="mt-3 text-lg leading-relaxed text-near-black/85">{stat.explanation}</p>
                </section>
              )}

              <section aria-labelledby="source-heading" className="mt-10 rounded-2xl border border-border-subtle bg-bright-cream p-6">
                <h2 id="source-heading" className="font-serif text-2xl font-semibold text-forest-green">
                  Source
                </h2>
                {stat.isOwnCalculation && (
                  <p className="mt-3 inline-block rounded-full bg-maroon px-3 py-1 text-xs font-semibold tracking-wide text-cream uppercase">
                    Sos Stays calculation
                  </p>
                )}
                <dl className="mt-4 grid grid-cols-1 gap-x-6 gap-y-4 text-sm sm:grid-cols-[150px_1fr]">
                  <dt className="font-semibold text-near-black/70">Publisher</dt>
                  <dd>
                    {stat.source?.url ? (
                      <a href={stat.source.url} rel="noopener" className="text-forest-green underline underline-offset-2">
                        {stat.source.publisher || stat.source.name}
                      </a>
                    ) : (
                      stat.source?.publisher || stat.source?.name
                    )}
                  </dd>
                  <dt className="font-semibold text-near-black/70">Title</dt>
                  <dd>{stat.sourceTitle}</dd>
                  <dt className="font-semibold text-near-black/70">Published</dt>
                  <dd>
                    {stat.sourceDatePrecision === "accessed" ? (
                      <>The page carries no date. Read on {formatDate(stat.sourceDate)}.</>
                    ) : (
                      <time dateTime={stat.sourceDate}>{sourceDate}</time>
                    )}
                  </dd>
                  {stat.sourceLocation && (
                    <>
                      <dt className="font-semibold text-near-black/70">Where in the source</dt>
                      <dd>{stat.sourceLocation}</dd>
                    </>
                  )}
                  <dt className="font-semibold text-near-black/70">Period covered</dt>
                  <dd>{stat.periodLabel}</dd>
                  <dt className="font-semibold text-near-black/70">Place</dt>
                  <dd>{stat.geographyName}</dd>
                  {stat.source?.licence && (
                    <>
                      <dt className="font-semibold text-near-black/70">Source licence</dt>
                      <dd>{stat.source.licence}</dd>
                    </>
                  )}
                  <dt className="font-semibold text-near-black/70">Link</dt>
                  <dd className="break-all">
                    <a href={stat.sourceUrl} rel="noopener" className="text-forest-green underline underline-offset-2">
                      {stat.sourceUrl}
                    </a>
                  </dd>
                </dl>
                {stat.sourceQuote && (
                  <figure className="mt-6 border-l-4 border-light-sage pl-4">
                    <blockquote cite={stat.sourceUrl} className="font-serif text-lg text-near-black italic">
                      &ldquo;{stat.sourceQuote}&rdquo;
                    </blockquote>
                    <figcaption className="mt-1.5 text-sm text-near-black/65">
                      {sourceLabel(stat)}, {stat.sourceTitle}
                    </figcaption>
                  </figure>
                )}
              </section>

              {(stat.methodNote || stat.changeNote) && (
                <section aria-labelledby="method-heading" className="mt-10">
                  <h2 id="method-heading" className="font-serif text-2xl font-semibold text-forest-green">
                    {stat.isOwnCalculation ? "How we calculated it" : "Method and limits"}
                  </h2>
                  {stat.methodNote && <p className="mt-3 leading-relaxed whitespace-pre-line text-near-black/85">{stat.methodNote}</p>}
                  {stat.changeNote && (
                    <p className="mt-4 rounded-lg bg-warm-cream p-4 text-sm text-near-black">
                      <span className="font-semibold">Change note:</span> {stat.changeNote}
                    </p>
                  )}
                  <p className="mt-4 text-sm text-near-black/70">
                    See{" "}
                    <Link href={`${STATS_PATH}/methodology`} className="text-forest-green underline underline-offset-2">
                      how we collect, verify and correct figures
                    </Link>
                    .
                  </p>
                </section>
              )}

              {stat.supersedes && stat.supersedes.length > 0 && (
                <section aria-labelledby="history-heading" className="mt-10">
                  <h2 id="history-heading" className="font-serif text-2xl font-semibold text-forest-green">
                    Earlier figures
                  </h2>
                  <ul className="mt-3 space-y-2 text-near-black/85">
                    {stat.supersedes.map((old) => (
                      <li key={old.slug}>
                        <Link href={statPath(old.slug)} className="text-forest-green underline underline-offset-2">
                          {old.value}
                        </Link>
                        {old.periodLabel ? ` (${old.periodLabel})` : ""}, now superseded
                      </li>
                    ))}
                  </ul>
                </section>
              )}
            </div>

            <aside className="flex h-fit flex-col gap-6 lg:sticky lg:top-24">
              <SharePanel stat={stat} />
              <CiteBox stat={stat} />
            </aside>
          </div>

          {related.length > 0 && (
            <section aria-labelledby="related-heading" className="mt-16 border-t border-sage-grey/40 pt-10">
              <h2 id="related-heading" className="font-serif text-2xl font-semibold text-forest-green">
                Related statistics
              </h2>
              <ul className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {related.map((item) => (
                  <StatTile key={item.slug} stat={item} />
                ))}
              </ul>
              <p className="mt-6">
                <Link href={STATS_PATH} className="font-semibold text-forest-green underline underline-offset-2">
                  All Irish short-term rental statistics
                </Link>
              </p>
            </section>
          )}
        </article>
      </main>
    </>
  );
}
