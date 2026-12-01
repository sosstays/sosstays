import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { buildMetadata, SITE_URL } from "@/sanity/metadata";
import { JsonLd, buildBreadcrumbSchema, buildTrackerDatasetSchema } from "@/sanity/jsonld";
import { HeroNav } from "@/components/HeroNav";
import { getGuestSiteNavLinks } from "@/lib/navLinks";
import { formatDate } from "@/lib/stats/format";
import { LastUpdated, StatsBreadcrumb } from "@/components/stats/StatsChrome";
import { PLANNING_PATH, TRACKER_PATH, getTrackerData } from "@/lib/tracker/data";
import { asOfDate, byAuthority, countiesWithPages, grantRate, sinceStart, summarise, trackerUpdated } from "@/lib/tracker/compute";
import { ApplicationsTable } from "@/components/tracker/ApplicationsTable";
import { BreakdownTable, CountMethod, NotAdvice, StaleNotice, TotalsStrip, toRows } from "@/components/tracker/TrackerParts";

export const revalidate = 60;

// County pages come and go with the data: a county has one only while it
// has enough counted applications (the threshold is on the Law Tracker Hub
// document). Each is rendered on first request and cached.
export async function generateStaticParams() {
  return [];
}

type Props = { params: Promise<{ county: string }> };

async function load(slug: string) {
  const data = await getTrackerData();
  if (!data.hub?.title) return null;
  const row = countiesWithPages(data).find((r) => r.slug === slug);
  if (!row) return null;
  const apps = sinceStart(data).filter((a) => a.county === row.name);
  return { data, county: row.name, apps };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { county: slug } = await params;
  const found = await load(slug);
  if (!found) return {};
  const { data, county, apps } = found;
  return buildMetadata(
    {
      title: `Short-Term Letting Planning Applications in ${county} | Sos Stays`,
      description: `${apps.length} planning applications for short-term letting received in County ${county} since ${formatDate(data.startDate)}, as of ${formatDate(asOfDate(data))}. A Sos Stays count of public planning data.`,
      noIndex: data.hub?.seo?.noIndex,
    },
    `${PLANNING_PATH}/${slug}`
  );
}

