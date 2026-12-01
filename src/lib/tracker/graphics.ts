import { SITE_URL } from "@/lib/market";
import type { Stat } from "@/lib/stats/types";
import { formatDate } from "@/lib/stats/format";
import type { TrackerData } from "./types";
import { PLANNING_PATH, TRACKER_PATH } from "./data";
import { asOfDate, byCounty, grantRate, sinceStart, summarise, weeklySeries } from "./compute";

// The tracker's infographics, expressed as the same `Stat` shape the
// statistics hub draws, so one renderer (lib/stats/svg.ts, card.tsx)
// produces the on-page chart, the SVG and PNG downloads and the embed.
// Each one is rebuilt from the published applications on every request,
// so it changes when the weekly job's data does.

export const DATA_PUBLISHER = "Department of Housing, Local Government and Heritage";
export const DATA_CREDIT = `Data: ${DATA_PUBLISHER}, CC BY 4.0`;
export const DATASET_URL = "https://data.gov.ie/dataset/national-planning-applications";
export const TRACKER_ATTRIBUTION = "Source: Sos Stays Short-Term Letting Law Tracker";

export const GRAPHIC_IDS = ["received", "by-county", "weekly-trend", "outcomes"] as const;
export type GraphicId = (typeof GRAPHIC_IDS)[number];

export const graphicPath = (id: GraphicId, ext: "png" | "svg") => `${TRACKER_PATH}/graphics/${id}/image.${ext}`;
export const graphicEmbedUrl = (id: GraphicId) => `${SITE_URL}/embed/tracker/${id}`;

export function trackerEmbedSnippet(id: GraphicId, title: string): string {
  return [
    `<iframe src="${graphicEmbedUrl(id)}" title="${title.replace(/"/g, "&quot;")}" loading="lazy" style="width:100%;max-width:720px;aspect-ratio:16/10;border:0"></iframe>`,
    `<p><a href="${SITE_URL}${PLANNING_PATH}">${TRACKER_ATTRIBUTION}</a></p>`,
  ].join("\n");
}

export function trackerCitation(title: string, value: string, data: TrackerData): string {
  return `Sos Stays. (${asOfDate(data).slice(0, 4)}). ${title}: ${value} (Sos Stays calculation, provisional, as of ${formatDate(asOfDate(data))}). Short-Term Letting Law Tracker. ${SITE_URL}${PLANNING_PATH}. Underlying data: ${DATA_PUBLISHER}, National Planning Applications, CC BY 4.0, ${DATASET_URL}`;
}

const fmt = (n: number) => n.toLocaleString("en-IE");

export function buildTrackerGraphic(id: GraphicId, data: TrackerData): Stat | null {
  const apps = sinceStart(data);
  if (apps.length === 0) return null;
  const asOf = asOfDate(data);
  const summary = summarise(apps);
  const period = `${formatDate(data.startDate)} to ${formatDate(asOf)}`;
  const base = {
    _id: `tracker-${id}`,
    slug: `tracker-${id}`,
    unit: "count",
    periodLabel: period,
    periodStart: data.startDate,
    periodEnd: asOf,
    geographyType: "national" as const,
    geographyName: "Ireland",
    category: { title: "Planning applications", slug: "planning" },
    source: { name: DATA_PUBLISHER, publisher: DATA_PUBLISHER, url: DATASET_URL, licence: "CC BY 4.0" },
    sourceTitle: "National Planning Applications",
    sourceDate: asOf,
    sourceDatePrecision: "day" as const,
    sourceUrl: DATASET_URL,
    isOwnCalculation: true,
    status: "published" as const,
    graphic: {
      badge: "Provisional",
      dataLine: DATA_CREDIT,
      credit: `Source: Sos Stays, sosstays.com. Sos Stays calculation, keyword-matched, as of ${formatDate(asOf)}`,
    },
  };

  if (id === "received") {
    return {
      ...base,
      title: "Planning applications for short-term letting received",
      value: fmt(summary.received),
      numericValue: summary.received,
      unitLabel: "applications to change to, or retain, short-term letting",
      statement: `Irish planning authorities received ${fmt(summary.received)} planning applications for short-term letting between ${period}, by a Sos Stays count of the ${DATA_PUBLISHER}'s National Planning Applications data.`,
      chartType: "big-number",
    };
  }

  if (id === "by-county") {
    const rows = byCounty(apps).slice(0, 8);
    if (rows.length < 2) return null;
    return {
      ...base,
      title: "Short-term letting planning applications by county",
      value: fmt(summary.received),
      numericValue: summary.received,
      statement: `${rows[0].name} had the most planning applications for short-term letting (${fmt(rows[0].received)}) between ${period}, by a Sos Stays count of ${DATA_PUBLISHER} data.`,
      chartType: "bar",
      chartSeries: rows.map((row, i) => ({ label: row.name, value: row.received, display: fmt(row.received), highlight: i === 0 })),
    };
  }

  if (id === "weekly-trend") {
    // The trend runs back before the count start date, across every
    // published application, to show the weeks either side of the change.
    const series = weeklySeries(data.applications, asOf, 26);
    if (series.every((point) => point.received === 0)) return null;
    const latest = series.at(-1)!;
    return {
      ...base,
      title: "Short-term letting planning applications received each week",
      value: fmt(latest.received),
      numericValue: latest.received,
      periodLabel: `Week of ${latest.label}, latest of 26`,
      periodStart: series[0].weekStart,
      statement: `Irish planning authorities received ${fmt(latest.received)} planning applications for short-term letting in the week beginning ${latest.label}, the latest complete week, by a Sos Stays count of ${DATA_PUBLISHER} data as of ${formatDate(asOf)}.`,
      chartType: "trend",
      chartSeries: series.map((point, i) => ({ label: point.label, value: point.received, display: fmt(point.received), highlight: i === series.length - 1 })),
    };
  }

  // outcomes: a grant-rate donut only once enough have been decided;
  // below that, the two counts side by side and no percentage.
  if (summary.decided === 0) return null;
  const rate = grantRate(summary, data.minDecidedForRates);
  const series = [
    { label: "Granted", value: summary.granted, display: fmt(summary.granted), highlight: true },
    { label: "Refused", value: summary.refused, display: fmt(summary.refused) },
  ];
  return {
    ...base,
    title: "Short-term letting planning applications: granted and refused",
    statement: `Of ${fmt(summary.decided)} planning applications for short-term letting decided between ${period}, ${fmt(summary.granted)} were granted and ${fmt(summary.refused)} refused, by a Sos Stays count of ${DATA_PUBLISHER} data.`,
    ...(rate
      ? { value: rate.display, numericValue: Number(rate.pct.toFixed(1)), unit: "percent", unitLabel: `of ${fmt(summary.decided)} decided applications were granted`, chartType: "donut" as const, chartSeries: series }
      : { value: `${fmt(summary.granted)} of ${fmt(summary.decided)}`, unitLabel: "decided applications were granted", chartType: "comparison" as const, chartSeries: series }),
  };
}

export function trackerShareLinks(id: GraphicId, stat: Stat, data: TrackerData) {
  return {
    png: graphicPath(id, "png"),
    svg: graphicPath(id, "svg"),
    snippet: trackerEmbedSnippet(id, stat.title),
    citation: trackerCitation(stat.title, stat.value, data),
    filename: `short-term-letting-${id}`,
    heading: "Share this chart",
  };
}
