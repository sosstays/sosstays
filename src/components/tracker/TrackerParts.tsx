import Link from "next/link";
import { formatDate } from "@/lib/stats/format";
import type { TrackerApplication, TrackerData, TrackerMilestone } from "@/lib/tracker/types";
import { PLANNING_PATH } from "@/lib/tracker/data";
import { CATEGORY_LABEL, OUTCOME_LABEL, asOfDate, staleAuthorities, type GroupRow, type Summary } from "@/lib/tracker/compute";
import { DATASET_URL, DATA_PUBLISHER } from "@/lib/tracker/graphics";
import type { ApplicationRow } from "./ApplicationsTable";

// Shown on every tracker page.
export function NotAdvice({ className = "" }: { className?: string }) {
  return (
    <p className={`text-sm text-near-black/70 ${className}`}>
      This is general information, not legal or planning advice. Check with your council or a planning professional about your own property.
    </p>
  );
}

// The method line that travels with every count: what was counted, from
// when, as of when, and that it is our calculation and not an official one.
export function CountMethod({ data, className = "" }: { data: TrackerData; className?: string }) {
  return (
    <p className={`text-sm leading-relaxed text-near-black/75 ${className}`}>
      <span className="font-semibold text-near-black">Sos Stays calculation, as of {formatDate(asOfDate(data))}.</span> Counts planning applications received on or
      after {formatDate(data.startDate)} ({data.startLabel}) whose description mentions short-term letting, found by keyword matching in the{" "}
      <a href={DATASET_URL} rel="noopener" className="text-forest-green underline underline-offset-2">
        {DATA_PUBLISHER}&apos;s National Planning Applications data
      </a>{" "}
      (CC BY 4.0). Not an official statistic.{" "}
      <Link href="/short-term-letting-law-tracker/methodology" className="text-forest-green underline underline-offset-2">
        How we count
      </Link>
      .
    </p>
  );
}

export function StaleNotice({ data }: { data: TrackerData }) {
  const stale = staleAuthorities(data);
  if (stale.length === 0) return null;
  return (
    <div role="note" className="rounded-xl border border-maroon/25 bg-warm-cream p-4 text-sm text-near-black">
      <p className="font-semibold text-maroon">Some planning authorities are not current in the national data.</p>
      <ul className="mt-2 list-disc space-y-1 pl-5">
        {stale.map((row) => (
          <li key={row.authority}>
            {row.authority}: latest application {row.latestReceived ? `received ${formatDate(row.latestReceived)}` : "not recorded"}
          </li>
        ))}
      </ul>
      <p className="mt-2">Their recent applications are missing from these counts, so national totals are lower than the true figure.</p>
    </div>
  );
}

const TOTALS: { key: keyof Summary; label: string }[] = [
  { key: "received", label: "Received" },
  { key: "granted", label: "Granted" },
  { key: "refused", label: "Refused" },
  { key: "pending", label: "Pending" },
  { key: "appealed", label: "Appealed" },
];

