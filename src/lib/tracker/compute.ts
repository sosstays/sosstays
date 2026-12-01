import type { TrackerApplication, TrackerData } from "./types";

// Every figure the tracker shows is counted here, from the same list of
// published applications the table shows, so a number on the page can
// always be re-added from the rows beneath it. Nothing is estimated.

export type Summary = {
  received: number;
  granted: number;
  refused: number;
  pending: number;
  withdrawn: number;
  invalid: number;
  other: number;
  appealed: number;
  /** granted + refused: the applications a planning authority has decided. */
  decided: number;
  provisional: number;
};

export function summarise(apps: TrackerApplication[]): Summary {
  const count = (outcome: string) => apps.filter((a) => (a.outcome ?? "pending") === outcome).length;
  const granted = count("granted");
  const refused = count("refused");
  return {
    received: apps.length,
    granted,
    refused,
    pending: count("pending"),
    withdrawn: count("withdrawn"),
    invalid: count("invalid"),
    other: count("other"),
    appealed: apps.filter((a) => a.appealRef).length,
    decided: granted + refused,
    provisional: apps.filter((a) => a.reviewStatus === "auto").length,
  };
}

export const sinceStart = (data: TrackerData) => data.applications.filter((a) => a.receivedDate >= data.startDate);

// A rate is only stated when enough applications have been decided for it
// to mean something; below the threshold the page shows the counts alone.
export function grantRate(summary: Summary, minDecided: number): { pct: number; display: string } | null {
  if (summary.decided < minDecided || summary.decided === 0) return null;
  const pct = (summary.granted / summary.decided) * 100;
  return { pct, display: `${pct.toFixed(1)}%` };
}

export const countySlug = (county: string) =>
  county
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

export type GroupRow = Summary & { name: string; slug: string };

function groupBy(apps: TrackerApplication[], key: (a: TrackerApplication) => string): GroupRow[] {
  const groups = new Map<string, TrackerApplication[]>();
  for (const app of apps) {
    const name = key(app);
    groups.set(name, [...(groups.get(name) ?? []), app]);
  }
  return [...groups.entries()]
    .map(([name, list]) => ({ name, slug: countySlug(name), ...summarise(list) }))
    .sort((a, b) => b.received - a.received || a.name.localeCompare(b.name));
}

export const byCounty = (apps: TrackerApplication[]) => groupBy(apps, (a) => a.county);
export const byAuthority = (apps: TrackerApplication[]) => groupBy(apps, (a) => a.planningAuthority);

// Counties with enough counted applications to carry a page of their own.
export function countiesWithPages(data: TrackerData): GroupRow[] {
  return byCounty(sinceStart(data)).filter((row) => row.received >= data.minForCountyPage);
}

const DAY = 86_400_000;
const utc = (iso: string) => Date.parse(`${iso.slice(0, 10)}T00:00:00Z`);
const mondayOf = (ms: number) => ms - ((new Date(ms).getUTCDay() + 6) % 7) * DAY;
const SHORT = new Intl.DateTimeFormat("en-IE", { day: "numeric", month: "short", timeZone: "UTC" });

export type WeekPoint = { weekStart: string; label: string; received: number };

// Applications received per week (weeks start on Monday), for the last
// `weeks` complete weeks before the dataset's own date. The week the
// dataset was last edited in is left out: it is only part-loaded and
// would read as a fall.
export function weeklySeries(apps: TrackerApplication[], endIso: string, weeks = 26): WeekPoint[] {
  const last = mondayOf(utc(endIso)) - 7 * DAY;
  const points: WeekPoint[] = [];
  for (let i = weeks - 1; i >= 0; i--) {
    const start = last - i * 7 * DAY;
    points.push({ weekStart: new Date(start).toISOString().slice(0, 10), label: SHORT.format(new Date(start)), received: 0 });
  }
  const first = utc(points[0].weekStart);
  for (const app of apps) {
    const index = Math.floor((mondayOf(utc(app.receivedDate)) - first) / (7 * DAY));
    if (index >= 0 && index < points.length) points[index].received += 1;
  }
  return points;
}

export const asOfDate = (data: TrackerData) => (data.dataAsOf ?? new Date().toISOString()).slice(0, 10);

// Newest edit across the hub text, the timeline and the applications.
export function trackerUpdated(data: TrackerData): string | null {
  const dates = [data.hub?._updatedAt, data.dataAsOf, ...data.milestones.map((m) => m._updatedAt), ...data.applications.map((a) => a._updatedAt)].filter(
    (d): d is string => Boolean(d)
  );
  return dates.length > 0 ? dates.sort().at(-1)! : null;
}

export const staleAuthorities = (data: TrackerData) => data.coverage.filter((row) => row.stale);

export const OUTCOME_LABEL: Record<string, string> = {
  pending: "Pending",
  granted: "Granted",
  refused: "Refused",
  withdrawn: "Withdrawn",
  invalid: "Invalid or incomplete",
  other: "Other",
};

export const CATEGORY_LABEL: Record<string, string> = {
  "change-of-use": "Change of use",
  retention: "Retention",
};
