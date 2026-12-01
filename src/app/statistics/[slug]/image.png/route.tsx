import { ImageResponse } from "next/og";
import { getStatsData } from "@/lib/stats/data";
import { CARD_HEIGHT, CARD_WIDTH, loadCardFonts, statCardElement } from "@/lib/stats/card";

// /statistics/<slug>/image.png: the infographic rendered on the server,
// with the original source and the Sos Stays credit line drawn into it.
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
  const fonts = await loadCardFonts();
  return new ImageResponse(statCardElement(stat), {
    width: CARD_WIDTH,
    height: CARD_HEIGHT,
    ...(fonts.length > 0 ? { fonts } : {}),
    headers: { "Content-Disposition": `inline; filename="${slug}.png"` },
  });
}
