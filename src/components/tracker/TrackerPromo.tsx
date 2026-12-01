import Link from "next/link";
import { SidebarPromoCard } from "@/components/SidebarPromoCard";
import { formatDate } from "@/lib/stats/format";
import { PLANNING_PATH, TRACKER_PATH, getTrackerData } from "@/lib/tracker/data";
import { asOfDate, sinceStart } from "@/lib/tracker/compute";
import { GRAPHIC_IDS, buildTrackerGraphic } from "@/lib/tracker/graphics";
import { StatTile } from "@/components/stats/StatTile";
import { CountMethod } from "./TrackerParts";

// Internal links into the Short-Term Letting Law Tracker from the rules
// hub, the statistics hub and host-facing blog posts. Renders nothing
// until the tracker's hub document is published, so it can sit on a page
// permanently and never point at a 404.
//
//   "sidebar": a compact card for blog sidebars
//   "band":    a full-width strip for the rules hub
//   "preview": a section of live tracker figures for the statistics hub
//              (falls back to the band while there are no counted
//              applications to show)
export async function TrackerPromo({ variant = "band" }: { variant?: "band" | "sidebar" | "preview" }) {
  let data;
  try {
    data = await getTrackerData();
  } catch {
    return null;
  }
  if (!data.hub?.title) return null;
  const apps = sinceStart(data);

  if (variant === "sidebar") {
    return (
      <SidebarPromoCard
        heading="Short-term letting law tracker"
        text="Where the rules stand today, key dates and planning applications, with sources."
        primaryHref={TRACKER_PATH}
        primaryLabel="Open the tracker"
      />
    );
  }

  const tiles = variant === "preview" && apps.length > 0 ? GRAPHIC_IDS.map((id) => buildTrackerGraphic(id, data)).filter((g) => g !== null) : [];
  if (tiles.length > 0) {
    return (
      <section id="planning-applications-tracker" aria-labelledby="tracker-preview-heading" className="scroll-mt-24 border-t border-sage-grey/40 bg-bright-cream">
        <div className="mx-auto max-w-7xl px-4 py-14 sm:px-8">
          <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-3">
            <div className="max-w-2xl">
              <h2 id="tracker-preview-heading" className="font-serif text-3xl font-semibold text-forest-green">
                Planning applications for short-term letting
              </h2>
              <p className="mt-2 text-near-black/75">
                Live figures from our Short-Term Letting Law Tracker, updated weekly from public planning data. Provisional, and counted by us: not official
                statistics.
              </p>
            </div>
            <Link href={PLANNING_PATH} className="inline-flex min-h-11 items-center text-sm font-semibold text-forest-green underline underline-offset-2 hover:text-deep-forest">
              Open the planning applications tracker
            </Link>
          </div>
          <ul className="mt-7 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {tiles.map((tile) => (
              <StatTile key={tile.slug} stat={tile} href={PLANNING_PATH} sourceText={`Sos Stays calculation, provisional, as of ${formatDate(asOfDate(data))}`} />
            ))}
          </ul>
          <CountMethod data={data} className="mt-4 max-w-4xl" />
          <p className="mt-4">
            <Link href={TRACKER_PATH} className="font-semibold text-forest-green underline underline-offset-2">
              Short-Term Letting Law Tracker: where the rules stand, key dates and the legal timeline
            </Link>
          </p>
        </div>
      </section>
    );
  }

  return (
    <section aria-labelledby="tracker-promo-heading" className="bg-deep-forest px-8 py-14 text-cream sm:px-14">
      <div className="mx-auto flex max-w-6xl flex-col gap-6 md:flex-row md:items-center md:justify-between">
        <div className="max-w-2xl">
          <h2 id="tracker-promo-heading" className="font-serif text-3xl font-semibold">
            Short-Term Letting Law Tracker
          </h2>
          <p className="mt-2 text-cream/85">
            Where Ireland&apos;s short-term letting rules stand today, every legal milestone with its source
            {apps.length > 0 ? (
              <>
                , and {apps.length.toLocaleString("en-IE")} planning applications for short-term letting counted since {formatDate(data.startDate)} (Sos Stays
                calculation, as of {formatDate(asOfDate(data))}).
              </>
            ) : (
              "."
            )}
          </p>
        </div>
        <div className="flex shrink-0 flex-wrap gap-3">
          <Link
            href={TRACKER_PATH}
            className="inline-flex min-h-11 items-center rounded-full bg-cream px-5 text-sm font-semibold text-deep-forest hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cream"
          >
            Open the law tracker
          </Link>
          {apps.length > 0 && (
            <Link
              href={PLANNING_PATH}
              className="inline-flex min-h-11 items-center rounded-full border border-cream/50 px-5 text-sm font-semibold text-cream hover:bg-cream hover:text-deep-forest focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cream"
            >
              Planning applications
            </Link>
          )}
        </div>
      </div>
    </section>
  );
}
