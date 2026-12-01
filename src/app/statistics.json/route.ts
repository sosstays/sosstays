import { getStatsData, latestUpdate } from "@/lib/stats/data";
import { buildStatsJson } from "@/lib/stats/feeds";

// /statistics.json: the same published figures as the CSV, with each
// figure's chart series and image links. See feeds.ts for the shape.
export const revalidate = 60;

export async function GET() {
  const data = await getStatsData();
  if (data.current.length === 0) return Response.json({ error: "Not found" }, { status: 404 });
  return Response.json(buildStatsJson(data.current, latestUpdate(data)), {
    headers: { "Access-Control-Allow-Origin": "*" },
  });
}
