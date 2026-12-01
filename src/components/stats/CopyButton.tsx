"use client";

import { useState } from "react";

// Copies a fixed string and confirms it, both visibly and to screen
// readers (aria-live). Falls back to selecting nothing and saying so if
// the Clipboard API is unavailable.
export function CopyButton({ text, label, className }: { text: string; label: string; className?: string }) {
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setState("copied");
    } catch {
      setState("failed");
    }
    setTimeout(() => setState("idle"), 2400);
  }

  return (
    <button
      type="button"
      onClick={copy}
      className={
        className ??
        "inline-flex min-h-11 items-center justify-center rounded-full border border-forest-green px-4 py-2 text-sm font-semibold text-forest-green transition-colors hover:bg-forest-green hover:text-cream focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-forest-green"
      }
    >
      <span aria-live="polite">
        {state === "copied" ? "Copied" : state === "failed" ? "Copy failed: select the text instead" : label}
      </span>
    </button>
  );
}
