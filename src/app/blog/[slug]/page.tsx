import { notFound } from "next/navigation";
import Image from "next/image";
import Link from "next/link";
import { PortableText } from "next-sanity";
import { client } from "@/sanity/client";
import { BLOG_POST_QUERY, SITE_SETTINGS_QUERY } from "@/sanity/queries";
import { urlFor } from "@/sanity/image";
import { buildMetadata, SITE_URL } from "@/sanity/metadata";
import { JsonLd, authorUrl, buildArticleSchema, buildBreadcrumbSchema, buildFaqSchema } from "@/sanity/jsonld";
import { createBlogBodyComponents, extractBlogHeadings } from "@/sanity/portableText";
import { estimateReadingTime } from "@/sanity/readingTime";
import { HeroNav } from "@/components/HeroNav";
import { Button } from "@/components/Button";
import { ShareArticleButtons } from "@/components/ShareArticleButtons";
import { NewsletterSignup } from "@/components/NewsletterSignup";
import { DisqusComments } from "@/components/DisqusComments";
import { BlogPostListItem } from "@/components/BlogPostListItem";
import { BespokeTripCta } from "@/components/BespokeTripCta";
import { FaqSection } from "@/components/FaqSection";
import { getGuestSiteNavLinks } from "@/lib/navLinks";
import { Reveal } from "@/components/Reveal";
import { Eyebrow } from "@/components/Eyebrow";
import { StatsHubPromo } from "@/components/stats/StatsHubPromo";
import { BlogToc } from "@/components/BlogToc";
import { TrackerPromo } from "@/components/tracker/TrackerPromo";
import { getPostHubSection } from "@/lib/resources/data";
import type { Metadata } from "next";

export const revalidate = 60;

type Props = { params: Promise<{ slug: string }> };

const dateFormatter = new Intl.DateTimeFormat("en-IE", {
  year: "numeric",
  month: "long",
  day: "numeric",
});

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const post = await client.fetch(BLOG_POST_QUERY, { slug });
  if (!post) return {};
  return buildMetadata(post.seo, `/blog/${slug}`, {
    publishedTime: post.publishedAt,
    modifiedTime: post._updatedAt,
    // article:author is a profile URL where the post has an author page,
    // otherwise the site itself (posts credited to the team).
    authors: [post.authorRef?.slug ? authorUrl(post.authorRef.slug) : SITE_URL],
  });
}

