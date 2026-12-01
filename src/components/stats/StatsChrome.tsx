import Link from "next/link";
import { PortableText } from "next-sanity";
import { formatDate } from "@/lib/stats/format";

export type Crumb = { name: string; href?: string };

// Visible breadcrumb trail, matching the BreadcrumbList JSON-LD each page
// emits. `tone="dark"` sits on the hub's green hero band.
export function StatsBreadcrumb({ items, tone = "light" }: { items: Crumb[]; tone?: "light" | "dark" }) {
  const dark = tone === "dark";
  return (
    <nav aria-label="Breadcrumb" className={`text-[13px] ${dark ? "text-cream/75" : "text-near-black/65"}`}>
      <ol className="flex flex-wrap items-center gap-x-2 gap-y-1">
        {items.map((item, i) => (
          <li key={item.name} className="flex items-center gap-x-2">
            {i > 0 && <span aria-hidden="true">·</span>}
            {item.href ? (
              <Link href={item.href} className={`underline-offset-2 hover:underline ${dark ? "hover:text-cream" : "hover:text-forest-green"}`}>
                {item.name}
              </Link>
            ) : (
              <span aria-current="page" className={`font-medium ${dark ? "text-cream" : "text-forest-green"}`}>
                {item.name}
              </span>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}

export function LastUpdated({ date, className = "" }: { date?: string | null; className?: string }) {
  if (!date) return null;
  return (
    <p className={className}>
      Last updated: <time dateTime={date.slice(0, 10)}>{formatDate(date)}</time>
    </p>
  );
}

// Plain rich text from the Statistics Hub document (methodology,
// correction policy): paragraphs, lists and links only.
export function StatsRichText({ value }: { value?: unknown[] | null }) {
  if (!value || value.length === 0) return null;
  return (
    <div className="space-y-4 text-base leading-relaxed text-near-black/85 [&_a]:text-forest-green [&_a]:underline [&_a]:underline-offset-2 [&_h3]:pt-2 [&_h3]:font-serif [&_h3]:text-xl [&_h3]:font-semibold [&_h3]:text-forest-green [&_li]:ml-5 [&_ol]:list-decimal [&_ol]:space-y-2 [&_ul]:list-disc [&_ul]:space-y-2">
      <PortableText value={value as never} />
    </div>
  );
}
