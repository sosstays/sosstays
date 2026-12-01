import { getStatsData } from "@/lib/stats/data";
import { renderStatSvg } from "@/lib/stats/svg";

// /statistics/<slug>/image.svg: the same drawing the page shows, as a
// standalone file (real text, so it stays searchable and accessible).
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
  if (!stat) return new Response("Not found", { status: 404 });
  return new Response(`<?xml version="1.0" encoding="UTF-8"?>\n${renderStatSvg(stat, { idPrefix: "dl" })}`, {
    headers: {
      "Content-Type": "image/svg+xml; charset=utf-8",
      "Content-Disposition": `inline; filename="${slug}.svg"`,
      // An SVG opened directly is a document: no scripts, no external loads.
      "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
