"use client";

import { useState } from "react";

export function CopyCode({ code, label = "Join code" }: { code: string; label?: string }) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      setCopied(false);
    }
  }

  return (
    <button
      type="button"
      onClick={copy}
      className="group inline-flex items-center gap-2 border border-line-2 bg-paper px-2.5 py-1.5 transition hover:border-navy"
      aria-label={`${label}: ${code}. Copy to clipboard`}
    >
      <span className="label" style={{ fontSize: 9 }}>
        {label}
      </span>
      <span className="font-mono text-[13px] tracking-[0.22em] text-ink">{code}</span>
      <span className="font-mono text-[9px] uppercase tracking-[0.12em] text-ink-soft group-hover:text-navy">
        {copied ? "copied" : "copy"}
      </span>
    </button>
  );
}
