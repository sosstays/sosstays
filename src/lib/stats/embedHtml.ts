import type { Stat } from "./types";
import { BRAND, GRAPHIC_MOTION_CSS, esc, renderStatSvg } from "./svg";

// The whole HTML document served by an /embed route: one graphic, a
// visible attribution link and nothing else. Shared by the statistics hub
// (/embed/stat/<slug>) and the law tracker (/embed/tracker/<id>).
//
// The attribution is an ordinary link under the graphic: brand-name anchor
// text, normal attributes, nothing hidden.

const SCRIPT = `(function(){var el=document.querySelector('[data-stat-motion]');if(!el)return;function run(){el.setAttribute('data-run','')}if(!('IntersectionObserver' in window)||matchMedia('(prefers-reduced-motion: reduce)').matches){run();return}var io=new IntersectionObserver(function(e){if(e[0].isIntersecting){io.disconnect();run()}});io.observe(el)})();`;

export function embedDocument(
  stat: Stat,
  options: { pageUrl: string; attributionText: string; dataLabel: string; dataUrl: string }
): string {
  return `<!doctype html>
<html lang="en-IE">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, follow">
<link rel="canonical" href="${esc(options.pageUrl)}">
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
<a href="${esc(options.pageUrl)}" target="_blank" rel="noopener">${esc(options.attributionText)}</a>
<span>Data: <a href="${esc(options.dataUrl)}" target="_blank" rel="noopener">${esc(options.dataLabel)}</a></span>
</figcaption>
</figure>
<script>${SCRIPT}</script>
</body>
</html>`;
}

export const EMBED_HEADERS = {
  "Content-Type": "text/html; charset=utf-8",
  "X-Robots-Tag": "noindex, follow",
  // Any site may frame an embed; nothing else on the site allows it.
  "Content-Security-Policy": "frame-ancestors *",
};
