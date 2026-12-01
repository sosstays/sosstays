import Link from "next/link";
import { SidebarPromoCard } from "@/components/SidebarPromoCard";
import { formatDate } from "@/lib/stats/format";
import { PLANNING_PATH, TRACKER_PATH, getTrackerData } from "@/lib/tracker/data";
import { asOfDate, sinceStart } from "@/lib/tracker/compute";

// Internal links into the Short-Term Letting Law Tracker from the rules
// hub, the statistics hub and host-facing blog posts. Renders nothing
// until the tracker's hub document is published, so it can sit on a page
// permanently and never point at a 404.
//
//   "sidebar": a compact card for blog sidebars
//   "band":    a full-width strip for the rules hub and the statistics hub
export async function TrackerPromo({ variant = "band" }: { variant?: "band" | "sidebar" }) {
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
