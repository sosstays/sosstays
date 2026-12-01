import { getStatsData } from "@/lib/stats/data";
import { BRAND, GRAPHIC_MOTION_CSS, esc, renderStatSvg } from "@/lib/stats/svg";
import { ATTRIBUTION_TEXT, sourceLabel, statUrl } from "@/lib/stats/format";

// /embed/stat/<slug>: one statistic's graphic for other sites to show in
// an <iframe>. A Route Handler rather than a page on purpose: the root
// layout wraps every page in the site's nav, footer and scripts, and an
// embed must carry none of that. The response is one small HTML document
// with the SVG inline, about 2 KB of CSS and a few lines of script.
//
// This is the only part of the site that may be framed by other origins
// (see next.config.ts). It is noindex, with a canonical pointing at the
// statistic's real page, so embeds never compete with it in search.
//
// The attribution is an ordinary visible link under the graphic.

export const revalidate = 60;

// No paths are built ahead of time (the list lives in Sanity), but
// declaring this lets each one be rendered once on first request and then
// served from cache until revalidated, instead of on every request.
export async function generateStaticParams() {
  return [];
}

const SCRIPT = `(function(){var el=document.querySelector('[data-stat-motion]');if(!el)return;function run(){el.setAttribute('data-run','')}if(!('IntersectionObserver' in window)||matchMedia('(prefers-reduced-motion: reduce)').matches){run();return}var io=new IntersectionObserver(function(e){if(e[0].isIntersecting){io.disconnect();run()}});io.observe(el)})();`;

export async function GET(_request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const stat = (await getStatsData()).stats.find((s) => s.slug === slug);
  if (!stat) return new Response("Not found", { status: 404, headers: { "X-Robots-Tag": "noindex" } });

  const page = statUrl(stat.slug);
  const html = `<!doctype html>
<html lang="en-IE">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, follow">
<link rel="canonical" href="${esc(page)}">
<title>${esc(`${stat.value}: ${stat.title}`)} | Sos Stays</title>
<style>
*{box-sizing:border-box}
html,body{margin:0;padding:0;background:transparent}
body{font-family:Poppins,'Helvetica Neue',Arial,sans-serif;color:${BRAND.ink};padding:4px}
figure{margin:0;max-width:800px;margin-inline:auto}
.sg-svg{display:block;width:100%;height:auto}
figcaption{font-size:13px;line-height:1.5;padding:8px 4px 2px;display:flex;flex-wrap:wrap;gap:4px 14px;justify-content:space-between}
a{color:${BRAND.forest};text-decoration:underline;text-underline-offset:2px}
a:focus-visible{outline:2px solid ${BRAND.forest};outline-offset:2px}
${GRAPHIC_MOTION_CSS}
</style>
</head>
<body>
<figure data-stat-motion>
${renderStatSvg(stat, { idPrefix: "embed" })}
<figcaption>
<a href="${esc(page)}" target="_blank" rel="noopener">${esc(ATTRIBUTION_TEXT)}</a>
<span>Data: <a href="${esc(stat.sourceUrl)}" target="_blank" rel="noopener">${esc(sourceLabel(stat))}</a></span>
</figcaption>
</figure>
<script>${SCRIPT}</script>
</body>
</html>`;

  return new Response(html, {
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "X-Robots-Tag": "noindex, follow",
      // Any site may frame an embed; nothing else on the site allows it.
      "Content-Security-Policy": "frame-ancestors *",
    },
  });
}
