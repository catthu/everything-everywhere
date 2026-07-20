import Link from "next/link";
import type { Metadata } from "next";
import AppNav from "@/components/AppNav";
import { getAllStories, getAllEvents } from "@/lib/db";
import { formatYear } from "@/lib/timescale";
import type { Story, HistoryEvent } from "@/lib/taxonomy";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Stories · Everything Everywhere" };

function storySpan(s: Story, yearById: Map<number, number>): string {
  const ys = s.eventIds.map((id) => yearById.get(id)).filter((y): y is number => y != null);
  return ys.length ? `${formatYear(Math.min(...ys))} – ${formatYear(Math.max(...ys))}` : "";
}

function StoryActions({ s, size = "sm" }: { s: Story; size?: "sm" | "md" }) {
  const cls =
    size === "md"
      ? "px-3 py-1.5 text-sm"
      : "px-2.5 py-1 text-xs";
  return (
    <div className="relative z-10 flex gap-2">
      <Link
        href={`/#st=${s.id}`}
        className={`press rounded-lg border border-sky-400/30 bg-sky-500/10 font-medium text-sky-200 transition hover:bg-sky-500/20 ${cls}`}
      >
        ⏱ Open on timeline
      </Link>
      <Link
        href={`/#st=${s.id}&v=map`}
        className={`press rounded-lg border border-white/10 text-slate-300 transition hover:bg-white/5 ${cls}`}
      >
        🗺 On map
      </Link>
    </div>
  );
}

export default async function StoriesIndex() {
  const [stories, events] = await Promise.all([getAllStories(), getAllEvents()]);
  const yearById = new Map(events.map((e) => [e.id, e.yearStart]));
  const eventById = new Map<number, HistoryEvent>(events.map((e) => [e.id, e]));

  // feature the story with the most events
  const featured = [...stories].sort((a, b) => b.eventIds.length - a.eventIds.length)[0];
  const rest = stories.filter((s) => s.id !== featured?.id);

  return (
    <div className="min-h-[100dvh]">
      <AppNav active="stories" />

      <main className="mx-auto w-full max-w-5xl px-6 pb-16">
        {/* ── hero ── */}
        <section className="animate-rise py-10">
          <h1 className="text-3xl font-semibold tracking-tight text-slate-100">Stories</h1>
          <p className="mt-2 max-w-xl text-base leading-relaxed text-slate-400">
            Threads of events that tell one story across time and place — from a single
            city to the whole planet. Open one to read it, or play it back on the
            timeline and map.
          </p>
          <p className="mt-3 font-mono text-[11px] uppercase tracking-wide text-slate-600">
            {stories.length} stories · {events.length} events to draw from
          </p>
        </section>

        {/* ── featured ── */}
        {featured && (
          <section className="animate-rise mb-10">
            <h2 className="mb-3 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Featured story
            </h2>
            <div className="relative overflow-hidden rounded-2xl border border-white/10 bg-white/[0.03] p-6 transition hover:border-white/20">
              <div
                className="pointer-events-none absolute inset-0 opacity-20"
                style={{
                  background: `radial-gradient(600px 200px at 10% 0%, ${featured.color}55, transparent)`,
                }}
              />
              <div className="relative">
                <h3 className="text-xl font-semibold text-slate-100">
                  <Link href={`/stories/${featured.id}`} className="hover:underline underline-offset-4">
                    {featured.title}
                  </Link>
                </h3>
                <p className="mt-1 max-w-2xl text-sm leading-relaxed text-slate-300">
                  {featured.description}
                </p>
                {/* chapter strip */}
                <ol className="mt-4 flex flex-wrap items-center gap-x-1 gap-y-2 text-xs text-slate-400">
                  {featured.eventIds.slice(0, 8).map((id, i, arr) => {
                    const e = eventById.get(id);
                    if (!e) return null;
                    return (
                      <li key={id} className="flex items-center gap-1">
                        <span
                          className="inline-block h-1.5 w-1.5 rounded-full"
                          style={{ background: featured.color }}
                        />
                        <span className="text-slate-300">{e.title}</span>
                        {i < arr.length - 1 && <span className="text-slate-600">→</span>}
                      </li>
                    );
                  })}
                  {featured.eventIds.length > 8 && <li className="text-slate-500">…</li>}
                </ol>
                <p className="mt-3 font-mono text-[11px] text-slate-500">
                  {featured.eventIds.length} events · {storySpan(featured, yearById)}
                </p>
                <div className="mt-4">
                  <StoryActions s={featured} size="md" />
                </div>
              </div>
            </div>
          </section>
        )}

        {/* ── all stories ── */}
        <section className="animate-rise">
          <h2 className="mb-3 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            All stories
          </h2>
          <div className="grid gap-4 md:grid-cols-2">
            {rest.map((s) => (
              <div
                key={s.id}
                className="group relative flex flex-col rounded-2xl border border-white/10 bg-white/[0.02] p-5 transition hover:border-white/20 hover:bg-white/5"
              >
                <div className="flex items-center gap-2">
                  <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: s.color }} />
                  <h3 className="text-base font-semibold text-slate-100 group-hover:text-white">
                    <Link href={`/stories/${s.id}`} className="after:absolute after:inset-0 after:content-['']">
                      {s.title}
                    </Link>
                  </h3>
                </div>
                <p className="mt-2 flex-1 text-sm leading-relaxed text-slate-400">{s.description}</p>
                <p className="mt-3 font-mono text-[11px] text-slate-500">
                  {s.eventIds.length} events · {storySpan(s, yearById)}
                </p>
                <div className="mt-3">
                  <StoryActions s={s} />
                </div>
              </div>
            ))}
          </div>
          {stories.length === 0 && <p className="text-slate-500">No stories yet.</p>}
        </section>
      </main>
    </div>
  );
}
