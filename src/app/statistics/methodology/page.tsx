import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { buildMetadata, SITE_URL } from "@/sanity/metadata";
import { JsonLd, buildBreadcrumbSchema } from "@/sanity/jsonld";
import { HeroNav } from "@/components/HeroNav";
import { getGuestSiteNavLinks } from "@/lib/navLinks";
import { getStatsData, latestUpdate } from "@/lib/stats/data";
import { STATS_PATH, formatDate } from "@/lib/stats/format";
import { LastUpdated, StatsBreadcrumb, StatsRichText } from "@/components/stats/StatsChrome";

export const revalidate = 60;

const PATH = `${STATS_PATH}/methodology`;

const FREQUENCY: Record<string, string> = {
  daily: "Daily",
  weekly: "Weekly",
  monthly: "Monthly",
  quarterly: "Quarterly",
  yearly: "Yearly",
  manual: "By hand",
};

export async function generateMetadata(): Promise<Metadata> {
  const { current } = await getStatsData();
  if (current.length === 0) return {};
  return buildMetadata(
    {
      title: "Methodology: Irish Short-Term Rental Statistics | Sos Stays",
      description:
        "How Sos Stays collects, verifies and updates its Irish short-term rental statistics, our correction policy, and when each source was last checked.",
    },
    PATH
  );
}

export default async function StatisticsMethodologyPage() {
  const [data, navLinks] = await Promise.all([getStatsData(), getGuestSiteNavLinks()]);
  if (data.current.length === 0) notFound();
  const { hub, current } = data;
  const email = hub?.correctionsEmail || "info@sosstays.com";

  // Only sources that actually have a published figure are listed, with
  // the newest "last verified" among their figures.
  const sources = data.sources
    .map((source) => {
      const stats = current.filter((s) => s.source?.name === source.name);
      const verified = stats.map((s) => s.lastVerified).filter((d): d is string => Boolean(d)).sort().at(-1) ?? null;
      return { source, count: stats.length, verified };
    })
    .filter((row) => row.count > 0);

  return (
    <>
      <JsonLd
        data={buildBreadcrumbSchema([
          { name: "Home", url: SITE_URL },
          { name: "Statistics", url: `${SITE_URL}${STATS_PATH}` },
          { name: "Methodology", url: `${SITE_URL}${PATH}` },
        ])}
      />
      <HeroNav links={navLinks} ctaHref="/landlords" ctaLabel="For property owners" sticky />
      <main className="bg-cream font-sans text-near-black">
        <div className="mx-auto max-w-4xl px-4 pt-10 pb-16 sm:px-8">
          <StatsBreadcrumb items={[{ name: "Home", href: "/" }, { name: "Statistics", href: STATS_PATH }, { name: "Methodology" }]} />
          <h1 className="mt-6 font-serif text-4xl leading-[1.08] font-semibold tracking-tight text-forest-green sm:text-5xl">
            How we collect, verify and update our statistics
          </h1>
          <LastUpdated date={latestUpdate(data)} className="mt-3 text-sm text-near-black/65" />

          <section aria-labelledby="method-heading" className="mt-10">
            <h2 id="method-heading" className="font-serif text-2xl font-semibold text-forest-green">
              Methodology
            </h2>
            <div className="mt-4">
              {hub?.methodology?.length ? (
                <StatsRichText value={hub.methodology} />
              ) : (
                <p className="leading-relaxed text-near-black/85">
                  Every figure comes from a named, published source and is reproduced exactly as that source states it. We do not
                  estimate or round. A person checks each figure against the original document before it is published.
                </p>
              )}
            </div>
          </section>

          <section aria-labelledby="corrections-heading" className="mt-12">
            <h2 id="corrections-heading" className="font-serif text-2xl font-semibold text-forest-green">
              Correction policy
            </h2>
            <div className="mt-4">
              {hub?.correctionPolicy?.length ? (
                <StatsRichText value={hub.correctionPolicy} />
              ) : (
                <p className="leading-relaxed text-near-black/85">
                  When a source revises a figure we publish the new one and keep the old one, marked as superseded. If we make an
                  error we correct it and say so on the page.
                </p>
              )}
            </div>
            <p className="mt-4 text-near-black/85">
              Report an error:{" "}
              <a href={`mailto:${email}`} className="font-semibold text-forest-green underline underline-offset-2">
                {email}
              </a>
            </p>
          </section>

          <section aria-labelledby="sources-heading" className="mt-12">
            <h2 id="sources-heading" className="font-serif text-2xl font-semibold text-forest-green">
              Sources and last-checked dates
            </h2>
            <p className="mt-3 text-near-black/75">
              Each source keeps its own copyright and licence. &ldquo;Last verified&rdquo; is the most recent day a person confirmed
              one of its figures against the original.
            </p>
            <div className="mt-5 overflow-x-auto rounded-xl border border-border-subtle bg-bright-cream" tabIndex={0} role="region" aria-label="Sources, scrollable table">
              <table className="w-full min-w-[640px] border-collapse text-left text-sm">
                <caption className="sr-only">Sources used, with licence, number of figures and when each was last checked</caption>
                <thead className="bg-pale-sage/60 text-xs tracking-wide text-near-black/80 uppercase">
                  <tr>
                    <th scope="col" className="px-4 py-3 font-semibold">Source</th>
                    <th scope="col" className="px-4 py-3 font-semibold">Licence</th>
                    <th scope="col" className="px-4 py-3 font-semibold">Figures</th>
                    <th scope="col" className="px-4 py-3 font-semibold">Checked</th>
                    <th scope="col" className="px-4 py-3 font-semibold">Last verified</th>
                  </tr>
                </thead>
                <tbody>
                  {sources.map(({ source, count, verified }) => (
                    <tr key={source.name} className="border-t border-sage-grey/30 align-top">
                      <th scope="row" className="px-4 py-3 font-medium">
                        {source.url ? (
                          <a href={source.url} rel="noopener" className="text-forest-green underline underline-offset-2">
                            {source.name}
                          </a>
                        ) : (
                          source.name
                        )}
                      </th>
                      <td className="px-4 py-3">{source.licence || "Not stated"}</td>
                      <td className="px-4 py-3 tabular-nums">{count}</td>
                      <td className="px-4 py-3">{FREQUENCY[source.checkFrequency ?? ""] ?? "By hand"}</td>
                      <td className="px-4 py-3 whitespace-nowrap">{formatDate(verified ?? source.lastChecked) || "Not yet recorded"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section aria-labelledby="cite-heading" className="mt-12">
            <h2 id="cite-heading" className="font-serif text-2xl font-semibold text-forest-green">
              How to cite
            </h2>
            <p className="mt-3 leading-relaxed text-near-black/85">
              {hub?.howToCite ||
                "Credit the original publisher of the figure first, then Sos Stays as the place you found it, with a link to the statistic's page."}
            </p>
            <p className="mt-4 text-near-black/85">
              The full set is available as{" "}
              <a href="/statistics.csv" className="font-semibold text-forest-green underline underline-offset-2">
                CSV
              </a>{" "}
              and{" "}
              <a href="/statistics.json" className="font-semibold text-forest-green underline underline-offset-2">
                JSON
              </a>
              . Back to{" "}
              <Link href={STATS_PATH} className="font-semibold text-forest-green underline underline-offset-2">
                all statistics
              </Link>
              .
            </p>
          </section>
        </div>
      </main>
    </>
  );
}
