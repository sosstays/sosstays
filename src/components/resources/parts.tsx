import Link from "next/link";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import { DynamicIcon } from "@/components/DynamicIcon";
import { formatDate, resolveSoftLink } from "@/lib/resources/order";
import type { HubLink, ItemFormat, KeyDate, ResourceItem, ResourceSection, Stage } from "@/lib/resources/types";

// Server-rendered building blocks shared by /resources, its two guide
// pages and the section pages.

export const FOCUS = "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-forest-green";

const FORMAT_LABELS: Record<ItemFormat, string> = {
  guide: "Guide",
  checklist: "Checklist",
  tool: "Tool",
  template: "Template",
  official: "Official source",
};

const STAGE_LABELS: Record<Stage, string> = {
  researching: "For researching",
  hosting: "For hosts",
};

/** Internal links use <Link>; external ones open in a new tab and say so. */
export function SmartLink({ href, className, children }: { href: string; className?: string; children: React.ReactNode }) {
  return /^https?:\/\//.test(href) ? (
    <a href={href} target="_blank" rel="noopener noreferrer" className={className}>
      {children}
      <span className="sr-only"> (opens in a new tab)</span>
    </a>
  ) : (
    <Link href={href} className={className}>
      {children}
    </Link>
  );
}

function Pill({ children }: { children: React.ReactNode }) {
  return (
    <span className="rounded-full bg-light-forest-green px-2.5 py-1 text-[11px] font-semibold tracking-wide text-forest-green">
      {children}
    </span>
  );
}

function ItemMeta({ item, showChecked }: { item: ResourceItem; showChecked: boolean }) {
  const checked = showChecked ? formatDate(item.lastChecked) : "";
  return (
    <p className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1.5 text-[12px] text-near-black/70">
      <Pill>{FORMAT_LABELS[item.format] ?? "Guide"}</Pill>
      {item.stage !== "both" && <Pill>{STAGE_LABELS[item.stage]}</Pill>}
      {item.external && item.source && <span>Source: {item.source}</span>}
      {checked && (
        <span>
          Last checked <time dateTime={item.lastChecked!}>{checked}</time>
        </span>
      )}
    </p>
  );
}

/** A resource as a card: the title is the link, with one "why read this" line. */
export function ItemCard({
  item,
  showChecked = false,
  headingLevel = 3,
  number,
}: {
  item: ResourceItem;
  showChecked?: boolean;
  headingLevel?: 3 | 4;
  /** Step number, for the "Start here" reading path. */
  number?: number;
}) {
  const Heading = headingLevel === 3 ? "h3" : "h4";
  return (
    <div className="flex h-full flex-col rounded-lg border border-sage-grey/40 bg-bright-cream p-5">
      <Heading className="text-[16px] leading-snug font-semibold text-forest-green">
        {number !== undefined && <span className="mr-2 text-near-black/60">{number}.</span>}
        <SmartLink href={item.href} className={`rounded-sm underline decoration-forest-green/30 underline-offset-4 hover:decoration-forest-green ${FOCUS}`}>
          {item.title}
          {item.external && <ArrowUpRight size={14} aria-hidden="true" className="ml-1 inline align-[-1px]" />}
        </SmartLink>
      </Heading>
      <p className="mt-2 text-sm leading-relaxed text-near-black/75">{item.whyRead}</p>
      <div className="mt-auto">
        <ItemMeta item={item} showChecked={showChecked} />
      </div>
    </div>
  );
}

/** A resource as a plain list row, for the long "everything else" lists. */
export function ItemRow({ item }: { item: ResourceItem }) {
  return (
    <>
      <SmartLink href={item.href} className={`rounded-sm font-medium text-forest-green underline decoration-forest-green/30 underline-offset-4 hover:decoration-forest-green ${FOCUS}`}>
        {item.title}
      </SmartLink>
      <span className="text-near-black/70"> — {item.whyRead}</span>
    </>
  );
}

/** Shown on rules, tax and insurance content. */
export function Disclaimer({ lastChecked }: { lastChecked?: string | null }) {
  const checked = formatDate(lastChecked);
  return (
    <p className="mt-5 rounded-md border-l-4 border-forest-green bg-light-forest-green px-4 py-3 text-[13px] leading-relaxed text-near-black/80">
      This is general information, not legal, tax or insurance advice. Rules change and your own circumstances matter:
      check the official source and talk to a qualified adviser before you act.
      {checked && (
        <>
          {" "}
          <strong className="font-semibold">
            Last checked: <time dateTime={lastChecked!}>{checked}</time>.
          </strong>
        </>
      )}
    </p>
  );
}

