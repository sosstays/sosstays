import { getTrackerData } from "@/lib/tracker/data";
import { sinceStart } from "@/lib/tracker/compute";
import { buildTrackerCsv } from "@/lib/tracker/feeds";

// The counted planning applications as CSV. Refreshed with the pages when
// the weekly job publishes (see src/app/api/revalidate/route.ts).
export const revalidate = 60;

export async function GET() {
  const data = await getTrackerData();
  if (!data.hub?.title || sinceStart(data).length === 0) return new Response("Not found", { status: 404 });
  return new Response(buildTrackerCsv(data), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": 'inline; filename="sos-stays-short-term-letting-planning-applications.csv"',
      "Access-Control-Allow-Origin": "*",
    },
  });
}
