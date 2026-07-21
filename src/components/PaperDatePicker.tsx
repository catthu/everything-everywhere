"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

// Year picker for the paper landing page. BCE handled with a toggle; deep time
// just means typing a big number (the editions grid covers the fun presets).
export default function PaperDatePicker() {
  const router = useRouter();
  const [value, setValue] = useState("1969");
  const [bce, setBce] = useState(false);

  const go = (e: React.FormEvent) => {
    e.preventDefault();
    const n = Math.abs(parseInt(value, 10));
    if (!Number.isFinite(n)) return;
    router.push(`/paper/${bce ? -n : n}`);
  };

  return (
    <form onSubmit={go} className="mx-auto mt-8 flex max-w-sm items-center gap-2">
      <input
        type="number"
        value={value}
        onChange={(e) => setValue(e.target.value)}
        aria-label="Year"
        className="w-full rounded-lg border border-white/10 bg-white/5 px-3 py-2 font-mono text-sm text-slate-100 outline-none focus:border-sky-400/50"
      />
      <button
        type="button"
        onClick={() => setBce((b) => !b)}
        aria-pressed={bce}
        className={`shrink-0 rounded-lg border px-3 py-2 text-xs font-semibold transition ${
          bce
            ? "border-amber-400/50 bg-amber-400/15 text-amber-200"
            : "border-white/10 bg-white/5 text-slate-400 hover:text-slate-200"
        }`}
      >
        BCE
      </button>
      <button
        type="submit"
        className="press shrink-0 rounded-lg bg-sky-500 px-4 py-2 text-sm font-semibold text-slate-950 transition hover:bg-sky-400"
      >
        Print it
      </button>
    </form>
  );
}
