import { getStatsData } from "@/lib/stats/data";
import { buildStatsCsv } from "@/lib/stats/feeds";

// /statistics.csv: every published figure with its source, date and link.
// Cached like the pages, and refreshed by the Sanity webhook
// (src/app/api/revalidate/route.ts) when a figure is published.
export const revalidate = 60;

export async function GET() {
  const { current } = await getStatsData();
  if (current.length === 0) return new Response("Not found", { status: 404 });
  return new Response(buildStatsCsv(current), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": 'inline; filename="sos-stays-irish-short-term-rental-statistics.csv"',
      "Access-Control-Allow-Origin": "*",
    },
  });
}