export default async function BlogPostPage({ params }: Props) {
  const { slug } = await params;
  const [post, siteSettings, siteNavLinks] = await Promise.all([
    client.fetch(BLOG_POST_QUERY, { slug }),
    client.fetch(SITE_SETTINGS_QUERY),
    getGuestSiteNavLinks(),
  ]);
  if (!post) notFound();
  // Set when the Host Resource Hub lists this post in one of its sections.
  const hubSection = await getPostHubSection(post._id, slug);

  const breadcrumbSchema = buildBreadcrumbSchema([
    { name: "Home", url: SITE_URL },
    { name: "Blog", url: `${SITE_URL}/blog` },
    { name: post.title, url: `${SITE_URL}/blog/${slug}` },
  ]);
  const faqSchema = buildFaqSchema(post.faqs);

  const authorName = post.authorRef?.name || siteSettings?.siteName || "Sos Stays";
  const authorRole: string | undefined = post.authorRef?.role;
  const authorImage = post.authorRef?.photo?.asset ? post.authorRef.photo : undefined;
  const authorHref = post.authorRef?.slug ? `/authors/${post.authorRef.slug}` : null;
  // Only worth showing once the post has genuinely been revised — not for
  // the publish-day tweaks every post gets.
  const DAY_MS = 24 * 60 * 60 * 1000;
  const showUpdated =
    post.publishedAt &&
    post._updatedAt &&
    new Date(post._updatedAt).getTime() - new Date(post.publishedAt).getTime() > DAY_MS;
  const readingTime = estimateReadingTime(post.body);
  const { headings, hasTypedToc } = extractBlogHeadings(post.body);
  const primaryTag: string | undefined = post.tags?.[0];
  const relatedPosts = (post.relatedPosts ?? []).filter((p: any) => p.coverImage || p.title);

  return (
    <>
      <JsonLd data={buildArticleSchema(post, siteSettings)} />
      <JsonLd data={breadcrumbSchema} />
      {faqSchema && <JsonLd data={faqSchema} />}
      <HeroNav links={siteNavLinks} ctaHref="/#stays" ctaLabel="Find your break" sticky />

      <main className="bg-cream font-sans text-near-black">
        {/* BREADCRUMB */}
        <div className="mx-auto flex max-w-6xl items-center gap-2 px-4 pt-10 text-[13px] text-near-black/60 sm:px-8">
          <Link href="/" className="hover:text-forest-green">Home</Link>
          <span>·</span>
          <Link href="/blog" className="hover:text-forest-green">Blog</Link>
          {primaryTag && (
            <>
              <span>·</span>
              <span className="font-medium text-forest-green">{primaryTag}</span>
            </>
          )}
        </div>

        {/* HEADER */}
        <header className="mx-auto max-w-6xl px-4 pt-5 sm:px-8">
          <Reveal as="h1" className="max-w-3xl font-serif text-4xl leading-[1.05] font-bold tracking-tight text-forest-green sm:text-5xl">
            {post.title}
          </Reveal>
          <div className="mt-6 flex flex-wrap items-center gap-4 text-[13px] text-near-black/60">
            <div className="flex items-center gap-2.5">
              {authorImage?.asset ? (
                <div className="relative h-8 w-8 flex-none overflow-hidden rounded-full">
                  <Image
                    src={urlFor(authorImage).width(64).height(64).url()}
                    alt={authorImage.alt || authorName}
                    fill
                    className="object-cover"
                  />
                </div>
              ) : (
                <div className="flex h-8 w-8 flex-none items-center justify-center rounded-full bg-light-forest-green text-xs font-semibold text-forest-green">
                  {authorName.charAt(0)}
                </div>
              )}
              {authorHref ? (
                <Link href={authorHref} className="font-medium text-[#1C1C1C] hover:text-forest-green">
                  {authorName}
                </Link>
              ) : (
                <span className="font-medium text-[#1C1C1C]">{authorName}</span>
              )}
            </div>
            {primaryTag && (
              <span className="rounded-full bg-light-forest-green px-3.5 py-1.5 text-xs font-semibold text-forest-green">
                {primaryTag}
              </span>
            )}
            <span>{readingTime} min read</span>
            {post.publishedAt && (
              <time dateTime={post.publishedAt}>{dateFormatter.format(new Date(post.publishedAt))}</time>
            )}
            {showUpdated && (
              <span>
                Last updated: <time dateTime={post._updatedAt}>{dateFormatter.format(new Date(post._updatedAt))}</time>
              </span>
            )}
          </div>
        </header>

        {/* TWO-COLUMN LAYOUT */}
        <div className="mx-auto grid max-w-6xl grid-cols-1 gap-10 px-4 pt-9 sm:px-8 lg:grid-cols-[minmax(0,1fr)_300px] lg:gap-14">
          {/* LEFT: hero + body */}
          <div className="min-w-0">
            {post.coverImage && (
              <div className="relative mb-11 aspect-[16/9] overflow-hidden rounded-lg">
                <Image
                  src={urlFor(post.coverImage).width(1200).height(675).url()}
                  alt={post.coverImage.alt || post.tags?.[0] || post.title}
                  fill
                  className="object-cover"
                  priority
                />
              </div>
            )}

            <BlogToc headings={headings} articleId="blog-article" showCard={!hasTypedToc} />

            <article id="blog-article" className="max-w-none">
              <PortableText value={post.body} components={createBlogBodyComponents(post.body)} />
            </article>

            {hubSection && (
              <p className="mt-10 rounded-lg bg-light-forest-green px-5 py-4 text-sm leading-relaxed text-near-black/80">
                Part of the{" "}
                <Link href="/resources" className="font-semibold text-forest-green underline underline-offset-2">
                  Host Resource Hub
                </Link>
                . More like this in{" "}
                <Link
                  href={`/resources/${hubSection.slug}`}
                  className="font-semibold text-forest-green underline underline-offset-2"
                >
                  {hubSection.title} resources for hosts
                </Link>
                .
              </p>
            )}

            {/* AUTHOR BYLINE */}
            <div className="mt-14 flex items-center gap-3.5 border-t border-sage-grey/30 pt-7">
              {authorImage?.asset ? (
                <div className="relative h-12 w-12 flex-none overflow-hidden rounded-full">
                  <Image
                    src={urlFor(authorImage).width(96).height(96).url()}
                    alt={authorImage.alt || authorName}
                    fill
                    className="object-cover"
                  />
                </div>
              ) : (
                <div className="flex h-12 w-12 flex-none items-center justify-center rounded-full bg-light-forest-green text-sm font-semibold text-forest-green">
                  {authorName.charAt(0)}
                </div>
              )}
              <div>
                <p className="text-sm font-semibold text-[#1C1C1C]">
                  Written by{" "}
                  {authorHref ? (
                    <Link href={authorHref} className="underline underline-offset-2 hover:text-forest-green">
                      {authorName}
                    </Link>
                  ) : (
                    authorName
                  )}
                </p>
                {authorRole && <p className="text-[13px] text-near-black/60">{authorRole}</p>}
              </div>
            </div>

            <div className="mt-14">
              <FaqSection
                id="faq"
                eyebrow="FAQ"
                heading="Questions worth answering"
                items={post.faqs}
                maxWidth="none"
                padded={false}
              />
            </div>

            <DisqusComments
              url={`${SITE_URL}/blog/${slug}`}
              identifier={post._id}
              title={post.title}
            />
          </div>

          {/* RIGHT: sidebar */}
          <Reveal as="aside" delay={150} className="h-fit rounded-lg bg-light-forest-green p-7 lg:sticky lg:top-24">
            <div className="mb-9 border-b border-sage-grey/30 pb-9">
              <NewsletterSignup />
            </div>

            {post.promotedProperty && (
              <div className="mb-9 border-b border-sage-grey/30 pb-9">
                <p className="mb-4 text-[13px] font-semibold text-forest-green">Featured stay</p>
                <Link
                  href={`/stays/${post.promotedProperty.slug}`}
                  className="group block overflow-hidden rounded-lg bg-cream"
                >
                  {post.promotedProperty.coverImage ? (
                    <div className="relative aspect-[4/3] overflow-hidden">
                      <Image
                        src={urlFor(post.promotedProperty.coverImage).width(600).height(450).url()}
                        alt={post.promotedProperty.coverImage.alt || post.promotedProperty.name}
                        fill
                        className="object-cover transition-transform group-hover:scale-105"
                      />
                    </div>
                  ) : (
                    <div className="aspect-[4/3] bg-light-sage/25" />
                  )}
                  <div className="p-4">
                    {post.promotedProperty.location && (
                      <p className="mb-1 text-[11px] font-medium tracking-widest text-forest-green uppercase">
                        {post.promotedProperty.location}
                      </p>
                    )}
                    <p className="mb-1.5 text-[15px] font-semibold text-[#1C1C1C] group-hover:text-forest-green">
                      {post.promotedProperty.name}
                    </p>
                    {post.promotedProperty.shortDescription && (
                      <p className="mb-3 line-clamp-2 text-[13px] leading-relaxed text-near-black/65">
                        {post.promotedProperty.shortDescription}
                      </p>
                    )}
                    <span className="text-[13px] font-semibold text-forest-green underline underline-offset-2">
                      View stay
                    </span>
                  </div>
                </Link>
              </div>
            )}

            <div className="mb-9">
              <p className="mb-4 text-[13px] font-semibold text-forest-green">Share this article</p>
              <ShareArticleButtons url={`${SITE_URL}/blog/${slug}`} title={post.title} />
            </div>

            {post.tags && post.tags.length > 0 && (
              <div className="mb-9">
                <p className="mb-4 text-[13px] font-semibold text-forest-green">All tags</p>
                <div className="flex flex-wrap gap-2.5">
                  {post.tags.map((tag: string) => (
                    <span
                      key={tag}
                      className="rounded-full bg-cream px-3.5 py-2 text-xs font-medium text-[#1C1C1C]"
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {relatedPosts.length > 0 && (
              <div className="mb-9 last:mb-0">
                <p className="mb-4 text-[13px] font-semibold text-forest-green">Related blogs</p>
                <div className="flex flex-col gap-4">
                  {relatedPosts.map((related: any) => (
                    <BlogPostListItem key={related._id} post={related} />
                  ))}
                </div>
              </div>
            )}

            {/* Host-facing posts point at the statistics hub; guest posts
                keep the trip-planning card only. */}
            {post.tags?.includes("landlord") && (
              <div className="mb-9 last:mb-0 empty:hidden">
                <StatsHubPromo variant="sidebar" />
              </div>
            )}
            {post.tags?.includes("landlord") && (
              <div className="mb-9 last:mb-0 empty:hidden">
                <TrackerPromo variant="sidebar" />
              </div>
            )}

            <div className="mb-9 last:mb-0">
              <BespokeTripCta variant="compact" />
            </div>

            {post.relatedAreaGuides && post.relatedAreaGuides.length > 0 && (
              <div>
                <p className="mb-4 text-[13px] font-semibold text-forest-green">Explore more</p>
                <ul className="flex flex-col gap-2.5">
                  {post.relatedAreaGuides.map((guide: any) => (
                    <li key={guide._id}>
                      <Link
                        href={`/areas/${guide.slug}`}
                        className="text-[13px] font-medium text-forest-green underline underline-offset-2"
                      >
                        {guide.areaName}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </Reveal>
        </div>

        {/* LANDLORD CTA — maroon per the owner-context accent color */}
        <section className="mt-24 bg-maroon px-8 py-28 text-center sm:px-14">
          <div className="mx-auto max-w-xl">
            <Eyebrow className="mb-4" tone="sage" delay={0}>For landlords</Eyebrow>
            <Reveal as="h2" delay={120} className="mb-5 font-serif text-4xl leading-tight font-bold tracking-tight text-cream sm:text-5xl">
              Got a place worth minding?
            </Reveal>
            <Reveal as="p" delay={220} className="mb-9 text-lg leading-relaxed text-cream/85">
              Send your SOS. We&apos;ll sort the stay — guests, calendar, cleaning, the lot.
            </Reveal>
            <Reveal delay={320}>
              <Button link="/landlords" variant="secondary" color="cream" animateColor="maroon">
                Talk to us
              </Button>
            </Reveal>
          </div>
        </section>
      </main>
    </>
  );
}