export default async function CountyPlanningPage({ params }: Props) {
  const { county: slug } = await params;
  const [found, navLinks] = await Promise.all([load(slug), getGuestSiteNavLinks()]);
  if (!found) notFound();
  const { data, county, apps } = found;

  const asOf = asOfDate(data);
  const summary = summarise(apps);
  const rate = grantRate(summary, data.minDecidedForRates);
  const authorities = byAuthority(apps);
  const others = countiesWithPages(data).filter((row) => row.slug !== slug);
  const url = `${SITE_URL}${PLANNING_PATH}/${slug}`;
  const countyData = { ...data, coverage: data.coverage.filter((row) => row.county === county) };

  return (
    <>
      <JsonLd
        data={buildTrackerDatasetSchema({
          name: `Planning applications for short-term letting in County ${county}`,
          description: `Planning applications to change a property to short-term letting, or to retain that use, received in County ${county} since ${formatDate(data.startDate)}. Compiled by Sos Stays by keyword matching in the Department of Housing, Local Government and Heritage's National Planning Applications dataset. Not an official statistic.`,
          url,
          startDate: data.startDate,
          asOf,
          dateModified: trackerUpdated(data),
          county,
          count: summary.received,
        })}
      />
      <JsonLd
        data={buildBreadcrumbSchema([
          { name: "Home", url: SITE_URL },
          { name: "Short-Term Letting Law Tracker", url: `${SITE_URL}${TRACKER_PATH}` },
          { name: "Planning applications", url: `${SITE_URL}${PLANNING_PATH}` },
          { name: county, url },
        ])}
      />
      <HeroNav links={navLinks} ctaHref="/landlords" ctaLabel="For property owners" sticky />

      <main className="bg-cream font-sans text-near-black">
        <div className="mx-auto max-w-7xl px-4 pt-10 pb-16 sm:px-8">
          <StatsBreadcrumb
            items={[
              { name: "Home", href: "/" },
              { name: "Short-Term Letting Law Tracker", href: TRACKER_PATH },
              { name: "Planning applications", href: PLANNING_PATH },
              { name: county },
            ]}
          />
          <header className="mt-6 max-w-4xl">
            <h1 className="font-serif text-4xl leading-[1.08] font-semibold tracking-tight text-forest-green sm:text-5xl">
              Short-term letting planning applications in {county}
            </h1>
            <p className="mt-5 text-xl leading-relaxed font-medium text-near-black">
              {authorities.length === 1 ? authorities[0].name : `Planning authorities in County ${county}`} received {summary.received} planning{" "}
              {summary.received === 1 ? "application" : "applications"} to change a property to short-term letting, or to retain that use, between{" "}
              {formatDate(data.startDate)} and {formatDate(asOf)}, by a Sos Stays count of the Department of Housing, Local Government and Heritage&apos;s National
              Planning Applications data.
            </p>
            <LastUpdated date={trackerUpdated(data)} className="mt-3 text-sm text-near-black/65" />
            <CountMethod data={data} className="mt-4" />
            <NotAdvice className="mt-3" />
          </header>

          <section aria-labelledby="totals-heading" className="mt-10">
            <h2 id="totals-heading" className="font-serif text-3xl font-semibold text-forest-green">
              Totals for {county}
            </h2>
            <div className="mt-6">
              <TotalsStrip summary={summary} />
            </div>
            <p className="mt-4 max-w-3xl text-near-black/85">
              {rate ? (
                <>
                  <span className="font-semibold">{rate.display} of decided applications were granted</span> ({summary.granted} of {summary.decided}). Sos Stays
                  calculation.
                </>
              ) : (
                <>
                  We do not give a grant or refusal rate for {county}: {summary.decided} of these applications {summary.decided === 1 ? "has" : "have"} been decided,
                  and we show a rate once at least {data.minDecidedForRates} have.
                </>
              )}
            </p>
            <div className="mt-6">
              <StaleNotice data={countyData} />
            </div>
          </section>

          {authorities.length > 1 && (
            <section aria-labelledby="authority-heading" className="mt-14">
              <h2 id="authority-heading" className="font-serif text-3xl font-semibold text-forest-green">
                By planning authority
              </h2>
              <div className="mt-6">
                <BreakdownTable rows={authorities} caption={`Short-term letting planning applications in ${county} by planning authority`} nameHeading="Planning authority" />
              </div>
            </section>
          )}

          <section aria-labelledby="applications-heading" className="mt-14">
            <h2 id="applications-heading" className="font-serif text-3xl font-semibold text-forest-green">
              Applications in {county}
            </h2>
            <p className="mt-2 max-w-3xl text-near-black/75">
              Each reference links to the planning authority&apos;s own file. We do not hold or show applicants&apos; names or addresses.
            </p>
            <div className="mt-6">
              <ApplicationsTable rows={toRows(apps)} showCounty={false} />
            </div>
          </section>

          <nav aria-labelledby="other-counties" className="mt-14 border-t border-sage-grey/40 pt-8">
            <h2 id="other-counties" className="font-serif text-2xl font-semibold text-forest-green">
              Other counties
            </h2>
            <ul className="mt-4 flex flex-wrap gap-2">
              {others.map((row) => (
                <li key={row.slug}>
                  <Link
                    href={`${PLANNING_PATH}/${row.slug}`}
                    className="inline-flex min-h-11 items-center rounded-full border border-sage-grey/60 px-4 text-sm font-medium text-forest-green hover:border-forest-green"
                  >
                    {row.name} ({row.received})
                  </Link>
                </li>
              ))}
              <li>
                <Link href={PLANNING_PATH} className="inline-flex min-h-11 items-center rounded-full bg-forest-green px-4 text-sm font-semibold text-cream hover:bg-deep-forest">
                  All of Ireland
                </Link>
              </li>
            </ul>
          </nav>
        </div>
      </main>
    </>
  );
}
