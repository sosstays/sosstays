// Shapes for the Short-Term Letting Law Tracker. They mirror the Sanity
// types in the Studio repo (schemaTypes/documents/tracker/*) after the
// projection in src/sanity/queries.ts.

export type TrackerOutcome = "pending" | "granted" | "refused" | "withdrawn" | "invalid" | "other";
export type TrackerCategory = "change-of-use" | "retention" | "new-build" | "reverse" | "other";

export type TrackerApplication = {
  _id: string;
  _updatedAt?: string | null;
  planningRef: string;
  planningAuthority: string;
  county: string;
  area?: string | null;
  description?: string | null;
  applicationType?: string | null;
  receivedDate: string;
  outcome?: TrackerOutcome | null;
  decision?: string | null;
  decisionDate?: string | null;
  status?: string | null;
  appealRef?: string | null;
  appealDecision?: string | null;
  fileUrl?: string | null;
  category?: TrackerCategory | null;
  reviewStatus: "approved" | "auto";
  lastUpdated?: string | null;
};

export type TrackerMilestone = {
  _id: string;
  _updatedAt?: string | null;
  title: string;
  date: string;
  kind?: string | null;
  summary?: string | null;
  sourceName?: string | null;
  sourceUrl?: string | null;
  sourceDate?: string | null;
  confirmed?: boolean | null;
  unconfirmedNote?: string | null;
};

export type TrackerStatusItem = {
  label: string;
  value: string;
  detail?: string | null;
  sourceName: string;
  sourceUrl: string;
  asOf: string;
  confirmed?: boolean | null;
};

export type TrackerHub = {
  _updatedAt?: string | null;
  title?: string | null;
  intro?: string | null;
  statusItems?: TrackerStatusItem[] | null;
  relatedLinks?: { label: string; href: string; description?: string | null }[] | null;
  faqs?: { question: string; answer: string }[] | null;
  countStartDate?: string | null;
  countStartLabel?: string | null;
  countStartSourceUrl?: string | null;
  minDecidedForRates?: number | null;
  minForCountyPage?: number | null;
  methodology?: unknown[] | null;
  knownGaps?: unknown[] | null;
  correctionPolicy?: unknown[] | null;
  correctionsEmail?: string | null;
  seo?: { title: string; description: string; image?: unknown; noIndex?: boolean | null } | null;
};

export type TrackerCoverageRow = { authority: string; county: string; latestReceived?: string | null; stale?: boolean | null };

export type TrackerData = {
  hub: TrackerHub | null;
  /** When the Department's dataset was last edited, as seen by the last weekly run. */
  dataAsOf: string | null;
  coverage: TrackerCoverageRow[];
  milestones: TrackerMilestone[];
  /** Counted applications only: approved or auto-published, change of use or retention. */
  applications: TrackerApplication[];
  /** Settings resolved from the hub document, with defaults. */
  startDate: string;
  startLabel: string;
  startSourceUrl: string;
  minDecidedForRates: number;
  minForCountyPage: number;
};
