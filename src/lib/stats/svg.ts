import type { Stat, StatChartPoint, StatChartType } from "./types";
import { WATERMARK_TEXT, graphicAltText, sourceLine } from "./format";

// Draws a statistic's infographic as a self-contained SVG string, straight
// from its Sanity fields. The same markup is used inline on the stat page
// (where globals.css animates the .sg-* parts), inside the /embed route
// and as the SVG download, so the three can never disagree. The source,
// its date and the Sos Stays credit are part of the picture itself and so
// travel with every copy of it.
//
// Pure string building, no React: it also has to run in a Route Handler.

export const BRAND = {
  forest: "#4A5D48",
  deepForest: "#3F5240",
  lightSage: "#ACC196",
  paleSage: "#E3ECD8",
  cream: "#FEFEE3",
  brightCream: "#FFFEF2",
  maroon: "#472D30",
  border: "#DDE3D3",
  ink: "#171917",
  muted: "#5B625B",
} as const;

export const GRAPHIC_WIDTH = 800;
export const GRAPHIC_HEIGHT = 500;

const SANS = "var(--font-poppins, Poppins), 'Helvetica Neue', Arial, sans-serif";
const SERIF = "var(--font-playfair, 'Playfair Display'), Georgia, 'Times New Roman', serif";

export const esc = (text: unknown) =>
  String(text ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

// Greedy word wrap by character count: SVG has no text layout of its own.
export function wrapText(text: string, maxChars: number, maxLines: number): string[] {
  const words = text.trim().split(/\s+/);
  const lines: string[] = [];
  let line = "";
  for (const word of words) {
    const next = line ? `${line} ${word}` : word;
    if (next.length <= maxChars || !line) {
      line = next;
    } else {
      lines.push(line);
      line = word;
    }
  }
  if (line) lines.push(line);
  if (lines.length <= maxLines) return lines;
  const kept = lines.slice(0, maxLines);
  kept[maxLines - 1] = `${kept[maxLines - 1].slice(0, Math.max(0, maxChars - 1)).trimEnd()}…`;
  return kept;
}

const clip = (text: string, max: number) => (text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text);

// A chart type is only honoured when the data it needs is there; anything
// else falls back to the plain big number rather than drawing a wrong or
// empty chart.
export function effectiveChartType(stat: Stat): StatChartType {
  const type = stat.chartType ?? "big-number";
  const series = validSeries(stat);
  if (type === "donut") {
    const n = stat.numericValue;
    return typeof n === "number" && n >= 0 && n <= 100 && stat.unit === "percent" ? "donut" : "big-number";
  }
  if (type === "comparison") return series.length === 2 ? "comparison" : series.length > 2 ? "bar" : "big-number";
  if (type === "bar" || type === "trend") return series.length >= 2 ? type : "big-number";
  return "big-number";
}

export function validSeries(stat: Stat): StatChartPoint[] {
  return (stat.chartSeries ?? []).filter(
    (p) => p && typeof p.value === "number" && Number.isFinite(p.value) && p.value >= 0 && p.label && p.display
  );
}

const text = (
  x: number,
  y: number,
  content: string,
  attrs: { size: number; weight?: number; fill?: string; anchor?: "start" | "middle" | "end"; serif?: boolean; extra?: string }
) =>
  `<text x="${x}" y="${y}" font-size="${attrs.size}" font-weight="${attrs.weight ?? 400}" fill="${attrs.fill ?? BRAND.ink}" text-anchor="${attrs.anchor ?? "start"}" style="font-family:${attrs.serif ? SERIF : SANS}"${attrs.extra ? ` ${attrs.extra}` : ""}>${esc(content)}</text>`;

const valueSize = (value: string, sizes: [number, number, number, number]) =>
  value.length <= 6 ? sizes[0] : value.length <= 10 ? sizes[1] : value.length <= 16 ? sizes[2] : sizes[3];

const contextLine = (stat: Stat) => [stat.periodLabel, stat.geographyName].filter(Boolean).join(" · ");

function bigNumber(stat: Stat): string {
  const size = valueSize(stat.value, [128, 100, 76, 56]);
  const label = wrapText(stat.unitLabel ?? "", 46, 2);
  return [
    text(400, 290, stat.value, { size, weight: 600, fill: BRAND.forest, anchor: "middle", serif: true, extra: 'data-countup=""' }),
    ...label.map((line, i) => text(400, 336 + i * 28, line, { size: 21, weight: 500, anchor: "middle" })),
    text(400, 346 + label.length * 28, contextLine(stat), { size: 16, fill: BRAND.muted, anchor: "middle" }),
  ].join("");
}

function donut(stat: Stat): string {
  const pct = Math.max(0, Math.min(100, stat.numericValue ?? 0));
  const r = 96;
  const c = 2 * Math.PI * r;
  const label = wrapText(stat.unitLabel || stat.title, 26, 4);
  const size = valueSize(stat.value, [44, 34, 24, 20]);
  const top = 280 - (label.length * 32) / 2;
  return [
    `<circle cx="210" cy="270" r="${r}" fill="none" stroke="${BRAND.paleSage}" stroke-width="30"/>`,
    `<circle class="sg-arc" cx="210" cy="270" r="${r}" fill="none" stroke="${BRAND.forest}" stroke-width="30" stroke-dasharray="${c.toFixed(2)}" stroke-dashoffset="${(c * (1 - pct / 100)).toFixed(2)}" style="--sg-len:${c.toFixed(2)}" transform="rotate(-90 210 270)"/>`,
    text(210, 270 + size * 0.35, stat.value, { size, weight: 600, fill: BRAND.forest, anchor: "middle", serif: true, extra: 'data-countup=""' }),
    ...label.map((line, i) => text(360, top + i * 32, line, { size: 25, weight: 600 })),
    text(360, top + label.length * 32 + 4, contextLine(stat), { size: 16, fill: BRAND.muted }),
  ].join("");
}

function bars(stat: Stat, series: StatChartPoint[]): string {
  const rows = series.slice(0, 8);
  const max = Math.max(...rows.map((p) => p.value), 0) || 1;
  const areaTop = 150;
  const areaHeight = 250;
  const rowH = Math.min(84, areaHeight / rows.length);
  const barH = Math.max(12, Math.min(44, rowH * 0.56));
  const offset = areaTop + (areaHeight - rowH * rows.length) / 2;
  const labelX = 236;
  const barX = 250;
  const maxW = 360;
  return rows
    .map((p, i) => {
      const cy = offset + rowH * i + rowH / 2;
      const w = p.value > 0 ? Math.max(3, (p.value / max) * maxW) : 0;
      const fill = p.highlight ? BRAND.forest : BRAND.lightSage;
      return [
        text(labelX, cy + 5, clip(p.label, 24), { size: 15, weight: p.highlight ? 600 : 400, anchor: "end" }),
        `<rect x="${barX}" y="${(cy - barH / 2).toFixed(1)}" width="${maxW}" height="${barH.toFixed(1)}" rx="5" fill="${BRAND.paleSage}" opacity="0.55"/>`,
        `<rect class="sg-bar" x="${barX}" y="${(cy - barH / 2).toFixed(1)}" width="${w.toFixed(1)}" height="${barH.toFixed(1)}" rx="5" fill="${fill}" style="--sg-i:${i}"/>`,
        text(barX + maxW + 14, cy + 5, p.display, { size: 15, weight: 600, fill: p.highlight ? BRAND.forest : BRAND.ink, extra: `class="sg-fade" style="--sg-i:${i}"` }),
      ].join("");
    })
    .join("");
}

function trend(stat: Stat, series: StatChartPoint[]): string {
  // Up to half a year of weekly points. Past ten, value labels are dropped
  // (the data table under the chart has them) and axis labels are thinned.
  const pts = series.slice(-26);
  const dense = pts.length > 10;
  const labelEvery = Math.ceil(pts.length / 7);
  const max = Math.max(...pts.map((p) => p.value), 0) || 1;
  const x0 = 90;
  const x1 = 710;
  const yTop = 180;
  const yBase = 370;
  const step = pts.length > 1 ? (x1 - x0) / (pts.length - 1) : 0;
  const xy = pts.map((p, i) => [x0 + step * i, yBase - (p.value / max) * (yBase - yTop)] as const);
  const path = xy.map(([x, y], i) => `${i === 0 ? "M" : "L"}${x.toFixed(1)} ${y.toFixed(1)}`).join(" ");
  return [
    `<line x1="${x0 - 20}" y1="${yBase}" x2="${x1 + 20}" y2="${yBase}" stroke="${BRAND.border}" stroke-width="2"/>`,
    `<path class="sg-line" d="${path}" fill="none" stroke="${BRAND.forest}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" pathLength="1" stroke-dasharray="1" stroke-dashoffset="0"/>`,
    ...xy.map(([x, y], i) =>
      [
        `<circle class="sg-fade" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${pts[i].highlight ? 8 : dense ? 4 : 6}" fill="${pts[i].highlight ? BRAND.maroon : BRAND.forest}" style="--sg-i:${dense ? 0 : i}"/>`,
        dense && !pts[i].highlight ? "" : text(x, y - 16, pts[i].display, { size: 14, weight: 600, anchor: "middle", extra: `class="sg-fade" style="--sg-i:${dense ? 0 : i}"` }),
        dense && i % labelEvery !== 0 && i !== pts.length - 1 ? "" : text(x, yBase + 24, clip(pts[i].label, 14), { size: 13, fill: BRAND.muted, anchor: "middle" }),
      ].join("")
    ),
  ].join("");
}

export function renderStatSvg(stat: Stat, options: { idPrefix?: string } = {}): string {
  const type = effectiveChartType(stat);
  const series = validSeries(stat);
  const id = `${options.idPrefix ?? "sg"}-${stat.slug}`;
  const hasSideValue = type === "bar" || type === "comparison" || type === "trend";
  const titleLines = wrapText(stat.title, hasSideValue ? 44 : 62, 2);
  const eyebrow = [stat.category?.title ?? "Statistic", stat.graphic?.badge].filter(Boolean).join(" · ").toUpperCase();

  const body =
    type === "donut" ? donut(stat) : type === "trend" ? trend(stat, series) : hasSideValue ? bars(stat, series) : bigNumber(stat);

  const header = [
    text(40, 54, eyebrow, { size: 13, weight: 600, fill: BRAND.forest, extra: 'letter-spacing="1.6"' }),
    ...titleLines.map((line, i) => text(40, 88 + i * 28, line, { size: 21, weight: 600 })),
    hasSideValue
      ? [
          text(760, 92, stat.value, {
            size: valueSize(stat.value, [50, 42, 32, 26]),
            weight: 600,
            fill: BRAND.forest,
            anchor: "end",
            serif: true,
            extra: 'data-countup=""',
          }),
          text(760, 118, clip(contextLine(stat), 40), { size: 13, fill: BRAND.muted, anchor: "end" }),
        ].join("")
      : "",
  ].join("");

  const footer = [
    `<line x1="40" y1="428" x2="760" y2="428" stroke="${BRAND.border}" stroke-width="1.5"/>`,
    text(40, 455, clip(stat.graphic?.dataLine ?? `Data: ${sourceLine(stat)}`, 92), { size: 14, weight: 500 }),
    text(40, 478, clip(stat.graphic?.credit ?? WATERMARK_TEXT, 100), { size: 13, fill: BRAND.muted }),
  ].join("");

  return [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${GRAPHIC_WIDTH} ${GRAPHIC_HEIGHT}" width="${GRAPHIC_WIDTH}" height="${GRAPHIC_HEIGHT}" role="img" aria-labelledby="${id}-t ${id}-d" class="sg-svg">`,
    `<title id="${id}-t">${esc(`${stat.value}: ${stat.title}`)}</title>`,
    `<desc id="${id}-d">${esc(graphicAltText(stat))}</desc>`,
    `<rect x="1" y="1" width="${GRAPHIC_WIDTH - 2}" height="${GRAPHIC_HEIGHT - 2}" rx="22" fill="${BRAND.brightCream}" stroke="${BRAND.border}" stroke-width="2"/>`,
    header,
    body,
    footer,
    "</svg>",
  ].join("");
}

// Small decorative chart for the hub's tiles and cards. The number beside
// it carries the meaning, so this is hidden from assistive tech.
export function renderMiniChart(stat: Stat, tone: "light" | "dark" = "light"): string {
  const type = effectiveChartType(stat);
  const strong = tone === "dark" ? BRAND.lightSage : BRAND.forest;
  const soft = tone === "dark" ? "rgba(254,254,227,0.18)" : BRAND.paleSage;
  const quiet = tone === "dark" ? "rgba(172,193,150,0.5)" : BRAND.lightSage;
  if (type === "donut") {
    const pct = Math.max(0, Math.min(100, stat.numericValue ?? 0));
    const r = 26;
    const c = 2 * Math.PI * r;
    return `<svg viewBox="0 0 68 68" width="68" height="68" aria-hidden="true" focusable="false"><circle cx="34" cy="34" r="${r}" fill="none" stroke="${soft}" stroke-width="10"/><circle class="sg-arc" cx="34" cy="34" r="${r}" fill="none" stroke="${strong}" stroke-width="10" stroke-linecap="round" stroke-dasharray="${c.toFixed(2)}" stroke-dashoffset="${(c * (1 - pct / 100)).toFixed(2)}" style="--sg-len:${c.toFixed(2)}" transform="rotate(-90 34 34)"/></svg>`;
  }
  if (type === "bar" || type === "comparison" || type === "trend") {
    const rows = validSeries(stat).slice(0, 5);
    const max = Math.max(...rows.map((p) => p.value), 0) || 1;
    const h = 68;
    const gap = 5;
    const barH = (h - gap * (rows.length - 1)) / rows.length;
    return `<svg viewBox="0 0 110 ${h}" width="84" height="52" preserveAspectRatio="none" aria-hidden="true" focusable="false">${rows
      .map(
        (p, i) =>
          `<rect class="sg-bar" x="0" y="${(i * (barH + gap)).toFixed(1)}" width="${(p.value > 0 ? Math.max(3, (p.value / max) * 110) : 0).toFixed(1)}" height="${barH.toFixed(1)}" rx="3" fill="${p.highlight ? strong : quiet}" style="--sg-i:${i}"/>`
      )
      .join("")}</svg>`;
  }
  return "";
}

// The animation rules for .sg-* parts. Kept here (not only in globals.css)
// because the /embed route is a bare HTML document with no site stylesheet.
// With scripting off or reduced motion on, nothing is hidden or moved: the
// finished chart is simply there.
export const GRAPHIC_MOTION_CSS = `
@media (scripting: enabled) and (prefers-reduced-motion: no-preference) {
  [data-stat-motion] .sg-bar { transform-box: fill-box; transform-origin: left center; transition: transform 900ms cubic-bezier(0.16,1,0.3,1) calc(var(--sg-i, 0) * 70ms); }
  [data-stat-motion] .sg-arc { transition: stroke-dashoffset 1200ms cubic-bezier(0.16,1,0.3,1); }
  [data-stat-motion] .sg-line { transition: stroke-dashoffset 1400ms ease-out; }
  [data-stat-motion] .sg-fade { transition: opacity 500ms ease-out calc(300ms + var(--sg-i, 0) * 70ms); }
  [data-stat-motion]:not([data-run]) .sg-bar { transform: scaleX(0); }
  [data-stat-motion]:not([data-run]) .sg-arc { stroke-dashoffset: var(--sg-len); }
  [data-stat-motion]:not([data-run]) .sg-line { stroke-dashoffset: 1; }
  [data-stat-motion]:not([data-run]) .sg-fade { opacity: 0; }
}
`;
