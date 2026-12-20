"use client";
import { useState } from "react";
import { Check, Copy } from "lucide-react";
const commands = "pnpm install --frozen-lockfile\npnpm setup:local\npnpm dev";
export function Commands() {
  const [notice, setNotice] = useState("");
  function copy() {
    if (!navigator.clipboard) return setNotice("Select the commands to copy");
    navigator.clipboard.writeText(commands).then(
      () => setNotice("Copied"),
      () => setNotice("Select the commands to copy"),
    );
  }
  return (
    <div className="overflow-hidden rounded-2xl border border-white/10 bg-[#151626] p-5 text-white shadow-xl shadow-black/5 sm:p-6">
      <div className="flex items-center justify-between border-b border-white/10 pb-3 font-mono text-xs text-[#c5c6e4]">
        <span>Terminal</span>
        <button
          onClick={copy}
          className="inline-flex items-center gap-2 text-white"
          aria-live="polite"
        >
          {notice === "Copied" ? <Check size={15} /> : <Copy size={15} />}
          {notice || "Copy"}
        </button>
      </div>
      <pre className="mt-4 whitespace-pre-wrap text-xs leading-7 sm:text-sm">
        <code>{commands}</code>
      </pre>
    </div>
  );
}
