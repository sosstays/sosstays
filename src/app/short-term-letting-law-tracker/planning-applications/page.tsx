import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { buildMetadata, SITE_URL } from "@/sanity/metadata";
import { JsonLd, buildBreadcrumbSchema, buildTrackerDatasetSchema } from "@/sanity/jsonld";
import { HeroNav } from "@/components/HeroNav";
import { getGuestSiteNavLinks } from "@/lib/navLinks";
import { formatDate } from "@/lib/stats/format";
import { StatGraphic } from "@/components/stats/StatGraphic";
import { SharePanel } from "@/components/stats/SharePanel";
import { LastUpdated, StatsBreadcrumb } from "@/components/stats/StatsChrome";
import { PLANNING_PATH, TRACKER_PATH, getTrackerData } from "@/lib/tracker/data";
import { asOfDate, byAuthority, byCounty, countiesWithPages, grantRate, sinceStart, summarise, trackerUpdated } from "@/lib/tracker/compute";
import { buildTrackerGraphic, trackerShareLinks, type GraphicId } from "@/lib/tracker/graphics";
import { ApplicationsTable } from "@/components/tracker/ApplicationsTable";
import { BreakdownTable, CountMethod, CountyGrid, NotAdvice, StaleNotice, TotalsStrip, toRows } from "@/components/tracker/TrackerParts";

export const revalidate = 60;

export async function generateMetadata(): Promise<Metadata> {
  const data = await getTrackerData();
  const apps = sinceStart(data);
  if (!data.hub?.title || apps.length === 0) return {};
  return buildMetadata(
    {
      title: "Short-Term Letting Planning Applications Tracker Ireland | Sos Stays",
      description: `${apps.length.toLocaleString("en-IE")} planning applications for short-term letting received by Irish councils since ${formatDate(data.startDate)}, as of ${formatDate(asOfDate(data))}. A Sos Stays count of public planning data, updated weekly.`,
      noIndex: data.hub.seo?.noIndex,
    },
    PLANNING_PATH
  );
}

function Chart({ id, data }: { id: GraphicId; data: Awaited<ReturnType<typeof getTrackerData>> }) {
  const graphic = buildTrackerGraphic(id, data);
  if (!graphic) return null;
  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
      <StatGraphic stat={graphic} />
      <SharePanel stat={graphic} custom={trackerShareLinks(id, graphic, data)} />
    </div>
  );
}

