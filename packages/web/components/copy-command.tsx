"use client";

import { useState } from "react";

export function CopyCommand({ command, tone = "dark" }: { command: string; tone?: "dark" | "soft" }) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(command);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      setCopied(false);
    }
  }

  const tones = {
    dark: "bg-ink/90 text-[#F4F2F0]",
    soft: "bg-soft text-ink",
  };

  return (
    <div className={`flex w-full min-w-0 items-center gap-3 rounded-full py-2 pl-5 pr-2 ${tones[tone]}`}>
      <code className="min-w-0 overflow-x-auto whitespace-nowrap font-mono text-[13px]">{command}</code>
      <button
        type="button"
        onClick={copy}
        className="shrink-0 rounded-full bg-paper px-3 py-1.5 text-xs font-medium text-ink hover:bg-red-50"
      >
        {copied ? "Copied" : "Copy"}
      </button>
    </div>
  );
}
