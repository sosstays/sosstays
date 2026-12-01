import { ImageResponse } from "next/og";
import { CARD_HEIGHT, CARD_WIDTH, loadCardFonts, statCardElement } from "@/lib/stats/card";
import { getTrackerData } from "@/lib/tracker/data";
import { GRAPHIC_IDS, buildTrackerGraphic, type GraphicId } from "@/lib/tracker/graphics";

// A tracker chart as a PNG, rebuilt from the published applications, with
// "Provisional", the data credit and the Sos Stays credit drawn in.
export const revalidate = 60;

export async function generateStaticParams() {
  return [];
}

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const data = await getTrackerData();
  const graphic = data.hub?.title && (GRAPHIC_IDS as readonly string[]).includes(id) ? buildTrackerGraphic(id as GraphicId, data) : null;
  if (!graphic) return new Response("Not found", { status: 404 });
  const fonts = await loadCardFonts();
  return new ImageResponse(statCardElement(graphic), {
    width: CARD_WIDTH,
    height: CARD_HEIGHT,
    ...(fonts.length > 0 ? { fonts } : {}),
    headers: { "Content-Disposition": 'inline; filename="short-term-letting-' + id + '.png"' },
  });
}
