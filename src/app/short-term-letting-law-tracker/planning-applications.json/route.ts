import { getTrackerData } from "@/lib/tracker/data";
import { sinceStart } from "@/lib/tracker/compute";
import { buildTrackerJson } from "@/lib/tracker/feeds";

// The counted planning applications as JSON, with totals and the method.
export const revalidate = 60;

export async function GET() {
  const data = await getTrackerData();
  if (!data.hub?.title || sinceStart(data).length === 0) return Response.json({ error: "Not found" }, { status: 404 });
  return Response.json(buildTrackerJson(data), { headers: { "Access-Control-Allow-Origin": "*" } });
}
