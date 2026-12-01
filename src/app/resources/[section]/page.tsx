import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { buildMetadata, SITE_URL } from "@/sanity/metadata";
import { JsonLd, buildBreadcrumbSchema, buildCollectionPageSchema } from "@/sanity/jsonld";
import { getLandlordSiteNavLinks } from "@/lib/navLinks";
import { getResourceHub } from "@/lib/resources/data";
import { resolveNextStep, sectionLastChecked } from "@/lib/resources/order";
import { ResourceHero } from "@/components/resources/ResourceHero";
import { Disclaimer, FOCUS, ItemCard, NextStep, SmartLink } from "@/components/resources/parts";

export const revalidate = 60;

type Props = { params: Promise<{ section: string }> };

async function load(slug: string) {
  const hub = await getResourceHub();
  const section = hub?.sections.find((s) => s.slug === slug);
  return hub && section ? { hub, section } : null;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { section: slug } = await params;
  const data = await load(slug);
  if (!data) return {};
  const { hub, section } = data;
  return buildMetadata(
    {
      title: section.seoTitle || `${section.title}: resources for Irish hosts | Sos Stays`,
      description: section.seoDescription || section.intro,
      image: section.seoImage || hub.seoImage,
      noIndex: section.noIndex ?? hub.noIndex,
    },
    `/resources/${section.slug}`
  );
}

// Every item in one section, in the editor's order.
export default async function ResourceSectionPage({ params }: Props) {
  const { section: slug } = await params;
  const [data, navLinks] = await Promise.all([load(slug), getLandlordSiteNavLinks()]);
  if (!data) notFound();
  const { hub, section } = data;

  const hubUrl = `${SITE_URL}/resources`;
  const url = `${hubUrl}/${section.slug}`;
  const others = hub.sections.filter((s) => s !== section);

  return (
    <main className="bg-cream font-sans text-near-black">
      <JsonLd
        data={[
          buildCollectionPageSchema({
            name: section.title,
            description: section.seoDescription || section.intro,
            url,
            dateModified: section.updatedAt,
            partOf: { name: hub.title, url: hubUrl },
            items: section.items.map((item) => ({
              name: item.title,
              url: item.external ? item.href : `${SITE_URL}${item.href}`,
            })),
          }),
          buildBreadcrumbSchema([
            { name: "Home", url: SITE_URL },
            { name: hub.title, url: hubUrl },
            { name: section.title, url },
          ]),
        ]}
      />

      <ResourceHero
        navLinks={navLinks}
        trail={[{ name: "Home", href: "/" }, { name: hub.title, href: "/resources" }, { name: section.title }]}
        eyebrow="Host Resource Hub"
        title={section.title}
        intro={section.intro}
      />

      <div className="mx-auto max-w-6xl px-4 pt-10 pb-8 sm:px-8">
        {section.rulesContent && <Disclaimer lastChecked={sectionLastChecked(section)} />}

        <h2 className="mt-8 font-serif text-2xl font-bold tracking-tight text-forest-green">
          All {section.items.length} {section.title.toLowerCase()} resources
        </h2>
        <ul className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {section.items.map((item) => (
            <li key={item.id}>
              <ItemCard item={item} showChecked={section.rulesContent} />
            </li>
          ))}
        </ul>

        <NextStep next={resolveNextStep(section, hub.sections)} section={section} />

        <nav aria-labelledby="other-sections" className="mt-14 border-t border-sage-grey/40 py-10">
          <h2 id="other-sections" className="font-serif text-xl font-bold tracking-tight text-forest-green">
            More from the {hub.title}
          </h2>
          <ul className="mt-4 grid grid-cols-1 gap-x-8 gap-y-3 text-sm leading-relaxed sm:grid-cols-2">
            {others.map((other) => (
              <li key={other.slug}>
                <SmartLink href={`/resources/${other.slug}`} className={`rounded-sm font-semibold text-forest-green underline underline-offset-4 ${FOCUS}`}>
                  {other.title}
                </SmartLink>
                <span className="text-near-black/70"> — {other.intro}</span>
              </li>
            ))}
          </ul>
          <p className="mt-6 text-sm">
            <SmartLink href="/resources" className={`rounded-sm font-semibold text-maroon underline underline-offset-4 ${FOCUS}`}>
              Back to the {hub.title}
            </SmartLink>
          </p>
        </nav>
      </div>
    </main>
  );
}
