"use client";

import Link from "next/link";
import { useId, useMemo, useState } from "react";

export type StatsTableRow = {
  slug: string;
  title: string;
  value: string;
  period: string;
  year: number | null;
  geographyType: string;
  geographyName: string;
  category: string;
  source: string;
  sourceUrl: string;
  sourceDate: string;
  verified: string;
};

const GEOGRAPHY_LABEL: Record<string, string> = { national: "National", region: "Region", county: "County" };

const FIELD =
  "min-h-11 w-full rounded-lg border border-sage-grey/70 bg-white px-3 py-2 text-sm text-near-black focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-forest-green";

const uniq = <T,>(values: T[]) => Array.from(new Set(values));

// Every published figure in one table. The full table is in the server
// HTML (so crawlers and no-JS visitors get all of it); the search box and
// filters narrow it in the browser. It is a real <table> with a caption,
// column headers and a row header per figure.
export function StatsTable({ rows }: { rows: StatsTableRow[] }) {
  const id = useId();
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("");
  const [geography, setGeography] = useState("");
  const [year, setYear] = useState("");
  const [source, setSource] = useState("");

  const categories = useMemo(() => uniq(rows.map((r) => r.category).filter(Boolean)), [rows]);
  const geographies = useMemo(() => uniq(rows.map((r) => r.geographyType).filter(Boolean)), [rows]);
  const sources = useMemo(() => uniq(rows.map((r) => r.source).filter(Boolean)).sort(), [rows]);
  const years = useMemo(
    () => uniq(rows.map((r) => r.year).filter((y): y is number => y !== null)).sort((a, b) => b - a),
    [rows]
  );

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return rows.filter(
      (r) =>
        (!category || r.category === category) &&
        (!geography || r.geographyType === geography) &&
        (!year || String(r.year) === year) &&
        (!source || r.source === source) &&
        (!q ||
          [r.title, r.value, r.period, r.geographyName, r.category, r.source].some((field) => field.toLowerCase().includes(q)))
    );
  }, [rows, query, category, geography, year, source]);

  const filtered = Boolean(query || category || geography || year || source);
  const reset = () => {
    setQuery("");
    setCategory("");
    setGeography("");
    setYear("");
    setSource("");
  };

  return (
    <div>
      <form role="search" aria-label="Filter statistics" onSubmit={(e) => e.preventDefault()} className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <div className="sm:col-span-2 lg:col-span-1">
          <label htmlFor={`${id}-q`} className="mb-1 block text-xs font-semibold text-near-black/80">
            Search
          </label>
          <input
            id={`${id}-q`}
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="e.g. guest nights"
            className={FIELD}
          />
        </div>
        <div>
          <label htmlFor={`${id}-category`} className="mb-1 block text-xs font-semibold text-near-black/80">
            Category
          </label>
          <select id={`${id}-category`} value={category} onChange={(e) => setCategory(e.target.value)} className={FIELD}>
            <option value="">All categories</option>
            {categories.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor={`${id}-geography`} className="mb-1 block text-xs font-semibold text-near-black/80">
            Geography
          </label>
          <select id={`${id}-geography`} value={geography} onChange={(e) => setGeography(e.target.value)} className={FIELD}>
            <option value="">All areas</option>
            {geographies.map((g) => (
              <option key={g} value={g}>
                {GEOGRAPHY_LABEL[g] ?? g}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor={`${id}-year`} className="mb-1 block text-xs font-semibold text-near-black/80">
            Year
          </label>
          <select id={`${id}-year`} value={year} onChange={(e) => setYear(e.target.value)} className={FIELD}>
            <option value="">All years</option>
            {years.map((y) => (
              <option key={y} value={String(y)}>
                {y}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor={`${id}-source`} className="mb-1 block text-xs font-semibold text-near-black/80">
            Source
          </label>
          <select id={`${id}-source`} value={source} onChange={(e) => setSource(e.target.value)} className={FIELD}>
            <option value="">All sources</option>
            {sources.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>
      </form>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-sm text-near-black/70">
        <p role="status" aria-live="polite">
          Showing {visible.length} of {rows.length} statistics
        </p>
        {filtered && (
          <button
            type="button"
            onClick={reset}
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
        aria-label="All statistics, scrollable table"
      >
        <table className="w-full min-w-[860px] border-collapse text-left text-sm">
          <caption className="sr-only">
            All published Irish short-term rental statistics, with the value, period, place, category and original source of each.
          </caption>
          <thead className="bg-pale-sage/60 text-xs tracking-wide text-near-black/80 uppercase">
            <tr>
              <th scope="col" className="px-4 py-3 font-semibold">Statistic</th>
              <th scope="col" className="px-4 py-3 font-semibold">Value</th>
              <th scope="col" className="px-4 py-3 font-semibold">Period</th>
              <th scope="col" className="px-4 py-3 font-semibold">Place</th>
              <th scope="col" className="px-4 py-3 font-semibold">Category</th>
              <th scope="col" className="px-4 py-3 font-semibold">Source</th>
              <th scope="col" className="px-4 py-3 font-semibold">Verified</th>
            </tr>
          </thead>
          <tbody>
            {visible.map((row) => (
              <tr key={row.slug} className="border-t border-sage-grey/30 align-top">
                <th scope="row" className="max-w-[300px] px-4 py-3 font-medium">
                  <Link href={`/statistics/${row.slug}`} className="text-forest-green underline underline-offset-2 hover:text-deep-forest">
                    {row.title}
                  </Link>
                </th>
                <td className="px-4 py-3 font-semibold whitespace-nowrap tabular-nums">{row.value}</td>
                <td className="px-4 py-3">{row.period}</td>
                <td className="px-4 py-3">{row.geographyName}</td>
                <td className="px-4 py-3">{row.category}</td>
                <td className="px-4 py-3">
                  <a href={row.sourceUrl} rel="noopener" className="underline underline-offset-2 hover:text-forest-green">
                    {row.source}
                  </a>
                  <span className="block text-xs text-near-black/60">{row.sourceDate}</span>
                </td>
                <td className="px-4 py-3 whitespace-nowrap">{row.verified}</td>
              </tr>
            ))}
            {visible.length === 0 && (
              <tr>
                <td colSpan={7} className="px-4 py-8 text-center text-near-black/70">
                  No statistics match those filters.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
