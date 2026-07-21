import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { pool, getAllEvents } from "@/lib/db";
import { formatYear } from "@/lib/timescale";
import { paperEnabled, type PaperIssue } from "@/lib/paper";
import PaperFrontPage from "@/components/PaperFrontPage";
import PaperPress from "@/components/PaperPress";

export const dynamic = "force-dynamic";

const parseYear = (s: string): number | null => {
  const n = Number(s);
  return Number.isFinite(n) && Number.isInteger(n) ? n : null;
};

export async function generateMetadata(
  { params }: { params: Promise<{ year: string }> },
): Promise<Metadata> {
  const { year: ys } = await params;
  const year = parseYear(ys);
  return {
    title:
      year == null
        ? "The World Street Journal"
        : `The World Street Journal · ${formatYear(year)}`,
  };
}

export default async function PaperPage({ params }: { params: Promise<{ year: string }> }) {
  const { year: ys } = await params;
  const year = parseYear(ys);
  if (year == null) notFound();

  const { rows } = await pool.query(
    `SELECT content FROM papers WHERE year = $1`,
    [year],
  );
  const issue = rows.length > 0 ? (rows[0].content as PaperIssue) : null;

  // resolve the illustration from the chosen event's enrichment image
  let image: { url: string; caption: string } | null = null;
  if (issue?.imageEventId != null) {
    const events = await getAllEvents();
    const ev = events.find((e) => e.id === issue.imageEventId);
    if (ev?.imageUrl) image = { url: ev.imageUrl, caption: ev.title };
  }

  return (
    <div className="min-h-screen bg-[#2a2620] py-6 sm:py-10">
      <div className="mx-auto mb-4 flex max-w-5xl items-center justify-between px-4 text-sm">
        <Link href="/" className="text-[#d6ccb4] hover:text-white">
          ← Everything Everywhere
        </Link>
        <Link href="/paper" className="text-[#d6ccb4] hover:text-white">
          Other editions
        </Link>
      </div>
      {issue ? (
        <PaperFrontPage issue={issue} image={image} />
      ) : paperEnabled() ? (
        // a newsroom exists: run the presses for this fresh date
        <PaperPress year={year} />
      ) : (
        // archive mode (no key): cached issues only — this one was never printed
        <div className="mx-auto max-w-5xl bg-[#f5f0e4] px-8 py-24 text-center text-[#161310] shadow-2xl [font-family:Georgia,'Times_New_Roman',serif]">
          <h1 className="text-3xl font-black [font-variant:small-caps]">
            No Edition Survives for {formatYear(year)}
          </h1>
          <p className="mx-auto mt-4 max-w-md text-sm italic text-black/70">
            Our archivists find no issue of that date. The editions that made it into the
            morgue are in the <Link href="/paper" className="underline">archive</Link>.
          </p>
        </div>
      )}
    </div>
  );
}
