import { renderStatSvg } from "@/lib/stats/svg";
import { getTrackerData } from "@/lib/tracker/data";
import { GRAPHIC_IDS, buildTrackerGraphic, type GraphicId } from "@/lib/tracker/graphics";

// A tracker chart as a standalone SVG.
export const revalidate = 60;

export async function generateStaticParams() {
  return [];
}

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const data = await getTrackerData();
  const graphic = data.hub?.title && (GRAPHIC_IDS as readonly string[]).includes(id) ? buildTrackerGraphic(id as GraphicId, data) : null;
  if (!graphic) return new Response("Not found", { status: 404 });
  return new Response('<?xml version="1.0" encoding="UTF-8"?>\n' + renderStatSvg(graphic, { idPrefix: "dl" }), {
    headers: {
      "Content-Type": "image/svg+xml; charset=utf-8",
      "Content-Disposition": 'inline; filename="short-term-letting-' + id + '.svg"',
      "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
