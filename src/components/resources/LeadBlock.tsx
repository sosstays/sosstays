import { ArrowRight } from "lucide-react";
import { FOCUS, ItemCard, KeyDates, SmartLink } from "@/components/resources/parts";
import type { KeyDate, StageConfig } from "@/lib/resources/types";

// The block a stage leads with: "Start here" (a numbered reading path) for
// people researching, quick links plus the compliance dates for hosts. Both
// blocks are always on the hub. The stage decides which comes first.
export function LeadBlock({
  id,
  config,
  numbered,
  keyDates,
  keyDatesLastChecked,
  guideHref,
  guideLabel,
  headingLevel = 2,
}: {
  id: string;
  config: StageConfig;
  numbered: boolean;
  keyDates?: KeyDate[];
  keyDatesLastChecked?: string | null;
  guideHref?: string;
  guideLabel?: string;
  headingLevel?: 2 | 3;
}) {
  if (config.featuredItems.length === 0 && !keyDates?.length) return null;
  const Heading = headingLevel === 2 ? "h2" : "h3";
  const List = numbered ? "ol" : "ul";
  return (
    <section id={id} aria-labelledby={`${id}-heading`} className="sos-hub-rise scroll-mt-20 py-12">
      <Heading id={`${id}-heading`} className="font-serif text-2xl font-bold tracking-tight text-maroon sm:text-3xl">
        {config.leadHeading}
      </Heading>
      {config.leadText && <p className="mt-2 max-w-2xl text-[15px] leading-relaxed text-near-black/75">{config.leadText}</p>}
      {config.featuredItems.length > 0 && (
        <List className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {config.featuredItems.map((item, i) => (
            <li key={item.id}>
              <ItemCard item={item} headingLevel={headingLevel === 2 ? 3 : 4} number={numbered ? i + 1 : undefined} />
            </li>
          ))}
        </List>
      )}
      {keyDates && <KeyDates dates={keyDates} lastChecked={keyDatesLastChecked} />}
      <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-6">
        {config.cta && (
          <SmartLink
            href={config.cta.href}
            className={`inline-flex items-center gap-2 self-start rounded-full border border-maroon px-5 py-3 text-sm font-semibold text-maroon transition-colors hover:bg-maroon hover:text-cream motion-reduce:transition-none ${FOCUS}`}
          >
            {config.cta.label}
            <ArrowRight size={16} aria-hidden="true" />
          </SmartLink>
        )}
        {guideHref && guideLabel && (
          <SmartLink href={guideHref} className={`rounded-sm text-sm font-medium text-forest-green underline underline-offset-4 ${FOCUS}`}>
            {guideLabel}
          </SmartLink>
        )}
      </div>
    </section>
  );
}
