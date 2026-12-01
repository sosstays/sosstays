import { SITE_URL } from "@/lib/market";
import type { Stat } from "./types";
import { HUB_NAME, STATS_PATH, imageUrl, statUrl } from "./format";

// The machine-readable copies of the hub: /statistics.csv and
// /statistics.json. Published figures only, each with its source, date and
// link, so the files are citable on their own.

const COLUMNS = [
  "slug",
  "title",
  "value",
  "numeric_value",
  "unit",
  "statement",
  "period",
  "period_start",
  "period_end",
  "geography_type",
  "geography",
  "category",
  "source",
  "source_publisher",
  "source_title",
  "source_date",
  "source_date_precision",
  "source_url",
  "source_location",
  "source_quote",
  "sos_stays_calculation",
  "method_note",
  "last_verified",
  "first_published",
  "last_updated",
  "status",
  "url",
] as const;

type Column = (typeof COLUMNS)[number];
type Cell = string | number | boolean | null;

export function statRecord(stat: Stat): Record<Column, Cell> {
  return {
    slug: stat.slug,
    title: stat.title,
    value: stat.value,
    numeric_value: typeof stat.numericValue === "number" ? stat.numericValue : null,
    unit: stat.unit ?? null,
    statement: stat.statement,
    period: stat.periodLabel,
    period_start: stat.periodStart ?? null,
    period_end: stat.periodEnd ?? null,
    geography_type: stat.geographyType,
    geography: stat.geographyName,
    category: stat.category?.title ?? null,
    source: stat.source?.name ?? null,
    source_publisher: stat.source?.publisher ?? null,
    source_title: stat.sourceTitle,
    source_date: stat.sourceDate,
    source_date_precision: stat.sourceDatePrecision ?? "day",
    source_url: stat.sourceUrl,
    source_location: stat.sourceLocation ?? null,
    source_quote: stat.sourceQuote ?? null,
    sos_stays_calculation: Boolean(stat.isOwnCalculation),
    method_note: stat.methodNote ?? null,
    last_verified: stat.lastVerified ?? null,
    first_published: stat.publishedAt ?? null,
    last_updated: stat._updatedAt ?? null,
    status: stat.status,
    url: statUrl(stat.slug),
  };
}

// RFC 4180 quoting, plus a leading apostrophe on anything a spreadsheet
// would run as a formula.
function csvCell(value: Cell): string {
  if (value === null) return "";
  let text = String(value);
  if (typeof value === "string" && /^[=+\-@\t\r]/.test(text)) text = "'" + text;
  return /[",\r\n]/.test(text) ? '"' + text.replace(/"/g, '""') + '"' : text;
}

export function buildStatsCsv(stats: Stat[]): string {
  const rows = stats.map((stat) => {
    const record = statRecord(stat);
    return COLUMNS.map((column) => csvCell(record[column])).join(",");
  });
  // BOM so Excel reads the UTF-8 (€, fadas) correctly.
  return "﻿" + [COLUMNS.join(","), ...rows].join("\r\n") + "\r\n";
}

export function buildStatsJson(stats: Stat[], updated: string | null) {
  return {
    name: HUB_NAME,
    description:
      "Published facts and figures about short-term lets in Ireland, each with its original source, publication date and link. Figures are reproduced exactly as the source states them.",
    url: SITE_URL + STATS_PATH,
    publisher: { name: "Sos Stays", url: SITE_URL },
    attribution: "Credit the original source of each figure, then Sos Stays (sosstays.com/statistics).",
    methodology: SITE_URL + STATS_PATH + "/methodology",
    last_updated: updated,
    count: stats.length,
    statistics: stats.map((stat) => ({
      ...statRecord(stat),
      explanation: stat.explanation ?? null,
      series: (stat.chartSeries ?? []).map((p) => ({ label: p.label, value: p.value, display: p.display })),
      supersedes: (stat.supersedes ?? []).map((s) => ({ value: s.value, period: s.periodLabel ?? null, url: statUrl(s.slug) })),
      image_png: imageUrl(stat.slug, "png"),
      image_svg: imageUrl(stat.slug, "svg"),
    })),
  };
}
