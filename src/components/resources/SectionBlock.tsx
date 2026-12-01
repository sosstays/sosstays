import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { ItemSlider } from "@/components/resources/ItemSlider";
import { Disclaimer, FOCUS, ItemCard, NextStep, SectionHeading } from "@/components/resources/parts";
import { hubCards, matchesStage, sectionLastChecked } from "@/lib/resources/order";
import type { HubLink, ResourceItem, ResourceSection } from "@/lib/resources/types";

// Position of each item for either stage: items written for that stage (or
// for both) first, the rest after, keeping the editor's order within each.
function ranked(items: ResourceItem[], render: (item: ResourceItem) => React.ReactNode) {
  return items.map((item, i) => ({
    id: item.id,
    r: (matchesStage(item.stage, "researching") ? 0 : 1000) + i,
    h: (matchesStage(item.stage, "hosting") ? 0 : 1000) + i,
    node: render(item),
  }));
}

// One section as it appears on the hub: every item as a card in one
// sliding row (featured ones first), so all of it is in the HTML, then a
// button to the section's own page and the section's one next step.
export function SectionBlock({ section, next, tint }: { section: ResourceSection; next: HubLink; tint: boolean }) {
  const featured = hubCards(section);
  const items = [...featured, ...section.items.filter((item) => !featured.includes(item))];
  return (
    <section
      id={section.slug}
      aria-labelledby={`${section.slug}-heading`}
      className={`scroll-mt-20 py-14 ${tint ? "bg-light-forest-green/60" : ""}`}
    >
      <div className="sos-hub-rise mx-auto max-w-6xl px-4 sm:px-8">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div id={`${section.slug}-heading`}>
            <SectionHeading section={section} />
          </div>
          <Link
            href={`/resources/${section.slug}`}
            className={`inline-flex flex-none items-center gap-2 self-start rounded-full border border-forest-green px-5 py-3 text-sm font-semibold text-forest-green transition-colors hover:bg-forest-green hover:text-cream motion-reduce:transition-none sm:self-auto ${FOCUS}`}
          >
            See all {section.items.length}
            <span className="sr-only"> {section.title.toLowerCase()} resources</span>
            <ArrowRight size={16} aria-hidden="true" />
          </Link>
        </div>
        {section.rulesContent && <Disclaimer lastChecked={sectionLastChecked(section)} />}

        <ItemSlider
          label={section.title}
          slides={ranked(items, (item) => <ItemCard item={item} showChecked={section.rulesContent} />)}
        />

        <NextStep next={next} section={section} />
      </div>
    </section>
  );
}
