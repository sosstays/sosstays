import { readFile } from "node:fs/promises";
import { join } from "node:path";
import type { ReactElement } from "react";
import type { Stat } from "./types";
import { BRAND, effectiveChartType, validSeries, wrapText } from "./svg";
import { WATERMARK_TEXT, sourceLine } from "./format";

// The PNG download of a statistic, laid out for next/og's ImageResponse
// (flexbox only, every multi-child box needs display:flex). It shows the
// same things as the SVG in svg.ts: figure, chart, original source with
// its date, and the Sos Stays credit line that travels with every copy.

export const CARD_WIDTH = 1200;
export const CARD_HEIGHT = 750;

type Font = { name: string; data: Buffer; weight: 400 | 600; style: "normal" };

let fontsPromise: Promise<Font[]> | null = null;

// Brand fonts from src/assets/fonts. If they can't be read on a host, the
// image still renders in ImageResponse's built-in font rather than failing.
export function loadCardFonts(): Promise<Font[]> {
  fontsPromise ??= (async () => {
    const dir = join(process.cwd(), "src/assets/fonts");
    try {
      const [regular, semibold, serif] = await Promise.all([
        readFile(join(dir, "poppins-latin-400-normal.woff")),
        readFile(join(dir, "poppins-latin-600-normal.woff")),
        readFile(join(dir, "playfair-display-latin-600-normal.woff")),
      ]);
      return [
        { name: "Poppins", data: regular, weight: 400, style: "normal" },
        { name: "Poppins", data: semibold, weight: 600, style: "normal" },
        { name: "Playfair Display", data: serif, weight: 600, style: "normal" },
      ] satisfies Font[];
    } catch (error) {
      console.error("Statistics card fonts could not be loaded", error);
      return [];
    }
  })();
  return fontsPromise;
}

const clip = (text: string, max: number) => (text.length > max ? text.slice(0, max - 1).trimEnd() + "…" : text);

const context = (stat: Stat) => [stat.periodLabel, stat.geographyName].filter(Boolean).join(" · ");

function Donut({ stat }: { stat: Stat }) {
  const pct = Math.max(0, Math.min(100, stat.numericValue ?? 0));
  const r = 130;
  const c = 2 * Math.PI * r;
  return (
    <div style={{ display: "flex", alignItems: "center", flexGrow: 1, gap: 70 }}>
      <div style={{ display: "flex", position: "relative", width: 320, height: 320, alignItems: "center", justifyContent: "center" }}>
        <svg width="320" height="320" viewBox="0 0 320 320" style={{ position: "absolute", top: 0, left: 0 }}>
          <circle cx="160" cy="160" r={r} fill="none" stroke={BRAND.paleSage} strokeWidth="42" />
          <circle
            cx="160"
            cy="160"
            r={r}
            fill="none"
            stroke={BRAND.forest}
            strokeWidth="42"
            strokeDasharray={String(c)}
            strokeDashoffset={String(c * (1 - pct / 100))}
            transform="rotate(-90 160 160)"
          />
        </svg>
        <div style={{ display: "flex", fontFamily: "Playfair Display", fontWeight: 600, fontSize: stat.value.length <= 6 ? 62 : 42, color: BRAND.forest }}>
          {stat.value}
        </div>
      </div>
      <div style={{ display: "flex", flexDirection: "column", flexGrow: 1, flexShrink: 1, flexBasis: 0 }}>
        <div style={{ display: "flex", fontSize: 40, fontWeight: 600, lineHeight: 1.25 }}>{stat.unitLabel || stat.title}</div>
        <div style={{ display: "flex", fontSize: 26, color: BRAND.muted, marginTop: 18 }}>{context(stat)}</div>
      </div>
    </div>
  );
}

function Bars({ stat }: { stat: Stat }) {
  const rows = validSeries(stat).slice(0, 8);
  const max = Math.max(...rows.map((p) => p.value), 0) || 1;
  const barHeight = rows.length <= 3 ? 52 : rows.length <= 5 ? 38 : 28;
  return (
    <div style={{ display: "flex", flexDirection: "column", flexGrow: 1, justifyContent: "center", gap: rows.length <= 3 ? 28 : 14 }}>
      {rows.map((point) => (
        <div key={point.label} style={{ display: "flex", alignItems: "center" }}>
          <div style={{ display: "flex", width: 300, justifyContent: "flex-end", paddingRight: 22, fontSize: 23, fontWeight: point.highlight ? 600 : 400 }}>
            {clip(point.label, 22)}
          </div>
          <div style={{ display: "flex", width: 560, height: barHeight, backgroundColor: "#EEF3E6", borderRadius: 8 }}>
            <div
              style={{
                display: "flex",
                width: point.value > 0 ? Math.max(5, (point.value / max) * 560) : 0,
                height: barHeight,
                backgroundColor: point.highlight ? BRAND.forest : BRAND.lightSage,
                borderRadius: 8,
              }}
            />
          </div>
          <div style={{ display: "flex", paddingLeft: 22, fontSize: 23, fontWeight: 600, color: point.highlight ? BRAND.forest : BRAND.ink }}>
            {point.display}
          </div>
        </div>
      ))}
    </div>
  );
}

