import type { Stat } from "@/lib/stats/types";
import { renderStatSvg, validSeries } from "@/lib/stats/svg";
import { formatSourceDate, sourceLabel } from "@/lib/stats/format";
import { StatMotion } from "./StatMotion";

// The full infographic for one statistic, drawn from its Sanity data. The
// picture has a text alternative (<title>/<desc> in the SVG) and, under
// it, the same numbers as a real table, so nothing is available only as a
// drawing.
export function StatGraphic({ stat, showTable = true }: { stat: Stat; showTable?: boolean }) {
  const series = validSeries(stat);
  return (
    <StatMotion as="figure" className="m-0">
      <div dangerouslySetInnerHTML={{ __html: renderStatSvg(stat) }} />
      {showTable && (
        <details className="mt-3 rounded-lg border border-border-subtle bg-bright-cream px-4 py-3 text-sm">
          <summary className="font-semibold text-forest-green focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-forest-green">
            View the data as a table
          </summary>
          <div className="mt-3 overflow-x-auto">
            <table className="w-full min-w-[320px] border-collapse text-left">
              <caption className="pb-2 text-left text-near-black/70">
                {stat.title}. {stat.periodLabel}, {stat.geographyName}. Source: {sourceLabel(stat)},{" "}
                {formatSourceDate(stat.sourceDate, stat.sourceDatePrecision)}.
              </caption>
              <thead>
                <tr className="border-b border-sage-grey/50">
                  <th scope="col" className="py-2 pr-4 font-semibold">
                    Measure
                  </th>
                  <th scope="col" className="py-2 font-semibold">
                    Value
                  </th>
                </tr>
              </thead>
              <tbody>
                {series.length > 0 ? (
                  series.map((point) => (
                    <tr key={point.label} className="border-b border-sage-grey/25">
                      <th scope="row" className="py-2 pr-4 font-normal">
                        {point.label}
                      </th>
                      <td className="py-2 tabular-nums">{point.display}</td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <th scope="row" className="py-2 pr-4 font-normal">
                      {stat.title}
                    </th>
                    <td className="py-2 tabular-nums">{stat.value}</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </details>
      )}
    </StatMotion>
  );
}
