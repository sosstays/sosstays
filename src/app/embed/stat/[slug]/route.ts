import { getStatsData } from "@/lib/stats/data";
import { EMBED_HEADERS, embedDocument } from "@/lib/stats/embedHtml";
import { ATTRIBUTION_TEXT, sourceLabel, statUrl } from "@/lib/stats/format";

// /embed/stat/<slug>: one statistic's graphic for other sites to show in
// an <iframe>. A Route Handler rather than a page on purpose: the root
// layout wraps every page in the site's nav, footer and scripts, and an
// embed must carry none of that. The response is one small HTML document
// with the SVG inline (see lib/stats/embedHtml.ts).
//
// /embed/* is the only part of the site that may be framed by other
// origins (see next.config.ts). It is noindex, with a canonical pointing
// at the statistic's real page, so embeds never compete with it in search.

export const revalidate = 60;

// No paths are built ahead of time (the list lives in Sanity), but
// declaring this lets each one be rendered once on first request and then
// served from cache until revalidated, instead of on every request.
export async function generateStaticParams() {
  return [];
}

export async function GET(_request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const stat = (await getStatsData()).stats.find((s) => s.slug === slug);
  if (!stat) return new Response("Not found", { status: 404, headers: { "X-Robots-Tag": "noindex" } });
  return new Response(
    embedDocument(stat, {
      pageUrl: statUrl(stat.slug),
      attributionText: ATTRIBUTION_TEXT,
      dataLabel: sourceLabel(stat),
      dataUrl: stat.sourceUrl,
    }),
    { headers: EMBED_HEADERS }
  );
}
