"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";

// Shown when an issue hasn't been printed yet: kicks off generation, shows the
// presses running, then refreshes so the server page renders the cached issue.
export default function PaperPress({ year }: { year: number }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return; // StrictMode double-mount guard
    started.current = true;
    (async () => {
      try {
        const res = await fetch(`/api/paper/${year}`, { method: "POST" });
        if (!res.ok) {
          const data = (await res.json().catch(() => ({}))) as { error?: string };
          setError(data.error ?? "The presses jammed. Try again shortly.");
          return;
        }
        router.refresh();
      } catch {
        setError("The presses jammed. Try again shortly.");
      }
    })();
  }, [year, router]);

  return (
    <div className="mx-auto max-w-5xl bg-[#f5f0e4] px-8 py-24 text-center text-[#161310] shadow-2xl [font-family:Georgia,'Times_New_Roman',serif]">
      {error ? (
        <>
          <h1 className="text-3xl font-black [font-variant:small-caps]">Stop the Presses</h1>
          <p className="mt-4 text-sm italic text-black/70">{error}</p>
        </>
      ) : (
        <>
          <h1 className="animate-pulse text-3xl font-black [font-variant:small-caps]">
            The presses are running&hellip;
          </h1>
          <p className="mt-4 text-sm italic text-black/70">
            Our correspondents are filing their dispatches. First printings take up to a minute;
            every later reader gets this issue instantly.
          </p>
          <div className="mt-6 text-2xl tracking-[0.6em]" aria-hidden>
            ✻ ✻ ✻
          </div>
        </>
      )}
    </div>
  );
}
