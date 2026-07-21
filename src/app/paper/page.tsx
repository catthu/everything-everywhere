import type { Metadata } from "next";
import { notFound } from "next/navigation";
import AppNav from "@/components/AppNav";
import PaperDatePicker from "@/components/PaperDatePicker";
import { paperEnabled } from "@/lib/paper";

export const metadata: Metadata = { title: "The World Street Journal" };

// the key-gate must run per request, not at build time (a static prerender
// would bake in whichever notFound()/page the build environment had)
export const dynamic = "force-dynamic";

const EDITIONS: { year: number; label: string; tease: string }[] = [
  { year: 1969, label: "1969", tease: "Man walks on the Moon" },
  { year: 1492, label: "1492", tease: "Two worlds collide" },
  { year: 1000, label: "1000", tease: "The millennium edition" },
  { year: -44, label: "44 BCE", tease: "Trouble at the Senate" },
  { year: -3100, label: "3100 BCE", tease: "Cities! Writing! Taxes!" },
  { year: -66000000, label: "66 Mya", tease: "Asteroid ends 165-million-year bull market" },
];

export default function PaperLanding() {
  if (!paperEnabled()) notFound();
  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <AppNav active="paper" />
      <main className="mx-auto max-w-3xl px-6 py-12">
        <h1 className="text-center text-4xl font-black tracking-tight [font-variant:small-caps] [font-family:Georgia,'Times_New_Roman',serif]">
          The World Street Journal.
        </h1>
        <p className="mt-3 text-center text-sm text-slate-400">
          Pick any date in the last 13.8 billion years — we&rsquo;ll print that morning&rsquo;s
          front page from what the world knew at the time.
        </p>
        <PaperDatePicker />
        <div className="mt-10 grid gap-3 sm:grid-cols-2">
          {EDITIONS.map((e) => (
            <a
              key={e.year}
              href={`/paper/${e.year}`}
              className="press rounded-xl border border-white/10 bg-white/5 px-4 py-3 transition hover:border-sky-400/40 hover:bg-white/10"
            >
              <div className="font-mono text-lg font-semibold text-sky-300">{e.label}</div>
              <div className="text-sm text-slate-400">{e.tease}</div>
            </a>
          ))}
        </div>
      </main>
    </div>
  );
}
