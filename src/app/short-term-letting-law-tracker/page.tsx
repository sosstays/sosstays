import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { buildMetadata, SITE_URL } from "@/sanity/metadata";
import { JsonLd, buildBreadcrumbSchema, buildFaqSchema } from "@/sanity/jsonld";
import { HeroNav } from "@/components/HeroNav";
import { FaqSection } from "@/components/FaqSection";
import { getGuestSiteNavLinks } from "@/lib/navLinks";
import { formatDate } from "@/lib/stats/format";
import { statsHubIsLive } from "@/lib/stats/data";
import { StatTile } from "@/components/stats/StatTile";
import { LastUpdated, StatsBreadcrumb } from "@/components/stats/StatsChrome";
import { PLANNING_PATH, TRACKER_PATH, getTrackerData } from "@/lib/tracker/data";
import { asOfDate, sinceStart, trackerUpdated } from "@/lib/tracker/compute";
import { GRAPHIC_IDS, buildTrackerGraphic } from "@/lib/tracker/graphics";
import { CountMethod, NotAdvice, Timeline } from "@/components/tracker/TrackerParts";

export const revalidate = 60;

const FALLBACK_SEO = {
  title: "Short-Term Letting Law Tracker Ireland | Sos Stays",
  description:
    "Where Ireland's short-term letting law stands today: register dates, deadlines, legal milestones and a weekly tracker of planning applications, all sourced.",
};

export async function generateMetadata(): Promise<Metadata> {
  const { hub } = await getTrackerData();
  if (!hub?.title) return {};
  const seo = hub.seo;
  return buildMetadata(
    {
      title: seo?.title && seo.title !== hub.title ? seo.title : FALLBACK_SEO.title,
      description: seo?.description && seo.description !== hub.intro ? seo.description : FALLBACK_SEO.description,
      image: seo?.image,
      noIndex: seo?.noIndex,
    },
    TRACKER_PATH
  );
}

const LINK_ON_DARK =
  "inline-flex min-h-11 items-center rounded-full border border-cream/40 px-4 py-2 text-sm font-semibold text-cream transition-colors hover:bg-cream hover:text-deep-forest focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cream";

