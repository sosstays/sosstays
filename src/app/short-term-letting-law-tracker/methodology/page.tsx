import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { buildMetadata, SITE_URL } from "@/sanity/metadata";
import { JsonLd, buildBreadcrumbSchema } from "@/sanity/jsonld";
import { HeroNav } from "@/components/HeroNav";
import { getGuestSiteNavLinks } from "@/lib/navLinks";
import { formatDate } from "@/lib/stats/format";
import { LastUpdated, StatsBreadcrumb, StatsRichText } from "@/components/stats/StatsChrome";
import { PLANNING_PATH, TRACKER_PATH, getTrackerData } from "@/lib/tracker/data";
import { asOfDate, trackerUpdated } from "@/lib/tracker/compute";
import { DATASET_URL, DATA_PUBLISHER } from "@/lib/tracker/graphics";
import { NotAdvice } from "@/components/tracker/TrackerParts";

export const revalidate = 60;

const PATH = `${TRACKER_PATH}/methodology`;

export async function generateMetadata(): Promise<Metadata> {
  const { hub } = await getTrackerData();
  if (!hub?.title) return {};
  return buildMetadata(
    {
      title: "Methodology: Short-Term Letting Law Tracker | Sos Stays",
      description:
        "How the Sos Stays Short-Term Letting Law Tracker counts planning applications: the data source, matching rules, known gaps, provisional figures and corrections.",
      noIndex: hub.seo?.noIndex,
    },
    PATH
  );
}

// The rules as published. Kept in step with scripts/tracker/rules.mjs: if
// the rules change, this list and the "changed on" note change with them.
const COUNTED_STRAIGHT_AWAY = ["short-term let, letting or rental (with or without the hyphen)", "Airbnb, in its common spellings", "short-term tourist, holiday, guest or visitor accommodation"];
const CHECKED_FIRST = ["holiday let, holiday home, holiday cottage, holiday accommodation", "tourist or visitor accommodation", "self-catering", "short stay", "guest accommodation"];
const SENT_TO_REVIEW = [
  "the description rules short-term letting out (\"not proposed for short-term letting\")",
  "the change runs the other way, from a short-term let back to a home",
  "the application is to build new units, cabins or pods, not to change an existing property",
  "it concerns student accommodation, a hotel, a hostel or a campsite",
  "the description appears to name a person or company",
];

