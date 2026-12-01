import { notFound } from "next/navigation";
import { client } from "@/sanity/client";
import { PRIVACY_POLICY_QUERY } from "@/sanity/queries";
import { buildMetadata } from "@/sanity/metadata";
import { portableTextToMarkdownSource } from "@/sanity/portableText";
import { HeroNav } from "@/components/HeroNav";
import { MarkdownContent } from "@/components/MarkdownContent";
import { getGuestSiteNavLinks } from "@/lib/navLinks";
import type { Metadata } from "next";
import { JsonLd, buildWebPageSchema, buildTopLevelBreadcrumb } from "@/sanity/jsonld";

export const revalidate = 60;

export async function generateMetadata(): Promise<Metadata> {
  const page = await client.fetch(PRIVACY_POLICY_QUERY);
  if (!page) return {};
  return buildMetadata(
    {
      ...page.seo,
      title: "Privacy Policy & GDPR Data Protection | Sos Stays Ireland",
      description:
        "Read the Sos Stays privacy policy to learn how we collect, use, share, and protect your data for enquiries and bookings, and understand your GDPR rights.",
    },
    "/privacy-policy",
  );
}

export default async function PrivacyPolicyPage() {
  const [page, siteNavLinks] = await Promise.all([
    client.fetch(PRIVACY_POLICY_QUERY),
    getGuestSiteNavLinks(),
  ]);
  if (!page) notFound();

  return (
    <>
      <HeroNav links={siteNavLinks} ctaHref="/#stays" ctaLabel="Find your break" sticky />
      <JsonLd
        data={[
          buildWebPageSchema({ type: "WebPage", path: "/privacy-policy", name: "Privacy Policy", description: "How Sos Stays collects, uses, and protects your personal data when you browse or book a stay with us.", dateModified: page.lastUpdated ?? undefined }),
          buildTopLevelBreadcrumb("/privacy-policy", "Privacy Policy"),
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