// A trend as columns, oldest to newest: ImageResponse lays out boxes, not
// lines, so the weekly series is drawn as bars of the same values.
function Columns({ stat }: { stat: Stat }) {
  const points = validSeries(stat).slice(-26);
  const max = Math.max(...points.map((p) => p.value), 0) || 1;
  const labelEvery = Math.ceil(points.length / 7);
  return (
    <div style={{ display: "flex", flexGrow: 1, alignItems: "flex-end", justifyContent: "space-between", padding: "20px 10px 0" }}>
      {points.map((point, i) => (
        <div key={point.label + i} style={{ display: "flex", flexDirection: "column", alignItems: "center", width: Math.floor(1000 / points.length) }}>
          <div style={{ display: "flex", fontSize: 17, fontWeight: 600, height: 24, color: BRAND.ink }}>
            {points.length <= 13 || point.highlight ? point.display : ""}
          </div>
          <div
            style={{
              display: "flex",
              width: "72%",
              height: point.value > 0 ? Math.max(4, (point.value / max) * 230) : 0,
              backgroundColor: point.highlight ? BRAND.forest : BRAND.lightSage,
              borderRadius: 5,
            }}
          />
          <div style={{ display: "flex", justifyContent: "center", fontSize: 15, height: 22, marginTop: 6, color: BRAND.muted, whiteSpace: "nowrap" }}>
            {i % labelEvery === 0 ? clip(point.label, 8) : ""}
          </div>
        </div>
      ))}
    </div>
  );
}

function BigNumber({ stat }: { stat: Stat }) {
  const size = stat.value.length <= 6 ? 190 : stat.value.length <= 10 ? 150 : stat.value.length <= 16 ? 112 : 84;
  return (
    <div style={{ display: "flex", flexDirection: "column", flexGrow: 1, alignItems: "center", justifyContent: "center" }}>
      <div style={{ display: "flex", fontFamily: "Playfair Display", fontWeight: 600, fontSize: size, color: BRAND.forest, lineHeight: 1.1 }}>
        {stat.value}
      </div>
      {stat.unitLabel ? (
        <div style={{ display: "flex", fontSize: 32, fontWeight: 600, marginTop: 14, textAlign: "center" }}>{stat.unitLabel}</div>
      ) : null}
      <div style={{ display: "flex", fontSize: 25, color: BRAND.muted, marginTop: 12 }}>{context(stat)}</div>
    </div>
  );
}

export function statCardElement(stat: Stat): ReactElement {
  const type = effectiveChartType(stat);
  const hasSeries = type === "bar" || type === "comparison" || type === "trend";
  const titleLines = wrapText(stat.title, hasSeries ? 46 : 64, 2);
  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        width: "100%",
        height: "100%",
        backgroundColor: BRAND.brightCream,
        border: "3px solid " + BRAND.border,
        borderRadius: 32,
        padding: "52px 60px 40px",
        fontFamily: "Poppins",
        color: BRAND.ink,
      }}
    >
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
        <div style={{ display: "flex", flexDirection: "column", flexGrow: 1, flexShrink: 1, flexBasis: 0 }}>
          <div style={{ display: "flex", fontSize: 20, fontWeight: 600, letterSpacing: 2.4, color: BRAND.forest }}>
            {[stat.category?.title ?? "Statistic", stat.graphic?.badge].filter(Boolean).join(" · ").toUpperCase()}
          </div>
          <div style={{ display: "flex", flexDirection: "column", marginTop: 12 }}>
            {titleLines.map((line) => (
              <div key={line} style={{ display: "flex", fontSize: 32, fontWeight: 600, lineHeight: 1.28 }}>
                {line}
              </div>
            ))}
          </div>
        </div>
        {hasSeries ? (
          <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", paddingLeft: 30 }}>
            <div style={{ display: "flex", fontFamily: "Playfair Display", fontWeight: 600, fontSize: stat.value.length <= 10 ? 66 : 46, color: BRAND.forest, lineHeight: 1.1 }}>
              {stat.value}
            </div>
            <div style={{ display: "flex", fontSize: 20, color: BRAND.muted, marginTop: 6 }}>{clip(context(stat), 40)}</div>
          </div>
        ) : null}
      </div>

      {type === "donut" ? <Donut stat={stat} /> : type === "trend" ? <Columns stat={stat} /> : hasSeries ? <Bars stat={stat} /> : <BigNumber stat={stat} />}

      <div style={{ display: "flex", flexDirection: "column", borderTop: "2px solid " + BRAND.border, paddingTop: 20 }}>
        <div style={{ display: "flex", fontSize: 22, fontWeight: 600 }}>{clip(stat.graphic?.dataLine ?? "Data: " + sourceLine(stat), 92)}</div>
        <div style={{ display: "flex", fontSize: 20, color: BRAND.muted, marginTop: 6 }}>{clip(stat.graphic?.credit ?? WATERMARK_TEXT, 100)}</div>
      </div>
    </div>
  );
}
