"use client";

import { useId, useMemo, useState } from "react";

export type ApplicationRow = {
  id: string;
  ref: string;
  authority: string;
  county: string;
  area: string;
  description: string;
  category: string;
  received: string;
  receivedLabel: string;
  outcome: string;
  outcomeLabel: string;
  decision: string;
  appealRef: string;
  fileUrl: string;
  provisional: boolean;
};

const FIELD =
  "min-h-11 w-full rounded-lg border border-sage-grey/70 bg-white px-3 py-2 text-sm text-near-black focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-forest-green";

const OUTCOME_STYLE: Record<string, string> = {
  granted: "bg-light-forest-green text-forest-green",
  refused: "bg-warm-cream text-maroon",
  pending: "bg-pale-sage text-near-black",
};

const uniq = (values: string[]) => Array.from(new Set(values.filter(Boolean))).sort();

// Every counted application, in the server HTML as a real table, with
// search and filters layered on in the browser. Each row links to the
// planning authority's own file. No applicant details are shown: the
// tracker does not hold any.
export function ApplicationsTable({ rows, showCounty = true, pageSize = 50 }: { rows: ApplicationRow[]; showCounty?: boolean; pageSize?: number }) {
  const id = useId();
  const [query, setQuery] = useState("");
  const [county, setCounty] = useState("");
  const [outcome, setOutcome] = useState("");
  const [category, setCategory] = useState("");
  const [limit, setLimit] = useState(pageSize);

  const counties = useMemo(() => uniq(rows.map((r) => r.county)), [rows]);
  const outcomes = useMemo(() => uniq(rows.map((r) => r.outcomeLabel)), [rows]);
  const categories = useMemo(() => uniq(rows.map((r) => r.category)), [rows]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return rows.filter(
      (r) =>
        (!county || r.county === county) &&
        (!outcome || r.outcomeLabel === outcome) &&
        (!category || r.category === category) &&
        (!q || [r.ref, r.authority, r.county, r.area, r.description].some((field) => field.toLowerCase().includes(q)))
    );
  }, [rows, query, county, outcome, category]);

  const visible = filtered.slice(0, limit);
  const isFiltered = Boolean(query || county || outcome || category);

  return (
    <div>
      <form role="search" aria-label="Filter planning applications" onSubmit={(e) => e.preventDefault()} className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <label htmlFor={`${id}-q`} className="mb-1 block text-xs font-semibold text-near-black/80">
            Search
          </label>
          <input id={`${id}-q`} type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Reference, town or wording" className={FIELD} />
        </div>
        {showCounty && (
          <div>
            <label htmlFor={`${id}-county`} className="mb-1 block text-xs font-semibold text-near-black/80">
              County
            </label>
            <select id={`${id}-county`} value={county} onChange={(e) => setCounty(e.target.value)} className={FIELD}>
              <option value="">All counties</option>
              {counties.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
        )}
        <div>
          <label htmlFor={`${id}-outcome`} className="mb-1 block text-xs font-semibold text-near-black/80">
            Outcome
          </label>
          <select id={`${id}-outcome`} value={outcome} onChange={(e) => setOutcome(e.target.value)} className={FIELD}>
            <option value="">All outcomes</option>
            {outcomes.map((o) => (
              <option key={o} value={o}>
                {o}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor={`${id}-category`} className="mb-1 block text-xs font-semibold text-near-black/80">
            Type
          </label>
          <select id={`${id}-category`} value={category} onChange={(e) => setCategory(e.target.value)} className={FIELD}>
            <option value="">All types</option>
            {categories.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>
      </form>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-sm text-near-black/70">
        <p role="status" aria-live="polite">
          Showing {visible.length} of {filtered.length} {filtered.length === 1 ? "application" : "applications"}
          {isFiltered ? ` (${rows.length} in total)` : ""}
        </p>
        {isFiltered && (
          <button
            type="button"
            onClick={() => {
              setQuery("");
              setCounty("");
              setOutcome("");
              setCategory("");
            }}
            className="min-h-11 rounded-full px-3 font-semibold text-forest-green underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-forest-green"
          >
            Clear filters
          </button>
        )}
      </div>

      <div
        className="mt-3 overflow-x-auto rounded-xl border border-border-subtle bg-bright-cream focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-forest-green"
        tabIndex={0}
        role="region"
        aria-label="Planning applications, scrollable table"
      >
        <table className="w-full min-w-[900px] border-collapse text-left text-sm">
          <caption className="sr-only">
            Planning applications for short-term letting matched by Sos Stays in public planning data, with reference, planning authority, area, description, date
            received and outcome. Each reference links to the planning authority&apos;s own file.
          </caption>
          <thead className="bg-pale-sage/60 text-xs tracking-wide text-near-black/80 uppercase">
            <tr>
              <th scope="col" className="px-4 py-3 font-semibold">Reference</th>
              <th scope="col" className="px-4 py-3 font-semibold">Authority and area</th>
              <th scope="col" className="px-4 py-3 font-semibold">Description</th>
              <th scope="col" className="px-4 py-3 font-semibold">Received</th>
              <th scope="col" className="px-4 py-3 font-semibold">Outcome</th>
            </tr>
          </thead>
          <tbody>
            {visible.map((row) => (
              <tr key={row.id} className="border-t border-sage-grey/30 align-top">
                <th scope="row" className="px-4 py-3 font-medium whitespace-nowrap">
                  {row.fileUrl ? (
                    <a href={row.fileUrl} rel="noopener nofollow" className="text-forest-green underline underline-offset-2 hover:text-deep-forest">
                      {row.ref}
                      <span className="sr-only"> (planning file on the authority&apos;s website)</span>
                    </a>
                  ) : (
                    row.ref
                  )}
                  {row.provisional && <span className="mt-1 block text-[11px] font-normal tracking-wide text-near-black/60 uppercase">Provisional</span>}
                </th>
                <td className="px-4 py-3">
                  {row.authority}
                  {row.area && <span className="block text-xs text-near-black/65">{row.area}</span>}
                </td>
                <td className="max-w-[420px] px-4 py-3">
                  <span className="line-clamp-4">{row.description}</span>
                  <span className="mt-1 block text-xs text-near-black/65">{row.category}</span>
                </td>
                <td className="px-4 py-3 whitespace-nowrap">
                  <time dateTime={row.received}>{row.receivedLabel}</time>
                </td>
                <td className="px-4 py-3">
                  <span className={`inline-block rounded-full px-2.5 py-1 text-xs font-semibold ${OUTCOME_STYLE[row.outcome] ?? "bg-white text-near-black"}`}>
                    {row.outcomeLabel}
                  </span>
                  {row.decision && <span className="mt-1 block text-xs text-near-black/65">Recorded as: {row.decision}</span>}
                  {row.appealRef && <span className="mt-1 block text-xs text-near-black/65">Appeal: {row.appealRef}</span>}
                </td>
              </tr>
            ))}
            {visible.length === 0 && (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center text-near-black/70">
                  No applications match those filters.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {filtered.length > limit && (
        <div className="mt-4 text-center">
          <button
            type="button"
            onClick={() => setLimit((n) => n + pageSize)}
            className="inline-flex min-h-11 items-center rounded-full border border-forest-green px-5 text-sm font-semibold text-forest-green hover:bg-forest-green hover:text-cream focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-forest-green"
          >
            Show {Math.min(pageSize, filtered.length - limit)} more
          </button>
        </div>
      )}
    </div>
  );
}