/** The one next step that ends every section, plus a quieter second link. */
export function NextStep({ next, section }: { next: HubLink; section: ResourceSection }) {
  const soft = resolveSoftLink(section);
  return (
    <div className="mt-7 flex flex-col gap-3 border-t border-sage-grey/40 pt-5 sm:flex-row sm:items-center sm:justify-between">
      <SmartLink
        href={next.href}
        className={`inline-flex items-center gap-2 self-start rounded-full bg-forest-green px-5 py-3 text-sm font-semibold text-cream transition-colors hover:bg-deep-forest motion-reduce:transition-none ${FOCUS}`}
      >
        {next.label}
        <ArrowRight size={16} aria-hidden="true" />
      </SmartLink>
      <SmartLink href={soft.href} className={`rounded-sm text-sm font-medium text-maroon underline underline-offset-4 hover:opacity-80 ${FOCUS}`}>
        {soft.label}
      </SmartLink>
    </div>
  );
}

export function SectionHeading({
  section,
  level = 2,
  linked = true,
}: {
  section: ResourceSection;
  level?: 2 | 3;
  linked?: boolean;
}) {
  const Heading = level === 2 ? "h2" : "h3";
  return (
    <div className="flex items-start gap-3.5">
      <span aria-hidden="true" className="mt-1 flex h-10 w-10 flex-none items-center justify-center rounded-full bg-light-forest-green text-forest-green">
        <DynamicIcon name={section.icon || "book-open"} size={20} strokeWidth={1.8} />
      </span>
      <div>
        <Heading className="font-serif text-2xl font-bold tracking-tight text-forest-green sm:text-3xl">
          {linked ? (
            <Link href={`/resources/${section.slug}`} className={`rounded-sm hover:underline hover:underline-offset-4 ${FOCUS}`}>
              {section.title}
            </Link>
          ) : (
            section.title
          )}
        </Heading>
        <p className="mt-2 max-w-2xl text-[15px] leading-relaxed text-near-black/75">{section.intro}</p>
      </div>
    </div>
  );
}

/** Current compliance dates, each linked to its official source. */
export function KeyDates({ dates, lastChecked }: { dates: KeyDate[]; lastChecked?: string | null }) {
  if (dates.length === 0) return null;
  const checked = formatDate(lastChecked);
  return (
    <div className="mt-6 rounded-lg border border-sage-grey/40 bg-bright-cream p-5">
      <h3 className="text-[15px] font-semibold text-forest-green">Current compliance dates</h3>
      <ul className="mt-3 space-y-2.5 text-sm leading-relaxed text-near-black/80">
        {dates.map((d) => (
          <li key={`${d.date}-${d.label}`}>
            <time dateTime={d.date} className="font-semibold text-near-black">
              {formatDate(d.date)}
            </time>
            : {d.label}{" "}
            <SmartLink href={d.sourceUrl} className={`rounded-sm text-forest-green underline underline-offset-4 ${FOCUS}`}>
              Source: {d.sourceName}
            </SmartLink>
          </li>
        ))}
      </ul>
      <p className="mt-3 text-[12px] text-near-black/70">
        General information, not legal advice.
        {checked && (
          <>
            {" "}
            Last checked <time dateTime={lastChecked!}>{checked}</time>.
          </>
        )}
      </p>
    </div>
  );
}

export function Breadcrumb({ trail }: { trail: { name: string; href?: string }[] }) {
  return (
    <nav aria-label="Breadcrumb" className="text-[13px] text-cream/80">
      <ol className="flex flex-wrap items-center justify-center gap-x-2 gap-y-1">
        {trail.map((crumb, i) => (
          <li key={crumb.name} className="flex items-center gap-2">
            {i > 0 && <span aria-hidden="true">·</span>}
            {crumb.href ? (
              <Link href={crumb.href} className="rounded-sm underline underline-offset-4 hover:opacity-80 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cream">
                {crumb.name}
              </Link>
            ) : (
              <span aria-current="page" className="font-medium text-cream">
                {crumb.name}
              </span>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}
