import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { buildMetadata, SITE_URL } from "@/sanity/metadata";
import { JsonLd, buildBreadcrumbSchema, buildCollectionPageSchema } from "@/sanity/jsonld";
import { getLandlordSiteNavLinks } from "@/lib/navLinks";
import { getResourceHub } from "@/lib/resources/data";
import { GUIDE_PATHS, matchesStage, orderSections, resolveNextStep, sectionLastChecked } from "@/lib/resources/order";
import type { Stage } from "@/lib/resources/types";
import { ResourceHero } from "@/components/resources/ResourceHero";
import { LeadBlock } from "@/components/resources/LeadBlock";
import { FitForm } from "@/components/resources/FitForm";
import { Disclaimer, FOCUS, ItemCard, NextStep, SectionHeading, SmartLink } from "@/components/resources/parts";

// The two fixed-order guide pages, /resources/getting-started and
// /resources/for-hosts. Same data as the hub, but each has its own title,
// description and intro, a fixed order (no stage switch), and lists only
// the items written for that reader. Every section links to its full page.

export async function guideMetadata(stage: Stage): Promise<Metadata> {
  const hub = await getResourceHub();
  if (!hub) return {};
  const config = hub[stage];
  return buildMetadata(
    {
      title: config.guideSeoTitle || `${config.guideTitle} | Sos Stays`,
      description: config.guideSeoDescription || config.guideIntro,
      image: hub.seoImage,
      noIndex: hub.noIndex,
    },
    GUIDE_PATHS[stage]
  );
}

export async function GuidePage({ stage }: { stage: Stage }) {
  const [hub, navLinks] = await Promise.all([getResourceHub(), getLandlordSiteNavLinks()]);
  if (!hub) notFound();

  const config = hub[stage];
  const url = `${SITE_URL}${GUIDE_PATHS[stage]}`;
  const hubUrl = `${SITE_URL}/resources`;
  const ordered = orderSections(hub, stage);
  const sections = ordered
    .map((section) => ({ section, items: section.items.filter((item) => matchesStage(item.stage, stage)) }))
    .filter(({ items }) => items.length > 0);
  const other: Stage = stage === "researching" ? "hosting" : "researching";

  // The list in the structured data is exactly what the page links to, in
  // page order, without repeats.
  const listed = new Map<string, { name: string; url: string }>();
  for (const item of [...config.featuredItems, ...sections.flatMap((s) => s.items)]) {
    const itemUrl = item.external ? item.href : `${SITE_URL}${item.href}`;
    if (!listed.has(itemUrl)) listed.set(itemUrl, { name: item.title, url: itemUrl });
  }

  return (
    <main className="bg-cream font-sans text-near-black">
      <JsonLd
        data={[
          buildCollectionPageSchema({
            name: config.guideTitle,
            description: config.guideSeoDescription || config.guideIntro,
            url,
            dateModified: hub.updatedAt,
            partOf: { name: hub.title, url: hubUrl },
            items: [...listed.values()],
          }),
          buildBreadcrumbSchema([
            { name: "Home", url: SITE_URL },
            { name: hub.title, url: hubUrl },
            { name: config.guideTitle, url },
          ]),
        ]}
      />

      <ResourceHero
        navLinks={navLinks}
        trail={[{ name: "Home", href: "/" }, { name: hub.title, href: "/resources" }, { name: config.guideTitle }]}
        eyebrow={stage === "researching" ? "Host Resource Hub · Starting out" : "Host Resource Hub · For hosts"}
        title={config.guideTitle}
        intro={config.guideIntro}
      />

      <div className="mx-auto max-w-6xl px-4 pb-8 sm:px-8">
        <LeadBlock
          id="lead"
          config={config}
          numbered={stage === "researching"}
          keyDates={stage === "hosting" ? hub.keyDates : undefined}
          keyDatesLastChecked={hub.keyDatesLastChecked}
        />

        {sections.map(({ section, items }) => (
          <section key={section.slug} id={section.slug} aria-labelledby={`${section.slug}-heading`} className="scroll-mt-20 border-t border-sage-grey/40 py-12">
            <div id={`${section.slug}-heading`}>
              <SectionHeading section={section} />
            </div>
            {section.rulesContent && <Disclaimer lastChecked={sectionLastChecked(section)} />}
            <ul className="mt-7 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {items.map((item) => (
                <li key={item.id}>
                  <ItemCard item={item} showChecked={section.rulesContent} />
                </li>
              ))}
            </ul>
            <NextStep next={resolveNextStep(section, ordered)} section={section} />
          </section>
        ))}

        <p className="border-t border-sage-grey/40 py-10 text-[15px] leading-relaxed text-near-black/80">
          This page is one path through the{" "}
          <SmartLink href="/resources" className={`rounded-sm font-semibold text-forest-green underline underline-offset-4 ${FOCUS}`}>
            {hub.title}
          </SmartLink>
          . If it does not fit where you are, try{" "}
          <SmartLink href={GUIDE_PATHS[other]} className={`rounded-sm font-semibold text-forest-green underline underline-offset-4 ${FOCUS}`}>
            {hub[other].guideTitle}
          </SmartLink>
          .
        </p>
      </div>

      <FitForm heading={hub.formHeading} intro={hub.formIntro} />
    </main>
  );
}
