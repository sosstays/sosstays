import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { buildMetadata, SITE_URL } from "@/sanity/metadata";
import { JsonLd, buildBreadcrumbSchema } from "@/sanity/jsonld";
import { HeroNav } from "@/components/HeroNav";
import { getGuestSiteNavLinks } from "@/lib/navLinks";
import { formatDate } from "@/lib/stats/format";
import { LastUpdated, StatsBreadcrumb } from "@/components/stats/StatsChrome";
import { TRACKER_PATH, getTrackerData } from "@/lib/tracker/data";
import { NotAdvice, Timeline } from "@/components/tracker/TrackerParts";

export const revalidate = 60;

const PATH = `${TRACKER_PATH}/timeline`;

export async function generateMetadata(): Promise<Metadata> {
  const data = await getTrackerData();
  if (!data.hub?.title || data.milestones.length === 0) return {};
  return buildMetadata(
    {
      title: "Short-Term Letting Law Timeline Ireland | Sos Stays",
      description: "Every legal milestone in Ireland's short-term letting rules: the Act, the regulations, planning policy and the register, each with its date and source.",
      noIndex: data.hub.seo?.noIndex,
    },
    PATH
  );
}

export default async function TrackerTimelinePage() {
  const [data, navLinks] = await Promise.all([getTrackerData(), getGuestSiteNavLinks()]);
  if (!data.hub?.title || data.milestones.length === 0) notFound();

  const today = new Date().toISOString().slice(0, 10);
  const past = data.milestones.filter((m) => m.date <= today);
  const upcoming = data.milestones.filter((m) => m.date > today).reverse();
  const latest = past[0];
  const updated = data.milestones.map((m) => m._updatedAt).filter((d): d is string => Boolean(d)).sort().at(-1) ?? data.hub._updatedAt;

  return (
    <>
      <JsonLd
        data={buildBreadcrumbSchema([
          { name: "Home", url: SITE_URL },
          { name: "Short-Term Letting Law Tracker", url: `${SITE_URL}${TRACKER_PATH}` },
          { name: "Timeline", url: `${SITE_URL}${PATH}` },
        ])}
      />
      <HeroNav links={navLinks} ctaHref="/landlords" ctaLabel="For property owners" sticky />
      <main className="bg-cream font-sans text-near-black">
        <div className="mx-auto max-w-4xl px-4 pt-10 pb-16 sm:px-8">
          <StatsBreadcrumb items={[{ name: "Home", href: "/" }, { name: "Short-Term Letting Law Tracker", href: TRACKER_PATH }, { name: "Timeline" }]} />
          <h1 className="mt-6 font-serif text-4xl leading-[1.08] font-semibold tracking-tight text-forest-green sm:text-5xl">
            Timeline of Ireland&apos;s short-term letting law
          </h1>
          {latest && (
            <p className="mt-5 text-xl leading-relaxed font-medium text-near-black">
              The most recent change was on {formatDate(latest.date)}: {latest.title.charAt(0).toLowerCase() + latest.title.slice(1)}, according to {latest.sourceName}
              {latest.confirmed ? "" : " (reported, not yet confirmed)"}.
            </p>
          )}
          <LastUpdated date={updated} className="mt-3 text-sm text-near-black/65" />
          <NotAdvice className="mt-3" />

          {upcoming.length > 0 && (
            <section aria-labelledby="upcoming-heading" className="mt-12">
              <h2 id="upcoming-heading" className="font-serif text-3xl font-semibold text-forest-green">
                Dates coming up
              </h2>
              <div className="mt-7">
                <Timeline milestones={upcoming} today={today} />
              </div>
            </section>
          )}

          <section aria-labelledby="past-heading" className="mt-12">
            <h2 id="past-heading" className="font-serif text-3xl font-semibold text-forest-green">
              What has happened so far
            </h2>
            <div className="mt-7">
              <Timeline milestones={past} today={today} />
            </div>
          </section>

          <p className="mt-12 text-sm text-near-black/70">
            Dates and statuses are taken from the official sources linked beside each entry. Where a date is reported but not confirmed, or official sources disagree,
            the entry says so.{" "}
            <Link href={`${TRACKER_PATH}/methodology`} className="text-forest-green underline underline-offset-2">
              Methodology and corrections
            </Link>
            .
          </p>
        </div>
      </main>
    </>
  );
}
