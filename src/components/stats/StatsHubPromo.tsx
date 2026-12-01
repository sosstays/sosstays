import Link from "next/link";
import { featuredStats, getStatsData } from "@/lib/stats/data";
import { STATS_PATH } from "@/lib/stats/format";
import { SidebarPromoCard } from "@/components/SidebarPromoCard";
import { StatTile } from "./StatTile";

// Internal links into the statistics hub from the host pages and the blog.
// Renders nothing until the hub has published figures, so it can sit on a
// page permanently and never point at a 404.
//
//   "section": three headline figures and a link, for /landlords and /pricing
//   "sidebar": a compact card, for the blog's sidebars
export async function StatsHubPromo({ variant = "section" }: { variant?: "section" | "sidebar" }) {
  let stats;
  try {
    stats = featuredStats(await getStatsData(), 3);
  } catch {
    return null;
  }
  if (stats.length === 0) return null;

  if (variant === "sidebar") {
    return (
      <SidebarPromoCard
        heading="Irish short-let statistics"
        text="Sourced facts and figures on short-term lets in Ireland, free to quote."
        primaryHref={STATS_PATH}
        primaryLabel="See the figures"
      />
    );
  }

  return (
    <section aria-labelledby="stats-promo-heading" className="bg-pale-sage/40 px-8 py-20 sm:px-14 sm:py-24">
      <div className="mx-auto max-w-6xl">
        <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-3">
          <div className="max-w-2xl">
            <h2 id="stats-promo-heading" className="font-serif text-3xl font-semibold text-forest-green">
              The Irish short-let market in figures
            </h2>
            <p className="mt-2 text-near-black/75">Published figures with their sources. Nothing estimated, nothing rounded.</p>
          </div>
          <Link
            href={STATS_PATH}
            className="inline-flex min-h-11 items-center text-sm font-semibold text-forest-green underline underline-offset-2 hover:text-deep-forest"
          >
            All Irish short-term rental statistics
          </Link>
        </div>
        <ul className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {stats.map((stat) => (
            <StatTile key={stat.slug} stat={stat} />
          ))}
        </ul>
      </div>
    </section>
  );
}
