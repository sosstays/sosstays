import { SITE_URL } from "@/lib/market";
import { EMBED_HEADERS, embedDocument } from "@/lib/stats/embedHtml";
import { PLANNING_PATH, getTrackerData } from "@/lib/tracker/data";
import { DATASET_URL, DATA_PUBLISHER, GRAPHIC_IDS, TRACKER_ATTRIBUTION, buildTrackerGraphic, type GraphicId } from "@/lib/tracker/graphics";

// /embed/tracker/<id>: one law-tracker chart for other sites to frame.
// Same chrome-less document as /embed/stat/<slug>; /embed/* is the only
// part of the site other origins may frame (see next.config.ts).
export const revalidate = 60;

export async function generateStaticParams() {
  return [];
}

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const data = await getTrackerData();
  const graphic = data.hub?.title && (GRAPHIC_IDS as readonly string[]).includes(id) ? buildTrackerGraphic(id as GraphicId, data) : null;
  if (!graphic) return new Response("Not found", { status: 404, headers: { "X-Robots-Tag": "noindex" } });
  return new Response(
    embedDocument(graphic, {
      pageUrl: SITE_URL + PLANNING_PATH,
      attributionText: TRACKER_ATTRIBUTION,
      dataLabel: DATA_PUBLISHER + ", CC BY 4.0",
      dataUrl: DATASET_URL,
    }),
    { headers: EMBED_HEADERS }
  );
}
