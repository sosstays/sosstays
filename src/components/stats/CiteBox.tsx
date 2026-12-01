import type { Stat } from "@/lib/stats/types";
import { apaCitation, plainCitation } from "@/lib/stats/format";
import { CopyButton } from "./CopyButton";

export function CiteBox({ stat }: { stat: Stat }) {
  const apa = apaCitation(stat);
  const plain = plainCitation(stat);
  return (
    <section aria-labelledby="cite-heading" className="rounded-2xl border border-border-subtle bg-light-forest-green p-6">
      <h2 id="cite-heading" className="font-serif text-2xl font-semibold text-forest-green">
        Cite this
      </h2>
      <p className="mt-2 text-sm text-near-black/70">
        Credit the original source first. Sos Stays compiled the figure and links to where it was published.
      </p>
      <div className="mt-5 space-y-5">
        <div>
          <h3 className="text-sm font-semibold text-near-black">APA style</h3>
          <p className="mt-1.5 rounded-lg bg-white/70 p-3 text-sm break-words text-near-black">{apa}</p>
          <div className="mt-2">
            <CopyButton text={apa} label="Copy APA citation" />
          </div>
        </div>
        <div>
          <h3 className="text-sm font-semibold text-near-black">Plain text</h3>
          <p className="mt-1.5 rounded-lg bg-white/70 p-3 text-sm break-words text-near-black">{plain}</p>
          <div className="mt-2">
            <CopyButton text={plain} label="Copy plain-text citation" />
          </div>
        </div>
      </div>
    </section>
  );
}
