// Shapes for the statistics hub (/statistics). They mirror the Sanity
// types in the Studio repo (schemaTypes/documents/stats/*) after the GROQ
// projection in src/sanity/queries.ts.

export type StatChartType = "big-number" | "donut" | "bar" | "comparison" | "trend";
export type StatStatus = "draft" | "needs-review" | "published" | "superseded";
export type StatDatePrecision = "day" | "month" | "year" | "accessed";

export type StatChartPoint = {
  label: string;
  value: number;
  display: string;
  highlight?: boolean | null;
};

export type StatSeo = {
  title: string;
  description: string;
  image?: unknown;
  noIndex?: boolean | null;
};

export type StatSourceRef = {
  _id?: string;
  name: string;
  publisher?: string | null;
  url?: string | null;
  licence?: string | null;
  lastChecked?: string | null;
  checkFrequency?: string | null;
};

export type StatCategory = {
  _id?: string;
  _updatedAt?: string | null;
  title: string;
  slug: string;
  intro?: string | null;
  order?: number | null;
  seo?: StatSeo | null;
};

export type StatLink = { title: string; slug: string; value: string; periodLabel?: string | null };

export type Stat = {
  _id: string;
  _updatedAt?: string | null;
  title: string;
  slug: string;
  value: string;
  unit?: string | null;
  unitLabel?: string | null;
  numericValue?: number | null;
  statement: string;
  explanation?: string | null;
  periodLabel: string;
  periodStart?: string | null;
  periodEnd?: string | null;
  geographyType: "national" | "region" | "county";
  geographyName: string;
  category?: { title: string; slug: string } | null;
  source?: StatSourceRef | null;
  sourceTitle: string;
  sourceDate: string;
  sourceDatePrecision?: StatDatePrecision | null;
  sourceUrl: string;
  sourceLocation?: string | null;
  sourceQuote?: string | null;
  isOwnCalculation?: boolean | null;
  methodNote?: string | null;
  lastVerified?: string | null;
  chartType?: StatChartType | null;
  chartSeries?: StatChartPoint[] | null;
  status: StatStatus;
  publishedAt?: string | null;
  changeNote?: string | null;
  supersededBy?: StatLink | null;
  supersedes?: StatLink[] | null;
  seo?: StatSeo | null;
  /**
   * Overrides for graphics built from something other than a Sanity
   * statistic (the law tracker draws its charts with the same renderer).
   * `dataLine` and `credit` replace the two footer lines; `badge` is added
   * to the eyebrow, e.g. "PROVISIONAL".
   */
  graphic?: { dataLine?: string; credit?: string; badge?: string } | null;
};

export type StatsHub = {
  _updatedAt?: string | null;
  title?: string | null;
  intro?: string | null;
  featuredSlugs?: string[] | null;
  howToCite?: string | null;
  faqs?: { question: string; answer: string }[] | null;
  methodology?: unknown[] | null;
  correctionPolicy?: unknown[] | null;
  correctionsEmail?: string | null;
  seo?: StatSeo | null;
};

export type StatsData = {
  hub: StatsHub | null;
  categories: StatCategory[];
  /** Published and superseded data points. Use `current` for hub listings. */
  stats: Stat[];
  /** status == "published" only, newest first. */
  current: Stat[];
  sources: StatSourceRef[];
};
