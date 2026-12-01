import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { buildMetadata, SITE_URL } from "@/sanity/metadata";
import { JsonLd, buildBreadcrumbSchema, buildCollectionPageSchema, buildFaqSchema } from "@/sanity/jsonld";
import { getLandlordSiteNavLinks } from "@/lib/navLinks";
import { getResourceHub } from "@/lib/resources/data";
import { GUIDE_PATHS, orderSections, resolveNextStep, sectionRanks } from "@/lib/resources/order";
import { FaqSection } from "@/components/FaqSection";
import { ResourceHero } from "@/components/resources/ResourceHero";
import { StageBar, StageOrder, StageQuestion, StageRoot } from "@/components/resources/Stage";
import { StageBootScript } from "@/components/resources/StageBootScript";
import { SectionBlock } from "@/components/resources/SectionBlock";
import { LeadBlock } from "@/components/resources/LeadBlock";
import { FitForm } from "@/components/resources/FitForm";
import { HubSearch, type SearchEntry } from "@/components/resources/HubSearch";

export const revalidate = 60;

// The canonical is always /resources: ?stage=… only reorders this same
// page, so it must never be indexed as a separate URL. The stage is read in
// the browser only (see components/resources/Stage.tsx); this page does not
// read searchParams, which keeps it one static page with all content in it.
export async function generateMetadata(): Promise<Metadata> {
  const hub = await getResourceHub();
  if (!hub) return {};
  return buildMetadata(
    {
      title: hub.seoTitle || `${hub.title} | Sos Stays`,
      description: hub.seoDescription || hub.intro,
      image: hub.seoImage,
      noIndex: hub.noIndex,
    },
    "/resources"
  );
}

export default async function ResourceHubPage() {
  const [hub, navLinks] = await Promise.all([getResourceHub(), getLandlordSiteNavLinks()]);
  if (!hub) notFound();

  const url = `${SITE_URL}/resources`;
  const labels = { researching: hub.researching.buttonLabel, hosting: hub.hosting.buttonLabel, all: hub.showAllLabel };
  const researchingRank = sectionRanks(hub, "researching");
  const hostingRank = sectionRanks(hub, "hosting");
  const faqSchema = buildFaqSchema(hub.faqs);

  // Everything the search bar can find: every item, once, with its section.
  const searchEntries: SearchEntry[] = [];
  const seen = new Set<string>();
  for (const section of hub.sections) {
    for (const item of section.items) {
      if (seen.has(item.id)) continue;
      seen.add(item.id);
      searchEntries.push({
        id: item.id,
        title: item.title,
        href: item.href,
        external: item.external,
        whyRead: item.whyRead,
        section: section.title,
      });
    }
  }

  return (
    <main className="bg-cream font-sans text-near-black">
      <JsonLd
        data={[
          buildCollectionPageSchema({
            name: hub.title,
            description: hub.seoDescription || hub.intro,
            url,
            dateModified: hub.updatedAt,
            items: hub.sections.map((s) => ({ name: s.title, url: `${url}/${s.slug}` })),
          }),
          buildBreadcrumbSchema([
            { name: "Home", url: SITE_URL },
            { name: hub.title, url },
          ]),
          ...(faqSchema ? [faqSchema] : []),
        ]}
      />

      <StageRoot>
        <StageBootScript />
        <ResourceHero
          navLinks={navLinks}
          trail={[{ name: "Home", href: "/" }, { name: hub.title }]}
          eyebrow="Sos Stays · For hosts"
          title={hub.title}
          intro={hub.intro}
        >
          <HubSearch
            entries={searchEntries}
            prompts={{ researching: hub.researching.searchPrompts, hosting: hub.hosting.searchPrompts }}
          />
          <StageQuestion question={hub.stageQuestion} labels={labels} />
        </ResourceHero>

        <StageBar labels={labels} />

        <div className="mx-auto max-w-6xl px-4 sm:px-8">
          {/* Both lead-ins are always here; the stage decides which is first. */}
          <StageOrder
            className="flex flex-col"
            items={[
              {
                id: "lead-researching",
                r: 0,
                h: 1,
                node: (
                  <LeadBlock
                    id="start-here"
                    config={hub.researching}
                    numbered
                    guideHref={GUIDE_PATHS.researching}
                    guideLabel={`Read the full guide: ${hub.researching.guideTitle}`}
                  />
                ),
              },
              {
                id: "lead-hosting",
                r: 1,
                h: 0,
                node: (
                  <LeadBlock
                    id="quick-fixes"
                    config={hub.hosting}
                    numbered={false}
                    keyDates={hub.keyDates}
                    keyDatesLastChecked={hub.keyDatesLastChecked}
                    guideHref={GUIDE_PATHS.hosting}
                    guideLabel={`Read the full guide: ${hub.hosting.guideTitle}`}
                  />
                ),
              },
            ]}
          />
        </div>

        <StageOrder
          className="flex flex-col"
          items={hub.sections.map((section, i) => ({
            id: section.slug,
            r: researchingRank[section.slug],
            h: hostingRank[section.slug],
            node: (
              <SectionBlock section={section} tint={i % 2 === 0} next={resolveNextStep(section, orderSections(hub, null))} />
            ),
          }))}
        />
      </StageRoot>

      <FitForm heading={hub.formHeading} intro={hub.formIntro} />

      <div className="pt-20">
        <FaqSection id="faq" eyebrow="Questions" heading="About the Host Resource Hub" items={hub.faqs} centered />
      </div>
    </main>
  );
}