export default async function TrackerMethodologyPage() {
  const [data, navLinks] = await Promise.all([getTrackerData(), getGuestSiteNavLinks()]);
  const { hub } = data;
  if (!hub?.title) notFound();
  const email = hub.correctionsEmail || "info@sosstays.com";
  const coverage = [...data.coverage].sort((a, b) => a.authority.localeCompare(b.authority));

  return (
    <>
      <JsonLd
        data={buildBreadcrumbSchema([
          { name: "Home", url: SITE_URL },
          { name: "Short-Term Letting Law Tracker", url: `${SITE_URL}${TRACKER_PATH}` },
          { name: "Methodology", url: `${SITE_URL}${PATH}` },
        ])}
      />
      <HeroNav links={navLinks} ctaHref="/landlords" ctaLabel="For property owners" sticky />
      <main className="bg-cream font-sans text-near-black">
        <div className="mx-auto max-w-4xl px-4 pt-10 pb-16 sm:px-8">
          <StatsBreadcrumb items={[{ name: "Home", href: "/" }, { name: "Short-Term Letting Law Tracker", href: TRACKER_PATH }, { name: "Methodology" }]} />
          <h1 className="mt-6 font-serif text-4xl leading-[1.08] font-semibold tracking-tight text-forest-green sm:text-5xl">How the Law Tracker works</h1>
          <p className="mt-5 text-xl leading-relaxed font-medium text-near-black">
            The tracker&apos;s planning figures are a Sos Stays count of applications in the {DATA_PUBLISHER}&apos;s National Planning Applications dataset whose
            description mentions short-term letting. They are not official statistics.
          </p>
          <LastUpdated date={trackerUpdated(data)} className="mt-3 text-sm text-near-black/65" />
          <NotAdvice className="mt-3" />

          <section aria-labelledby="sources-heading" className="mt-12">
            <h2 id="sources-heading" className="font-serif text-3xl font-semibold text-forest-green">
              Sources
            </h2>
            <div className="mt-4">
              <StatsRichText value={hub.methodology} />
            </div>
            <p className="mt-4 text-near-black/85">
              Dataset:{" "}
              <a href={DATASET_URL} rel="noopener" className="text-forest-green underline underline-offset-2">
                National Planning Applications
              </a>
              , {DATA_PUBLISHER}. The tracker last read it as edited on {formatDate(asOfDate(data))}.
            </p>
          </section>

          <section aria-labelledby="rules-heading" className="mt-12">
            <h2 id="rules-heading" className="font-serif text-3xl font-semibold text-forest-green">
              Matching rules
            </h2>
            <p className="mt-4 text-near-black/85">
              Applications are counted from {formatDate(data.startDate)}, {data.startLabel} (
              <a href={data.startSourceUrl} rel="noopener" className="text-forest-green underline underline-offset-2">
                source
              </a>
              ).
            </p>
            <h3 className="mt-6 font-serif text-xl font-semibold text-forest-green">Counted straight away, as provisional</h3>
            <p className="mt-2 text-near-black/85">A description that mentions a change of use or a retention, together with one of:</p>
            <ul className="mt-2 list-disc space-y-1 pl-6 text-near-black/85">
              {COUNTED_STRAIGHT_AWAY.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
            <h3 className="mt-6 font-serif text-xl font-semibold text-forest-green">Checked by a person before being counted</h3>
            <p className="mt-2 text-near-black/85">Looser wording, with a change of use, retention or conversion:</p>
            <ul className="mt-2 list-disc space-y-1 pl-6 text-near-black/85">
              {CHECKED_FIRST.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
            <p className="mt-4 text-near-black/85">An otherwise clear match is also held for checking when:</p>
            <ul className="mt-2 list-disc space-y-1 pl-6 text-near-black/85">
              {SENT_TO_REVIEW.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
            <p className="mt-4 text-near-black/85">
              Grant and refusal rates are shown only once at least {data.minDecidedForRates} applications have been decided. A county has its own page once it has at
              least {data.minForCountyPage} counted applications.
            </p>
          </section>

          <section aria-labelledby="gaps-heading" className="mt-12">
            <h2 id="gaps-heading" className="font-serif text-3xl font-semibold text-forest-green">
              Known gaps
            </h2>
            <div className="mt-4">
              <StatsRichText value={hub.knownGaps} />
            </div>
          </section>

          {coverage.length > 0 && (
            <section aria-labelledby="coverage-heading" className="mt-12">
              <h2 id="coverage-heading" className="font-serif text-3xl font-semibold text-forest-green">
                How current each planning authority is
              </h2>
              <p className="mt-3 text-near-black/75">The date of the newest application each authority has in the national dataset, as of {formatDate(asOfDate(data))}.</p>
              <div className="mt-5 overflow-x-auto rounded-xl border border-border-subtle bg-bright-cream" tabIndex={0} role="region" aria-label="Coverage by planning authority, scrollable table">
                <table className="w-full min-w-[480px] border-collapse text-left text-sm">
                  <caption className="sr-only">Newest application in the national dataset for each planning authority</caption>
                  <thead className="bg-pale-sage/60 text-xs tracking-wide text-near-black/80 uppercase">
                    <tr>
                      <th scope="col" className="px-4 py-3 font-semibold">Planning authority</th>
                      <th scope="col" className="px-4 py-3 font-semibold">Newest application received</th>
                      <th scope="col" className="px-4 py-3 font-semibold">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {coverage.map((row) => (
                      <tr key={row.authority} className="border-t border-sage-grey/30">
                        <th scope="row" className="px-4 py-2.5 font-medium">{row.authority}</th>
                        <td className="px-4 py-2.5">{row.latestReceived ? formatDate(row.latestReceived) : "None recorded"}</td>
                        <td className="px-4 py-2.5">{row.stale ? <span className="font-semibold text-maroon">Not current</span> : "Current"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          <section aria-labelledby="corrections-heading" className="mt-12">
            <h2 id="corrections-heading" className="font-serif text-3xl font-semibold text-forest-green">
              Corrections
            </h2>
            <div className="mt-4">
              <StatsRichText value={hub.correctionPolicy} />
            </div>
            <p className="mt-4 text-near-black/85">
              Report an error:{" "}
              <a href={`mailto:${email}`} className="font-semibold text-forest-green underline underline-offset-2">
                {email}
              </a>
            </p>
          </section>

          <section aria-labelledby="licence-heading" className="mt-12">
            <h2 id="licence-heading" className="font-serif text-3xl font-semibold text-forest-green">
              Licence and attribution
            </h2>
            <p className="mt-4 leading-relaxed text-near-black/85">
              Contains Irish Public Sector Data ({DATA_PUBLISHER}) licensed under a{" "}
              <a href="https://creativecommons.org/licenses/by/4.0/" rel="noopener license" className="text-forest-green underline underline-offset-2">
                Creative Commons Attribution 4.0 International (CC BY 4.0)
              </a>{" "}
              licence. Legislative information is from the Irish Statute Book and the Houses of the Oireachtas, under the Oireachtas (Open Data) PSI Licence. Our counts
              and charts may be reused with a credit to Sos Stays and to the Department as the source of the data.
            </p>
            <p className="mt-4 text-near-black/85">
              <Link href={PLANNING_PATH} className="font-semibold text-forest-green underline underline-offset-2">
                Planning applications tracker
              </Link>{" "}
              ·{" "}
              <Link href={`${TRACKER_PATH}/timeline`} className="font-semibold text-forest-green underline underline-offset-2">
                Timeline
              </Link>
            </p>
          </section>
        </div>
      </main>
    </>
  );
}
