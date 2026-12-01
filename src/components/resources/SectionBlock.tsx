import Link from "next/link";
import { StageOrder } from "@/components/resources/Stage";
import { Disclaimer, FOCUS, ItemCard, ItemRow, NextStep, SectionHeading } from "@/components/resources/parts";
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

// One section as it appears on the hub: featured items as cards, every
// other item as a plain link below, so all of it is in the HTML. Then the
// section's one next step.
export function SectionBlock({ section, next }: { section: ResourceSection; next: HubLink }) {
  const cards = hubCards(section);
  const rest = section.items.filter((item) => !cards.includes(item));
  return (
    <section id={section.slug} aria-labelledby={`${section.slug}-heading`} className="scroll-mt-20 border-t border-sage-grey/40 py-12">
      <div id={`${section.slug}-heading`}>
        <SectionHeading section={section} />
      </div>
      {section.rulesContent && <Disclaimer lastChecked={sectionLastChecked(section)} />}

      <StageOrder
        as="ul"
        itemAs="li"
        className="mt-7 grid grid-cols-1 gap-4 sm:grid-cols-2"
        items={ranked(cards, (item) => <ItemCard item={item} showChecked={section.rulesContent} />)}
      />

      {rest.length > 0 && (
        <>
          <h3 className="mt-8 text-[15px] font-semibold text-forest-green">More in {section.title.toLowerCase()}</h3>
          <StageOrder
            as="ul"
            itemAs="li"
            className="mt-3 flex flex-col gap-2.5 text-sm leading-relaxed"
            items={ranked(rest, (item) => <ItemRow item={item} />)}
          />
        </>
      )}

      <p className="mt-6 text-sm">
        <Link href={`/resources/${section.slug}`} className={`rounded-sm font-semibold text-forest-green underline underline-offset-4 ${FOCUS}`}>
          See all {section.items.length} {section.title.toLowerCase()} resources on one page
        </Link>
      </p>

      <NextStep next={next} section={section} />
    </section>
  );
}
