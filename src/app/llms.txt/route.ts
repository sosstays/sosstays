import { client } from "@/sanity/client";
import { LLMS_TXT_QUERY } from "@/sanity/queries";
import { COMMISSION_RANGE_FULL, MAINTENANCE_AUTHORITY_EUR } from "@/lib/businessFacts";

import { MARKET, SITE_URL } from "@/lib/market";
import { getStatsData } from "@/lib/stats/data";
import { formatDate, formatSourceDate, sourceLabel } from "@/lib/stats/format";
import { getTrackerData } from "@/lib/tracker/data";
import { asOfDate, sinceStart, summarise } from "@/lib/tracker/compute";
import { getResourceHub } from "@/lib/resources/data";
import { GUIDE_PATHS } from "@/lib/resources/order";

// Legal/commercial facts that live in the real world, not the CMS —
// update here if they change, no Sanity field for these.
const CRO_NUMBER = "746631";
const REGISTER_OPEN_DATE = "1 December 2026";
const REGISTER_DEADLINE = "31 December 2026";

type Entry = { _type: string; href: string; title: string; summary: string };

const SOCIAL_LABELS: Record<string, string> = {
  instagram: "Instagram",
  facebook: "Facebook",
  tiktok: "TikTok",
  linkedin: "LinkedIn",
  x: "X (Twitter)",
  youtube: "YouTube",
  tripadvisor: "TripAdvisor",
  googlebusiness: "Google Business Profile",
  reddit: "Reddit",
  quora: "Quora",
  whatsapp: "WhatsApp",
};

function linkLine(title: string, href: string, summary?: string) {
  const label = title || href;
  const line = `- [${label}](${SITE_URL}${href})`;
  return summary ? `${line} — ${summary}` : line;
}

