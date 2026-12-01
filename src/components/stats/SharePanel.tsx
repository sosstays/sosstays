import type { Stat } from "@/lib/stats/types";
import { apaCitation, embedSnippet, statPath } from "@/lib/stats/format";
import { CopyButton } from "./CopyButton";

const LINK_BUTTON =
  "inline-flex min-h-11 items-center justify-center rounded-full bg-forest-green px-4 py-2 text-sm font-semibold text-cream transition-colors hover:bg-deep-forest focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-forest-green";

// Download, embed and cite, in one place. The downloads are plain links to
// server-rendered files, so they work without JavaScript; the embed code
// is shown in full so it can be selected by hand if copying is blocked.
export type ShareLinks = { png: string; svg: string; snippet: string; citation: string; filename: string; heading?: string };

export function SharePanel({ stat, custom }: { stat: Stat; custom?: ShareLinks }) {
  const snippet = custom?.snippet ?? embedSnippet(stat);
  const png = custom?.png ?? `${statPath(stat.slug)}/image.png`;
  const svg = custom?.svg ?? `${statPath(stat.slug)}/image.svg`;
  const filename = custom?.filename ?? stat.slug;
  const fieldId = `embed-code-${filename}`;
  return (
    <section aria-labelledby={`share-heading-${filename}`} className="rounded-2xl border border-border-subtle bg-bright-cream p-6">
      <h2 id={`share-heading-${filename}`} className="font-serif text-2xl font-semibold text-forest-green">
        {custom?.heading ?? "Share this statistic"}
      </h2>
      <p className="mt-2 text-sm text-near-black/70">
        Free to use with a credit. Every download carries the original source and a Sos Stays credit line.
      </p>
      <div className="mt-5 flex flex-wrap gap-3">
        <a href={png} download={`${filename}.png`} className={LINK_BUTTON}>
          Download PNG
        </a>
        <a href={svg} download={`${filename}.svg`} className={LINK_BUTTON}>
          Download SVG
        </a>
        <CopyButton text={snippet} label="Copy embed code" />
        <CopyButton text={custom?.citation ?? apaCitation(stat)} label="Copy citation" />
      </div>
      <label htmlFor={fieldId} className="mt-6 block text-sm font-semibold text-near-black">
        Embed code
      </label>
      <textarea
        id={fieldId}
        readOnly
        rows={4}
        value={snippet}
        className="mt-2 w-full rounded-lg border border-sage-grey/60 bg-white p-3 font-mono text-xs text-near-black focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-forest-green"
      />
      <p className="mt-2 text-xs text-near-black/60">
        The code shows the graphic in a frame with a visible link back to this page underneath.
      </p>
    </section>
  );
}
