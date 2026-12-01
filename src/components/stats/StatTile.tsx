import Link from "next/link";
import type { Stat } from "@/lib/stats/types";
import { renderMiniChart } from "@/lib/stats/svg";
import { formatSourceDate, sourceLabel, statPath } from "@/lib/stats/format";
import { StatMotion } from "./StatMotion";

// Worded values ("3 of 3", "one in five", dates) wrap badly at the largest
// size in a narrow tile, so anything with a space steps down.
const valueClass = (value: string) =>
  /\s/.test(value) ? "text-3xl sm:text-4xl" : value.length <= 7 ? "text-5xl sm:text-6xl" : value.length <= 11 ? "text-4xl sm:text-5xl" : "text-3xl sm:text-4xl";

// One headline figure: the number (counting up), a small animated chart,
// what it measures, and the source with its date. The whole tile links to
// the statistic's own page. `tone="dark"` is the hero version on the green
// band; "light" is the card used in category sections and related lists.
export function StatTile({
  stat,
  tone = "light",
  headingLevel = "h3",
  href,
  sourceText,
}: {
  stat: Stat;
  tone?: "light" | "dark";
  headingLevel?: "h2" | "h3";
  /** Where the tile links. Defaults to the statistic's own page. */
  href?: string;
  /** Replaces the "Source: name, date" line (used by the law tracker). */
  sourceText?: string;
}) {
  const dark = tone === "dark";
  const Heading = headingLevel;
  // Long values need the full width of the tile; the small chart is
  // decoration, so it gives way.
  const chart = stat.value.length <= 9 ? renderMiniChart(stat, tone) : "";
  return (
    <StatMotion
      as="li"
      className={`group relative flex h-full flex-col rounded-2xl border p-6 transition-colors focus-within:outline-2 focus-within:outline-offset-2 ${
        dark
          ? "border-cream/15 bg-cream/[0.07] text-cream focus-within:outline-cream hover:bg-cream/[0.12]"
          : "border-border-subtle bg-bright-cream text-near-black focus-within:outline-forest-green hover:border-forest-green/50"
      }`}
    >
      <div className="flex items-start justify-between gap-4">
        <p
          className={`min-w-0 font-serif font-semibold tracking-tight tabular-nums ${valueClass(stat.value)} ${dark ? "text-cream" : "text-forest-green"}`}
        >
          <span data-countup="">{stat.value}</span>
        </p>
        {chart && <span className="mt-1 shrink-0" dangerouslySetInnerHTML={{ __html: chart }} />}
      </div>
      <Heading className={`mt-4 text-base leading-snug font-semibold ${dark ? "text-cream" : "text-near-black"}`}>
        <Link href={href ?? statPath(stat.slug)} className="outline-none after:absolute after:inset-0 after:rounded-2xl">
          {stat.title}
        </Link>
      </Heading>
      <p className={`mt-1.5 text-sm ${dark ? "text-cream/75" : "text-near-black/65"}`}>
        {stat.periodLabel} · {stat.geographyName}
      </p>
      <p className={`mt-auto pt-5 text-xs ${dark ? "text-light-sage" : "text-near-black/60"}`}>
        {sourceText ?? `Source: ${sourceLabel(stat)}, ${formatSourceDate(stat.sourceDate, stat.sourceDatePrecision)}`}
      </p>
    </StatMotion>
  );
}
