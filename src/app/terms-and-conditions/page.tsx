import { notFound } from "next/navigation";
import { client } from "@/sanity/client";
import { TERMS_PAGE_QUERY } from "@/sanity/queries";
import { buildMetadata } from "@/sanity/metadata";
import { portableTextToMarkdownSource } from "@/sanity/portableText";
import { HeroNav } from "@/components/HeroNav";
import { MarkdownContent } from "@/components/MarkdownContent";
import { getGuestSiteNavLinks } from "@/lib/navLinks";
import type { Metadata } from "next";
import { JsonLd, buildWebPageSchema, buildTopLevelBreadcrumb } from "@/sanity/jsonld";

export const revalidate = 60;

export async function generateMetadata(): Promise<Metadata> {
  const page = await client.fetch(TERMS_PAGE_QUERY);
  if (!page) return {};
  return buildMetadata(
    {
      ...page.seo,
      title: "Terms and Conditions for Direct Bookings in Ireland",
      description:
        "Read the Sos Stays terms and conditions for direct bookings, payments, cancellations, refunds, check-in and property rules. Review before booking.",
    },
    "/terms-and-conditions",
  );
}

export default async function TermsAndConditionsPage() {
  const [page, siteNavLinks] = await Promise.all([
    client.fetch(TERMS_PAGE_QUERY),
    getGuestSiteNavLinks(),
  ]);
  if (!page) notFound();

  return (
    <>
      <HeroNav links={siteNavLinks} ctaHref="/#stays" ctaLabel="Find your break" sticky />
      <JsonLd
        data={[
          buildWebPageSchema({ type: "WebPage", path: "/terms-and-conditions", name: "Terms & Conditions", description: "The terms and conditions governing bookings and use of the Sos Stays website and services.", dateModified: page.lastUpdated ?? undefined }),
          buildTopLevelBreadcrumb("/terms-and-conditions", "Terms & Conditions"),
        ]}
      />
      <main className="min-h-screen bg-cream font-sans">
        <div className="mx-auto max-w-3xl px-4 py-12">
          <h1 className="font-serif text-4xl font-semibold text-forest-green">{page.title}</h1>
          {page.lastUpdated && (
            <p className="mt-2 text-sm text-near-black/60">
              Last updated{" "}
              {new Date(page.lastUpdated).toLocaleDateString("en-IE", {
                year: "numeric",
                month: "long",
                day: "numeric",
              })}
            </p>
          )}

          <div className="mt-8">
            <MarkdownContent source={portableTextToMarkdownSource(page.body)} />
          </div>
        </div>
      </main>
    </>
  );
}