// The five headline totals as a description list: numbers a screen reader
// can read in order, not a picture.
export function TotalsStrip({ summary }: { summary: Summary }) {
  const others = summary.withdrawn + summary.invalid + summary.other;
  return (
    <div>
      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {TOTALS.map(({ key, label }) => (
          <div key={key} className="rounded-2xl border border-border-subtle bg-bright-cream p-5">
            <dt className="text-sm font-semibold text-near-black/75">{label}</dt>
            <dd className="mt-1 font-serif text-4xl font-semibold text-forest-green tabular-nums">{summary[key].toLocaleString("en-IE")}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-3 text-sm text-near-black/70">
        {others > 0 && (
          <>
            The other {others.toLocaleString("en-IE")} were withdrawn ({summary.withdrawn}), invalid or incomplete ({summary.invalid}) or recorded some other way (
            {summary.other}).{" "}
          </>
        )}
        An appealed application is also counted under its planning authority&apos;s decision.
        {summary.provisional > 0 && <> {summary.provisional.toLocaleString("en-IE")} of the received total are provisional: matched automatically and not yet checked by a person.</>}
      </p>
    </div>
  );
}

export function BreakdownTable({ rows, caption, nameHeading, linkCounties }: { rows: GroupRow[]; caption: string; nameHeading: string; linkCounties?: Set<string> }) {
  return (
    <div className="overflow-x-auto rounded-xl border border-border-subtle bg-bright-cream" tabIndex={0} role="region" aria-label={`${caption}, scrollable table`}>
      <table className="w-full min-w-[560px] border-collapse text-left text-sm">
        <caption className="sr-only">{caption}</caption>
        <thead className="bg-pale-sage/60 text-xs tracking-wide text-near-black/80 uppercase">
          <tr>
            <th scope="col" className="px-4 py-3 font-semibold">{nameHeading}</th>
            <th scope="col" className="px-4 py-3 text-right font-semibold">Received</th>
            <th scope="col" className="px-4 py-3 text-right font-semibold">Granted</th>
            <th scope="col" className="px-4 py-3 text-right font-semibold">Refused</th>
            <th scope="col" className="px-4 py-3 text-right font-semibold">Pending</th>
            <th scope="col" className="px-4 py-3 text-right font-semibold">Appealed</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.name} className="border-t border-sage-grey/30">
              <th scope="row" className="px-4 py-2.5 font-medium">
                {linkCounties?.has(row.slug) ? (
                  <Link href={`${PLANNING_PATH}/${row.slug}`} className="text-forest-green underline underline-offset-2">
                    {row.name}
                  </Link>
                ) : (
                  row.name
                )}
              </th>
              <td className="px-4 py-2.5 text-right font-semibold tabular-nums">{row.received}</td>
              <td className="px-4 py-2.5 text-right tabular-nums">{row.granted}</td>
              <td className="px-4 py-2.5 text-right tabular-nums">{row.refused}</td>
              <td className="px-4 py-2.5 text-right tabular-nums">{row.pending}</td>
              <td className="px-4 py-2.5 text-right tabular-nums">{row.appealed}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// A simple county grid: one tile per county, placed roughly where the
// county sits, shaded by how many applications it has. It is a list of
// links and labels, not a drawn map, so it is keyboard and screen-reader
// friendly; the table beside it has the same numbers.
const GRID: Record<string, [number, number]> = {
  Donegal: [3, 1],
  Sligo: [2, 2],
  Leitrim: [3, 2],
  Cavan: [4, 2],
  Monaghan: [5, 2],
  Mayo: [1, 3],
  Roscommon: [2, 3],
  Longford: [3, 3],
  Meath: [4, 3],
  Louth: [5, 3],
  Galway: [1, 4],
  Offaly: [2, 4],
  Westmeath: [3, 4],
  Kildare: [4, 4],
  Dublin: [5, 4],
  Clare: [1, 5],
  Tipperary: [2, 5],
  Laois: [3, 5],
  Carlow: [4, 5],
  Wicklow: [5, 5],
  Limerick: [1, 6],
  Kilkenny: [3, 6],
  Wexford: [4, 6],
  Kerry: [1, 7],
  Cork: [2, 7],
  Waterford: [3, 7],
};

export function CountyGrid({ rows, linkCounties }: { rows: GroupRow[]; linkCounties: Set<string> }) {
  const counts = new Map(rows.map((row) => [row.name, row]));
  const max = Math.max(...rows.map((row) => row.received), 1);
  const shade = (n: number) => {
    if (n === 0) return "bg-white text-near-black/60 border-sage-grey/50";
    const step = n / max;
    if (step > 0.66) return "bg-deep-forest text-cream border-deep-forest";
    if (step > 0.33) return "bg-forest-green text-cream border-forest-green";
    return "bg-pale-sage text-near-black border-light-sage";
  };
  return (
    <div>
      <ul className="grid grid-cols-5 gap-1.5 sm:gap-2" aria-label="Applications by county, as a grid">
        {Object.entries(GRID).map(([county, [col, row]]) => {
          const data = counts.get(county);
          const n = data?.received ?? 0;
          const inner = (
            <>
              <span className="block truncate text-[11px] font-semibold sm:text-xs">{county}</span>
              <span className="block font-serif text-lg font-semibold tabular-nums sm:text-xl">{n}</span>
            </>
          );
          const className = `block h-full rounded-lg border px-1.5 py-2 text-center ${shade(n)}`;
          return (
            <li key={county} style={{ gridColumnStart: col, gridRowStart: row }}>
              {data && linkCounties.has(data.slug) ? (
                <Link
                  href={`${PLANNING_PATH}/${data.slug}`}
                  aria-label={`${county}: ${n} applications`}
                  className={`${className} underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-forest-green`}
                >
                  {inner}
                </Link>
              ) : (
                <span className={className} aria-label={`${county}: ${n} applications`}>
                  {inner}
                </span>
              )}
            </li>
          );
        })}
      </ul>
      <p className="mt-3 text-xs text-near-black/65">A simple county grid, not a map to scale. Darker tiles have more applications.</p>
    </div>
  );
}

const KIND_LABEL: Record<string, string> = {
  legislation: "Legislation",
  regulation: "Regulations",
  planning: "Planning policy",
  register: "Register",
  deadline: "Deadline",
  other: "Update",
};

export function Timeline({ milestones, today, headingLevel = "h3" }: { milestones: TrackerMilestone[]; today: string; headingLevel?: "h2" | "h3" }) {
  const Heading = headingLevel;
  return (
    <ol className="relative space-y-6 border-l-2 border-light-sage pl-6">
      {milestones.map((m) => (
        <li key={m._id} id={m._id.replace(/[^a-zA-Z0-9-]/g, "-")} className="relative scroll-mt-24">
          <span aria-hidden="true" className={`absolute top-1.5 -left-[31px] h-3 w-3 rounded-full border-2 border-forest-green ${m.date > today ? "bg-cream" : "bg-forest-green"}`} />
          <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-near-black/70">
            <time dateTime={m.date} className="font-semibold text-near-black">
              {formatDate(m.date)}
            </time>
            <span>{KIND_LABEL[m.kind ?? "other"] ?? "Update"}</span>
            {m.date > today && <span className="rounded-full bg-pale-sage px-2 py-0.5 text-xs font-semibold text-near-black">Upcoming</span>}
            {!m.confirmed && <span className="rounded-full bg-warm-cream px-2 py-0.5 text-xs font-semibold text-maroon">Reported, not confirmed</span>}
          </p>
          <Heading className="mt-1 font-serif text-xl font-semibold text-forest-green">{m.title}</Heading>
          {m.summary && <p className="mt-1.5 leading-relaxed text-near-black/85">{m.summary}</p>}
          {!m.confirmed && m.unconfirmedNote && <p className="mt-1.5 text-sm text-near-black/75">{m.unconfirmedNote}</p>}
          <p className="mt-1.5 text-sm text-near-black/70">
            Source:{" "}
            <a href={m.sourceUrl ?? "#"} rel="noopener" className="text-forest-green underline underline-offset-2">
              {m.sourceName}
            </a>
            {m.sourceDate && <>, read {formatDate(m.sourceDate)}</>}
          </p>
        </li>
      ))}
    </ol>
  );
}

export function toRows(apps: TrackerApplication[]): ApplicationRow[] {
  return apps.map((a) => ({
    id: a._id,
    ref: a.planningRef,
    authority: a.planningAuthority,
    county: a.county,
    area: a.area ?? "",
    description: a.description ?? "",
    category: CATEGORY_LABEL[a.category ?? ""] ?? "Short-term letting",
    received: a.receivedDate,
    receivedLabel: formatDate(a.receivedDate),
    outcome: a.outcome ?? "pending",
    outcomeLabel: OUTCOME_LABEL[a.outcome ?? "pending"] ?? "Pending",
    decision: a.decision && !/^n\/?a$/i.test(a.decision) ? a.decision : "",
    appealRef: a.appealRef ?? "",
    fileUrl: a.fileUrl ?? "",
    provisional: a.reviewStatus === "auto",
  }));
}
