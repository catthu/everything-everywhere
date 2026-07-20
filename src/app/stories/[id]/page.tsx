import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import AppNav from "@/components/AppNav";
import { getAllStories, getAllEvents, getAllPolities } from "@/lib/db";
import { formatYearRange, formatYear } from "@/lib/timescale";
import { CATEGORY_MAP, LANE_MAP } from "@/lib/taxonomy";

export const dynamic = "force-dynamic";

export async function generateMetadata(
  { params }: { params: Promise<{ id: string }> },
): Promise<Metadata> {
  const { id } = await params;
  const stories = await getAllStories();
  const story = stories.find((s) => String(s.id) === id);
  return { title: story ? `${story.title} · Stories` : "Story" };
}

export default async function StoryPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [stories, events, polities] = await Promise.all([
    getAllStories(),
    getAllEvents(),
    getAllPolities(),
  ]);
  const story = stories.find((s) => String(s.id) === id);
  if (!story) notFound();

  const eventById = new Map(events.map((e) => [e.id, e]));
  const polityById = new Map(polities.map((p) => [p.id, p]));
  const ordered = story.eventIds.map((eid) => eventById.get(eid)).filter(Boolean);

  // stories sharing at least one event with this one
  const mine = new Set(story.eventIds);
  const related = stories.filter(
    (s) => s.id !== story.id && s.eventIds.some((eid) => mine.has(eid)),
  );

  return (
    <div className="min-h-[100dvh]">
      <AppNav active="stories" />

      <main className="mx-auto w-full max-w-3xl px-6 pb-16">
        <div className="animate-rise flex items-center justify-between py-6">
          <Link href="/stories" className="text-sm text-slate-400 hover:text-slate-200">
            ← All stories
          </Link>
          <div className="flex gap-2">
            <Link
              href={`/#st=${story.id}`}
              className="press rounded-lg border border-sky-400/30 bg-sky-500/10 px-3 py-1.5 text-sm font-medium text-sky-200 hover:bg-sky-500/20"
            >
              ⏱ Open on timeline
            </Link>
            <Link
              href={`/#st=${story.id}&v=map`}
              className="press rounded-lg border border-white/10 px-3 py-1.5 text-sm text-slate-300 hover:bg-white/5"
            >
              🗺 On map
            </Link>
          </div>
        </div>

        <header className="animate-rise mb-8 border-l-4 pl-4" style={{ borderColor: story.color }}>
          <h1 className="text-3xl font-semibold tracking-tight text-slate-100">{story.title}</h1>
          <p className="mt-2 text-base leading-relaxed text-slate-300">{story.description}</p>
          <p className="mt-2 font-mono text-[11px] text-slate-500">
            {ordered.length} events
            {ordered.length > 0 &&
              ` · ${formatYear(ordered[0]!.yearStart)} – ${formatYear(ordered[ordered.length - 1]!.yearStart)}`}
          </p>
        </header>

        <section className="animate-rise">
          <h2 className="mb-4 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            The journey
          </h2>
          <ol className="relative space-y-6 border-l border-white/10 pl-6">
            {ordered.map((e, i) => {
              if (!e) return null;
              const cat = CATEGORY_MAP[e.category];
              const lane = LANE_MAP[e.lane];
              const polity = e.polityId != null ? polityById.get(e.polityId) : null;
              return (
                <li key={e.id} className="relative">
                  <span
                    className="absolute -left-[1.72rem] top-1.5 h-3 w-3 rounded-full ring-4 ring-[#070912]"
                    style={{ background: cat?.color ?? story.color }}
                  />
                  <div className="flex items-baseline gap-3">
                    <span className="font-mono text-sm text-sky-300">
                      {formatYearRange(e.yearStart, e.yearEnd)}
                    </span>
                    <span className="text-[11px] uppercase tracking-wide text-slate-500">
                      {cat?.label} · {polity ? polity.name : lane?.label}
                    </span>
                  </div>
                  <h3 className="mt-0.5 text-lg font-semibold text-slate-100">
                    <span className="mr-2 font-mono text-sm text-slate-600">{i + 1}.</span>
                    {e.title}
                  </h3>
                  {e.description && (
                    <p className="mt-1 text-sm leading-relaxed text-slate-300">{e.description}</p>
                  )}
                  {(e.sources.length > 0 || e.sourceUrl) && (
                    <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs">
                      {e.sourceUrl && (
                        <a
                          href={e.sourceUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-sky-400 hover:underline"
                        >
                          source ↗
                        </a>
                      )}
                      {e.sources.map((s, j) => (
                        <a
                          key={j}
                          href={s.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-sky-400 hover:underline"
                        >
                          {s.title} ↗
                        </a>
                      ))}
                    </div>
                  )}
                </li>
              );
            })}
          </ol>
        </section>

        {related.length > 0 && (
          <section className="animate-rise mt-12 border-t border-white/10 pt-8">
            <h2 className="mb-3 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Related stories
            </h2>
            <div className="grid gap-3 sm:grid-cols-2">
              {related.map((s) => (
                <Link
                  key={s.id}
                  href={`/stories/${s.id}`}
                  className="group flex items-start gap-2.5 rounded-xl border border-white/10 bg-white/[0.02] p-4 transition hover:border-white/20 hover:bg-white/5"
                >
                  <span className="mt-1 h-2 w-2 shrink-0 rounded-full" style={{ background: s.color }} />
                  <span className="min-w-0">
                    <span className="block text-sm font-medium text-slate-200 group-hover:text-white">
                      {s.title}
                    </span>
                    <span className="mt-0.5 block text-xs text-slate-500">
                      shares events with this story
                    </span>
                  </span>
                </Link>
              ))}
            </div>
          </section>
        )}
      </main>
    </div>
  );
}