export default async function LawTrackerHubPage() {
  const [data, navLinks, statsLive] = await Promise.all([getTrackerData(), getGuestSiteNavLinks(), statsHubIsLive()]);
  const { hub } = data;
  if (!hub?.title) notFound();

  const today = new Date().toISOString().slice(0, 10);
  const updated = trackerUpdated(data);
  const counted = sinceStart(data);
  const tiles = counted.length > 0 ? GRAPHIC_IDS.map((id) => buildTrackerGraphic(id, data)).filter((g) => g !== null) : [];
  const statusItems = (hub.statusItems ?? []).filter((item) => item.label && item.value && item.sourceUrl);
  const lastChange = data.milestones.find((m) => m.date <= today);
  const upcoming = data.milestones.filter((m) => m.date > today).reverse();
  const recent = data.milestones.filter((m) => m.date <= today).slice(0, 5);
  const faqs = (hub.faqs ?? []).filter((f) => f.question && f.answer);
  const faqSchema = buildFaqSchema(faqs);

  return (
    <>
      <JsonLd
        data={buildBreadcrumbSchema([
          { name: "Home", url: SITE_URL },
          { name: "Short-Term Letting Law Tracker", url: `${SITE_URL}${TRACKER_PATH}` },
        ])}
      />
      {faqSchema && <JsonLd data={faqSchema} />}
      <HeroNav links={navLinks} ctaHref="/landlords" ctaLabel="For property owners" sticky />

      <main className="bg-cream font-sans text-near-black">
        <section className="bg-deep-forest text-cream">
          <div className="mx-auto max-w-7xl px-4 pt-10 pb-14 sm:px-8 sm:pb-16">
            <StatsBreadcrumb tone="dark" items={[{ name: "Home", href: "/" }, { name: "Short-Term Letting Law Tracker" }]} />
            <h1 className="mt-6 max-w-3xl font-serif text-4xl leading-[1.08] font-semibold tracking-tight sm:text-5xl">{hub.title}</h1>
            {hub.intro && <p className="mt-5 max-w-2xl text-base leading-relaxed text-cream/85 sm:text-lg">{hub.intro}</p>}
            <LastUpdated date={updated} className="mt-4 text-sm text-light-sage" />
            <div className="mt-6 flex flex-wrap gap-3">
              {counted.length > 0 && (
                <Link href={PLANNING_PATH} className={LINK_ON_DARK}>
                  Planning applications tracker
                </Link>
              )}
              <Link href={`${TRACKER_PATH}/timeline`} className={LINK_ON_DARK}>
                Full timeline
              </Link>
              <Link href={`${TRACKER_PATH}/methodology`} className={LINK_ON_DARK}>
                Methodology
              </Link>
            </div>
          </div>
        </section>

        {/* WHERE THE LAW STANDS TODAY */}
        {statusItems.length > 0 && (
          <section aria-labelledby="status-heading" className="mx-auto max-w-7xl px-4 pt-12 sm:px-8">
            <h2 id="status-heading" className="font-serif text-3xl font-semibold text-forest-green">
              Where the law stands today
            </h2>
            <dl className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
              {statusItems.map((item) => (
                <div key={item.label} className="flex flex-col rounded-2xl border border-border-subtle bg-bright-cream p-6">
                  <dt className="text-xs font-semibold tracking-widest text-near-black/60 uppercase">{item.label}</dt>
                  <dd className="mt-2 flex grow flex-col">
                    <span className="font-serif text-2xl leading-snug font-semibold text-forest-green">{item.value}</span>
                    {item.confirmed === false && (
                      <span className="mt-2 w-fit rounded-full bg-warm-cream px-2.5 py-0.5 text-xs font-semibold text-maroon">Reported, not confirmed</span>
                    )}
                    {item.detail && <span className="mt-2 text-sm leading-relaxed text-near-black/80">{item.detail}</span>}
                    <span className="mt-auto pt-4 text-xs text-near-black/65">
                      Source:{" "}
                      <a href={item.sourceUrl} rel="noopener" className="text-forest-green underline underline-offset-2">
                        {item.sourceName}
                      </a>
                      , checked <time dateTime={item.asOf}>{formatDate(item.asOf)}</time>
                    </span>
                  </dd>
                </div>
              ))}
              {lastChange && (
                <div className="flex flex-col rounded-2xl border border-border-subtle bg-light-forest-green p-6">
                  <dt className="text-xs font-semibold tracking-widest text-near-black/60 uppercase">Last change</dt>
                  <dd className="mt-2 flex grow flex-col">
                    <span className="font-serif text-2xl leading-snug font-semibold text-forest-green">{lastChange.title}</span>
                    {!lastChange.confirmed && (
                      <span className="mt-2 w-fit rounded-full bg-warm-cream px-2.5 py-0.5 text-xs font-semibold text-maroon">Reported, not confirmed</span>
                    )}
                    <span className="mt-auto pt-4 text-xs text-near-black/65">
                      <time dateTime={lastChange.date}>{formatDate(lastChange.date)}</time>. Source:{" "}
                      <a href={lastChange.sourceUrl ?? "#"} rel="noopener" className="text-forest-green underline underline-offset-2">
                        {lastChange.sourceName}
                      </a>
                    </span>
                  </dd>
                </div>
              )}
            </dl>
            <NotAdvice className="mt-5" />
          </section>
        )}

        {/* HEADLINE FIGURES */}
        {tiles.length > 0 && (
          <section aria-labelledby="figures-heading" className="mx-auto max-w-7xl px-4 pt-14 sm:px-8">
            <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-3">
              <h2 id="figures-heading" className="font-serif text-3xl font-semibold text-forest-green">
                Planning applications for short-term letting
              </h2>
              <Link href={PLANNING_PATH} className="inline-flex min-h-11 items-center text-sm font-semibold text-forest-green underline underline-offset-2">
                Open the planning applications tracker
              </Link>
            </div>
            <ul className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {tiles.map((tile) => (
                <StatTile key={tile.slug} stat={tile} href={PLANNING_PATH} sourceText={`Sos Stays calculation, provisional, as of ${formatDate(asOfDate(data))}`} />
              ))}
            </ul>
            <CountMethod data={data} className="mt-4 max-w-4xl" />
          </section>
        )}

        {/* TIMELINE */}
        {data.milestones.length > 0 && (
          <section aria-labelledby="timeline-heading" className="mx-auto max-w-7xl px-4 pt-14 sm:px-8">
            <div className="grid grid-cols-1 gap-10 lg:grid-cols-[minmax(0,1fr)_340px]">
              <div>
                <h2 id="timeline-heading" className="font-serif text-3xl font-semibold text-forest-green">
                  Recent legal milestones
                </h2>
                <div className="mt-7">
                  <Timeline milestones={recent} today={today} />
                </div>
                <p className="mt-7">
                  <Link href={`${TRACKER_PATH}/timeline`} className="font-semibold text-forest-green underline underline-offset-2">
                    See every milestone on the full timeline
                  </Link>
                </p>
              </div>
              {upcoming.length > 0 && (
                <aside aria-labelledby="upcoming-heading" className="h-fit rounded-2xl border border-border-subtle bg-bright-cream p-6">
                  <h2 id="upcoming-heading" className="font-serif text-2xl font-semibold text-forest-green">
                    Dates coming up
                  </h2>
                  <ul className="mt-4 space-y-4">
                    {upcoming.map((m) => (
                      <li key={m._id}>
                        <time dateTime={m.date} className="block text-sm font-semibold text-near-black">
                          {formatDate(m.date)}
                        </time>
                        <span className="text-sm text-near-black/85">{m.title}</span>
                        <span className="block text-xs text-near-black/65">
                          Source:{" "}
                          <a href={m.sourceUrl ?? "#"} rel="noopener" className="text-forest-green underline underline-offset-2">
                            {m.sourceName}
                          </a>
                        </span>
                      </li>
                    ))}
                  </ul>
                </aside>
              )}
            </div>
          </section>
        )}

        {/* GUIDES */}
        <section aria-labelledby="guides-heading" className="mx-auto max-w-7xl px-4 py-14 sm:px-8">
          <h2 id="guides-heading" className="font-serif text-3xl font-semibold text-forest-green">
            Guides for hosts
          </h2>
          <ul className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[...(hub.relatedLinks ?? []), ...(statsLive ? [{ label: "Irish short-term rental statistics", href: "/statistics", description: "Sourced facts and figures on the market." }] : [])]
              .filter((link) => link.href?.startsWith("/"))
              .map((link) => (
                <li key={link.href} className="relative rounded-2xl border border-border-subtle bg-bright-cream p-5 focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-forest-green hover:border-forest-green/50">
                  <Link href={link.href} className="font-semibold text-forest-green outline-none after:absolute after:inset-0 after:rounded-2xl">
                    {link.label}
                  </Link>
                  {link.description && <p className="mt-1.5 text-sm text-near-black/75">{link.description}</p>}
                </li>
              ))}
          </ul>
        </section>

        {faqs.length > 0 && <FaqSection id="faq" heading="Questions about the tracker" items={faqs} />}
      </main>
    </>
  );
}
