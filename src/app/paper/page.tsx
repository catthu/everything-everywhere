import type { Metadata } from "next";
import { notFound } from "next/navigation";
import AppNav from "@/components/AppNav";
import PaperDatePicker from "@/components/PaperDatePicker";
import { paperEnabled } from "@/lib/paper";
import { pool } from "@/lib/db";
import { formatYear } from "@/lib/timescale";

export const metadata: Metadata = { title: "The World Street Journal" };

// the key-gate and archive lookup must run per request, not at build time
export const dynamic = "force-dynamic";

// flagship editions, teased even before they're printed (with a key present,
// clicking one runs the presses; in archive mode only printed ones are shown)
const EDITIONS: { year: number; tease: string }[] = [
  { year: 1969, tease: "Man walks on the Moon" },
  { year: 1492, tease: "Two worlds collide" },
  { year: 1000, tease: "The millennium edition" },
  { year: -44, tease: "Trouble at the Senate" },
  { year: -3100, tease: "Cities! Writing! Taxes!" },
  { year: -66000000, tease: "Asteroid ends 165-million-year bull market" },
];

export default async function PaperLanding() {
  const hasKey = paperEnabled();
  const { rows } = await pool.query(`SELECT year FROM papers ORDER BY year DESC`);
  const printed = new Set(rows.map((r) => Number(r.year)));
  if (!hasKey && printed.size === 0) notFound(); // no newsroom, no archive

  // archive mode lists only printed issues; with a key the presets tease too
  const cards = hasKey
    ? [
        ...EDITIONS,
        ...[...printed]
          .filter((y) => !EDITIONS.some((e) => e.year === y))
          .map((year) => ({ year, tease: "From the archive" })),
      ]
    : [
        ...EDITIONS.filter((e) => printed.has(e.year)),
        ...[...printed]
          .filter((y) => !EDITIONS.some((e) => e.year === y))
          .map((year) => ({ year, tease: "From the archive" })),
      ];

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <AppNav active="paper" />
      <main className="mx-auto max-w-3xl px-6 py-12">
        <h1 className="text-center text-4xl font-black tracking-tight [font-variant:small-caps] [font-family:Georgia,'Times_New_Roman',serif]">
          The World Street Journal.
        </h1>
        <p className="mt-3 text-center text-sm text-slate-400">
          {hasKey ? (
            <>
              Pick any date in the last 13.8 billion years — we&rsquo;ll print that
              morning&rsquo;s front page from what the world knew at the time.
            </>
          ) : (
            <>Front pages from across 13.8 billion years, written from what the world knew at the time.</>
          )}
        </p>
        {hasKey && <PaperDatePicker />}
        <div className="mt-10 grid gap-3 sm:grid-cols-2">
          {cards.map((e) => (
            <a
              key={e.year}
              href={`/paper/${e.year}`}
              className="press rounded-xl border border-white/10 bg-white/5 px-4 py-3 transition hover:border-sky-400/40 hover:bg-white/10"
            >
              <div className="font-mono text-lg font-semibold text-sky-300">
                {formatYear(e.year)}
              </div>
              <div className="text-sm text-slate-400">{e.tease}</div>
            </a>
          ))}
        </div>
      </main>
    </div>
  );
}
