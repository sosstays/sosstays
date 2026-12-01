import { SITE_URL } from "@/lib/market";
import type { Stat, StatDatePrecision } from "./types";

export const STATS_PATH = "/statistics";
export const HUB_NAME = "Irish short-term rental statistics";
export const ATTRIBUTION_TEXT = "Source: Sos Stays Irish short-let statistics";
export const WATERMARK_TEXT = "Source: Sos Stays, sosstays.com/statistics";

export const statPath = (slug: string) => `${STATS_PATH}/${slug}`;
export const statUrl = (slug: string) => `${SITE_URL}${statPath(slug)}`;
export const embedUrl = (slug: string) => `${SITE_URL}/embed/stat/${slug}`;
export const imageUrl = (slug: string, ext: "png" | "svg") => `${SITE_URL}${statPath(slug)}/image.${ext}`;

const DAY = new Intl.DateTimeFormat("en-IE", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
const MONTH = new Intl.DateTimeFormat("en-IE", { month: "long", year: "numeric", timeZone: "UTC" });

const parse = (date?: string | null) => {
  if (!date) return null;
  const d = new Date(date.length === 10 ? `${date}T00:00:00Z` : date);
  return Number.isNaN(d.getTime()) ? null : d;
};

export function formatDate(date?: string | null): string {
  const d = parse(date);
  return d ? DAY.format(d) : "";
}

// A source's publication date at the precision the source itself gives.
// An undated page shows the day we read it, and says so.
export function formatSourceDate(date?: string | null, precision?: StatDatePrecision | null): string {
  const d = parse(date);
  if (!d) return "";
  if (precision === "year") return String(d.getUTCFullYear());
  if (precision === "month") return MONTH.format(d);
  if (precision === "accessed") return `undated, read ${DAY.format(d)}`;
  return DAY.format(d);
}

export const yearOf = (date?: string | null) => parse(date)?.getUTCFullYear() ?? null;

// The year a figure refers to, for the table's year filter.
export const statYear = (stat: Stat) => yearOf(stat.periodEnd) ?? yearOf(stat.periodStart);

export const sourceLabel = (stat: Stat) => (stat.isOwnCalculation ? "Sos Stays calculation" : stat.source?.name ?? "");

// "Fáilte Ireland, 2026" — the line printed inside every graphic.
export function sourceLine(stat: Stat): string {
  const date =
    stat.sourceDatePrecision === "accessed"
      ? `read ${formatDate(stat.sourceDate)}`
      : formatSourceDate(stat.sourceDate, stat.sourceDatePrecision);
  const name = stat.source?.name ?? "";
  return stat.isOwnCalculation ? `Sos Stays calculation from ${name} data, ${date}` : `${name}, ${date}`;
}

const stripDot = (text: string) => text.replace(/[.\s]+$/, "");

// APA 7 style: the original source first (that is what should be cited),
// then where it was found.
export function apaCitation(stat: Stat): string {
  const publisher = stat.source?.publisher || stat.source?.name || "";
  const d = parse(stat.sourceDate);
  const year = d ? d.getUTCFullYear() : "n.d.";
  const when =
    !d || stat.sourceDatePrecision === "accessed"
      ? "n.d."
      : stat.sourceDatePrecision === "year"
        ? String(year)
        : stat.sourceDatePrecision === "month"
          ? `${year}, ${new Intl.DateTimeFormat("en-IE", { month: "long", timeZone: "UTC" }).format(d)}`
          : `${year}, ${new Intl.DateTimeFormat("en-IE", { month: "long", day: "numeric", timeZone: "UTC" }).format(d)}`;
  const retrieved = stat.sourceDatePrecision === "accessed" ? `Retrieved ${formatDate(stat.sourceDate)}, from ` : "";
  return `${stripDot(publisher)}. (${when}). ${stripDot(stat.sourceTitle)}. ${retrieved}${stat.sourceUrl} (as cited in Sos Stays, ${HUB_NAME}, ${statUrl(stat.slug)})`;
}

export function plainCitation(stat: Stat): string {
  const where = [stat.periodLabel, stat.geographyName].filter(Boolean).join(", ");
  const origin = stat.isOwnCalculation ? "Sos Stays calculation using" : "Original source:";
  return `${stat.title}: ${stat.value} (${where}). ${origin} ${stat.source?.name}, "${stripDot(stat.sourceTitle)}", ${formatSourceDate(stat.sourceDate, stat.sourceDatePrecision)}, ${stat.sourceUrl}. Via Sos Stays, ${HUB_NAME}: ${statUrl(stat.slug)}`;
}

// Copy-paste embed. The attribution is a plain visible link under the
// frame: brand-name anchor text, ordinary attributes, nothing hidden.
export function embedSnippet(stat: Stat): string {
  const title = `${stat.value}: ${stat.title}`.replace(/"/g, "&quot;");
  return [
    `<iframe src="${embedUrl(stat.slug)}" title="${title}" loading="lazy" style="width:100%;max-width:720px;aspect-ratio:16/10;border:0"></iframe>`,
    `<p><a href="${statUrl(stat.slug)}">${ATTRIBUTION_TEXT}</a></p>`,
  ].join("\n");
}

// Text alternative for a graphic: the figure, its series and its source.
export function graphicAltText(stat: Stat): string {
  const series = (stat.chartSeries ?? []).map((p) => `${p.label}: ${p.display}`).join("; ");
  return `${stat.title}: ${stat.value} (${stat.periodLabel}, ${stat.geographyName}).${series ? ` ${series}.` : ""} Source: ${sourceLine(stat)}.`;
}