// The copy below is Ireland-specific (CRO number, island of Ireland), so
// India has no llms.txt until it gets its own.
export async function GET() {
  if (MARKET !== "ie") return new Response("Not found", { status: 404 });

  const [{ settings, entries }, statsData, trackerData, resourceHub] = await Promise.all([
    client.fetch(LLMS_TXT_QUERY),
    getStatsData(),
    getTrackerData(),
    getResourceHub(),
  ]);

  // The law tracker: listed once its hub document is published. The count
  // line says what it is (our keyword-matched count), from when and as of
  // when, so it is never mistaken for an official statistic.
  const trackerApps = sinceStart(trackerData);
  const trackerTotals = summarise(trackerApps);
  const trackerBase = `${SITE_URL}/short-term-letting-law-tracker`;
  const trackerPlanningLines =
    trackerApps.length === 0
      ? []
      : [
          `- [Planning applications tracker](${trackerBase}/planning-applications) — ${trackerTotals.received} planning applications for short-term letting received by Irish planning authorities between ${formatDate(trackerData.startDate)} and ${formatDate(asOfDate(trackerData))} (${trackerTotals.granted} granted, ${trackerTotals.refused} refused so far). This is a Sos Stays calculation by keyword matching in the Department of Housing, Local Government and Heritage's National Planning Applications data (CC BY 4.0), not an official statistic.`,
          `- [Applications as CSV](${trackerBase}/planning-applications.csv)`,
          `- [Applications as JSON](${trackerBase}/planning-applications.json)`,
        ];
  const trackerSection = !trackerData.hub?.title
    ? ""
    : [
        "## Short-Term Letting Law Tracker (Ireland)",
        "Tracks Ireland's short-term letting rules: where the law stands, every legal milestone with its official source, and a weekly-updated list of planning applications for short-term letting. General information, not legal advice.",
        "",
        `- [Law tracker](${trackerBase}) — status panel, key dates and deadlines`,
        `- [Timeline of legal milestones](${trackerBase}/timeline)`,
        `- [Methodology, known gaps and corrections](${trackerBase}/methodology)`,
        ...trackerPlanningLines,
        ...trackerData.milestones
          .slice(0, 12)
          .map((m) => `- ${formatDate(m.date)}: ${m.title}${m.confirmed ? "" : " (reported, not confirmed)"} (Source: ${m.sourceName}, ${m.sourceUrl})`),
        "",
        "",
      ].join("\n");

  // The statistics hub: listed only once it has published figures. Each
  // line is a figure's own answer sentence, which already names its source.
  const statsSection =
    statsData.current.length === 0
      ? ""
      : `## Irish Short-Term Rental Statistics
A citable set of facts and figures on short-term lets in Ireland. Every figure is reproduced exactly as its original source states it and links to that source. When quoting one, credit the original source named in the line, then Sos Stays.

- [Statistics hub](${SITE_URL}/statistics) — all figures, searchable, by category
- [All figures as CSV](${SITE_URL}/statistics.csv)
- [All figures as JSON](${SITE_URL}/statistics.json)
- [Methodology and correction policy](${SITE_URL}/statistics/methodology)
${statsData.current
  .map(
    (s) =>
      `- [${s.title}: ${s.value}](${SITE_URL}/statistics/${s.slug}) — ${s.statement} (Source: ${sourceLabel(s)}, ${formatSourceDate(s.sourceDate, s.sourceDatePrecision)})`
  )
  .join("\n")}

`;

  const siteName = settings?.siteName || "Sos Stays";
  const businessName = settings?.businessName || "Sos Stays";
  const contactEmail = settings?.contactEmail || "info@sosstays.com";
  const socialLinks: { platform: string; url: string }[] = settings?.socialLinks || [];

  const byType = new Map<string, Entry[]>();
  for (const entry of entries as Entry[]) {
    const list = byType.get(entry._type) ?? [];
    list.push(entry);
    byType.set(entry._type, list);
  }

  const stays = byType.get("propertyPage") ?? [];
  const landlordPages = byType.get("landlordPage") ?? [];
  const areas = byType.get("areaGuide") ?? [];
  const blogPosts = byType.get("blogPost") ?? [];

  const guestLines = [
    `- [Browse stays](${SITE_URL}/#stays)`,
    ...stays.map((s) => linkLine(s.title, s.href, s.summary)),
    `- [Area guides](${SITE_URL}/areas) — local guides to the regions Sos Stays covers`,
    ...areas.map((a) => linkLine(a.title, a.href, a.summary)),
    `- [Blog](${SITE_URL}/blog) — stories and guides for the region`,
    ...blogPosts.map((p) => linkLine(p.title, p.href, p.summary)),
  ].join("\n");

  const landlordLines = [
    `- Commission: ${COMMISSION_RANGE_FULL}`,
    `- No setup fee, no monthly retainer — commission-only, paid only when the property earns`,
    `- Maintenance authority up to €${MAINTENANCE_AUTHORITY_EUR} per instance without owner approval`,
    `- Owners can block off personal-use dates at any time, with no minimum commitment`,
    ...landlordPages.map((l) => linkLine(l.title, l.href, l.summary)),
  ].join("\n");

  // Host Resource Hub: only once it is published.
  const resourceBlock = resourceHub
    ? `
## Host Resource Hub
${resourceHub.intro}

${[
  linkLine(resourceHub.title, "/resources", "the full hub, every section on one page"),
  linkLine(resourceHub.researching.guideTitle, GUIDE_PATHS.researching, "a reading path for people researching short-term letting"),
  linkLine(resourceHub.hosting.guideTitle, GUIDE_PATHS.hosting, "practical guides for people already hosting"),
  ...resourceHub.sections.map((section) => linkLine(section.title, `/resources/${section.slug}`, section.intro)),
].join("\n")}
`
    : "";

  const socialLines = socialLinks
    .map((s) => `- ${SOCIAL_LABELS[s.platform] || s.platform}: ${s.url}`)
    .join("\n");

  const body = `# ${siteName}

> Short-term rental property management and direct-booking holiday stays across Ireland.

## Overview
${siteName} (${businessName}, CRO ${CRO_NUMBER}) is a full-service short-term rental property management company operating across the island of Ireland. Sos manages properties end-to-end on behalf of owners — guest communication, pricing, cleaning coordination, and maintenance — for a commission on what the property earns, with no setup fee or monthly retainer. Guests can book directly through ${SITE_URL.replace("https://", "")} or via Airbnb, Booking.com, and Vrbo. "Sós" is the Irish word for a break.

## For Guests
Sos Stays lists real, individually managed properties — not a marketplace of unmanaged listings. Every property is properly looked after, with self check-in, stocked kitchens, and direct guest support.

${guestLines}

## For Property Owners / Landlords
Sos Stays manages properties for self-managing Airbnb and short-term rental hosts across Ireland who want full management without giving up ownership or control.

${landlordLines}
${resourceBlock}
${statsSection}${trackerSection}## Coverage Area
Ireland-wide — Sos Stays manages properties across the island of Ireland, with an established base of managed properties in Co. Louth, Co. Meath, and Co. Down.

## Regulatory Context
Ireland's Short-Term Letting Register (Fáilte Ireland) opens for registration ${REGISTER_OPEN_DATE}, with a compliance deadline of ${REGISTER_DEADLINE}.

## Contact
- Website: ${SITE_URL}
- Email: ${contactEmail}
${socialLines}

## Links
- Sitemap: ${SITE_URL}/sitemap.xml
- Privacy policy: ${SITE_URL}/privacy-policy
- Terms & conditions: ${SITE_URL}/terms-and-conditions
`;

  return new Response(body, {
    headers: {
      "Content-Type": "text/markdown; charset=utf-8",
    },
  });
}