export default async function PlanningApplicationsPage() {
  const [data, navLinks] = await Promise.all([getTrackerData(), getGuestSiteNavLinks()]);
  const apps = sinceStart(data);
  // No counted applications yet: no page (and nothing links here).
  if (!data.hub?.title || apps.length === 0) notFound();

  const asOf = asOfDate(data);
  const summary = summarise(apps);
  const rate = grantRate(summary, data.minDecidedForRates);
  const counties = byCounty(apps);
  const authorities = byAuthority(apps);
  const countyPages = new Set(countiesWithPages(data).map((row) => row.slug));
  const url = `${SITE_URL}${PLANNING_PATH}`;
  const n = (value: number) => value.toLocaleString("en-IE");

  return (
    <>
      <JsonLd
        data={buildTrackerDatasetSchema({
          name: "Planning applications for short-term letting in Ireland",
          description: `A weekly-updated count and list of planning applications to change a property to short-term letting, or to retain that use, received by Irish planning authorities since ${formatDate(data.startDate)}. Compiled by Sos Stays by keyword matching in the Department of Housing, Local Government and Heritage's National Planning Applications dataset. Not an official statistic.`,
          url,
          startDate: data.startDate,
          asOf,
          dateModified: trackerUpdated(data),
          count: summary.received,
        })}
      />
      <JsonLd
        data={buildBreadcrumbSchema([
          { name: "Home", url: SITE_URL },
          { name: "Short-Term Letting Law Tracker", url: `${SITE_URL}${TRACKER_PATH}` },
          { name: "Planning applications", url },
        ])}
      />
      <HeroNav links={navLinks} ctaHref="/landlords" ctaLabel="For property owners" sticky />

      <main className="bg-cream font-sans text-near-black">
        <div className="mx-auto max-w-7xl px-4 pt-10 pb-16 sm:px-8">
          <StatsBreadcrumb items={[{ name: "Home", href: "/" }, { name: "Short-Term Letting Law Tracker", href: TRACKER_PATH }, { name: "Planning applications" }]} />

          <header className="mt-6 max-w-4xl">
            <h1 className="font-serif text-4xl leading-[1.08] font-semibold tracking-tight text-forest-green sm:text-5xl">
              Planning applications for short-term letting in Ireland
            </h1>
            {/* Answer first: the figure, its date and where it comes from. */}
            <p className="mt-5 text-xl leading-relaxed font-medium text-near-black">
              Irish planning authorities received {n(summary.received)} planning applications to change a property to short-term letting, or to retain that use, between{" "}
              {formatDate(data.startDate)} and {formatDate(asOf)}, by a Sos Stays count of the Department of Housing, Local Government and Heritage&apos;s National
              Planning Applications data. Of those, {n(summary.granted)} have been granted and {n(summary.refused)} refused so far.
            </p>
            <LastUpdated date={trackerUpdated(data)} className="mt-3 text-sm text-near-black/65" />
            <CountMethod data={data} className="mt-4" />
            <NotAdvice className="mt-3" />
          </header>

          <section aria-labelledby="totals-heading" className="mt-10">
            <h2 id="totals-heading" className="font-serif text-3xl font-semibold text-forest-green">
              Totals since {formatDate(data.startDate)}
            </h2>
            <div className="mt-6">
              <TotalsStrip summary={summary} />
            </div>
            <p className="mt-4 max-w-3xl text-near-black/85">
              {rate ? (
                <>
                  <span className="font-semibold">{rate.display} of decided applications were granted</span> ({n(summary.granted)} of {n(summary.decided)}). Sos Stays
                  calculation; applications still pending, withdrawn or invalid are left out.
                </>
              ) : (
                <>
                  We do not give a grant or refusal rate yet. Only {n(summary.decided)} of these applications have been decided, and we show a rate once at least{" "}
                  {data.minDecidedForRates} have.
                </>
              )}
            </p>
            <div className="mt-6">
              <StaleNotice data={data} />
            </div>
          </section>

          <section aria-labelledby="trend-heading" className="mt-14">
            <h2 id="trend-heading" className="font-serif text-3xl font-semibold text-forest-green">
              Applications received each week
            </h2>
            <p className="mt-2 max-w-3xl text-near-black/75">
              The last 26 complete weeks, including the weeks before {formatDate(data.startDate)}. Recent weeks can rise as planning authorities add records.
            </p>
            <div className="mt-6">
              <Chart id="weekly-trend" data={data} />
            </div>
          </section>

          <section aria-labelledby="county-heading" className="mt-14">
            <h2 id="county-heading" className="font-serif text-3xl font-semibold text-forest-green">
              By county
            </h2>
            <div className="mt-6 grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,420px)_minmax(0,1fr)]">
              <CountyGrid rows={counties} linkCounties={countyPages} />
              <BreakdownTable rows={counties} caption="Short-term letting planning applications by county" nameHeading="County" linkCounties={countyPages} />
            </div>
            <div className="mt-8">
              <Chart id="by-county" data={data} />
            </div>
          </section>

          <section aria-labelledby="authority-heading" className="mt-14">
            <h2 id="authority-heading" className="font-serif text-3xl font-semibold text-forest-green">
              By planning authority
            </h2>
            <div className="mt-6">
              <BreakdownTable rows={authorities} caption="Short-term letting planning applications by planning authority" nameHeading="Planning authority" />
            </div>
          </section>

          {summary.decided > 0 && (
            <section aria-labelledby="outcomes-heading" className="mt-14">
              <h2 id="outcomes-heading" className="font-serif text-3xl font-semibold text-forest-green">
                Granted and refused
              </h2>
              <div className="mt-6">
                <Chart id="outcomes" data={data} />
              </div>
            </section>
          )}

          <section id="applications" aria-labelledby="applications-heading" className="mt-14 scroll-mt-24">
            <h2 id="applications-heading" className="font-serif text-3xl font-semibold text-forest-green">
              Every application counted
            </h2>
            <p className="mt-2 max-w-3xl text-near-black/75">
              Each reference links to the planning authority&apos;s own file. We do not hold or show applicants&apos; names or addresses. Download the list as{" "}
              <a href={`${PLANNING_PATH}.csv`} className="font-semibold text-forest-green underline underline-offset-2">
                CSV
              </a>{" "}
              or{" "}
              <a href={`${PLANNING_PATH}.json`} className="font-semibold text-forest-green underline underline-offset-2">
                JSON
              </a>
              .
            </p>
            <div className="mt-6">
              <ApplicationsTable rows={toRows(apps)} />
            </div>
          </section>

          <p className="mt-12 text-sm text-near-black/70">
            Contains Irish Public Sector Data (Department of Housing, Local Government and Heritage) licensed under a Creative Commons Attribution 4.0 International (CC
            BY 4.0) licence.{" "}
            <Link href={`${TRACKER_PATH}/methodology`} className="text-forest-green underline underline-offset-2">
              Methodology, known gaps and corrections
            </Link>
            .
          </p>
        </div>
      </main>
    </>
  );
}
