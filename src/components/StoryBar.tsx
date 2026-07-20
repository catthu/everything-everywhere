"use client";

import type { Story, HistoryEvent } from "@/lib/taxonomy";
import { formatYear } from "@/lib/timescale";

interface Props {
  story: Story;
  step: number; // index into story.eventIds
  events: HistoryEvent[];
  onStep: (index: number) => void;
  onExit: () => void;
}

export default function StoryBar({ story, step, events, onStep, onExit }: Props) {
  const total = story.eventIds.length;
  const byId = new Map(events.map((e) => [e.id, e]));
  const current = byId.get(story.eventIds[step]);

  return (
    <div className="animate-drop pointer-events-auto absolute left-1/2 top-3 z-30 flex max-w-[calc(100%-2rem)] -translate-x-1/2 items-center gap-3 rounded-full border border-white/10 bg-slate-950/85 py-1.5 pl-4 pr-1.5 shadow-2xl backdrop-blur">
      <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: story.color }} />
      <div className="min-w-0">
        <div className="truncate text-sm font-semibold text-slate-100">{story.title}</div>
        {current && (
          <div className="truncate text-[11px] text-slate-400">
            {step + 1} / {total} · {current.title} · {formatYear(current.yearStart)}
          </div>
        )}
      </div>
      <div className="flex shrink-0 items-center gap-1">
        <button
          onClick={() => onStep(Math.max(0, step - 1))}
          disabled={step === 0}
          aria-label="Previous event"
          className="rounded-full p-1.5 text-slate-300 transition hover:bg-white/10 disabled:opacity-30"
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="m15 18-6-6 6-6" strokeLinecap="round" strokeLinejoin="round" /></svg>
        </button>
        <button
          onClick={() => onStep(Math.min(total - 1, step + 1))}
          disabled={step >= total - 1}
          aria-label="Next event"
          className="rounded-full p-1.5 text-slate-300 transition hover:bg-white/10 disabled:opacity-30"
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="m9 18 6-6-6-6" strokeLinecap="round" strokeLinejoin="round" /></svg>
        </button>
        <button
          onClick={onExit}
          aria-label="Exit story"
          className="ml-1 rounded-full p-1.5 text-slate-400 transition hover:bg-white/10 hover:text-slate-100"
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M18 6 6 18M6 6l12 12" strokeLinecap="round" /></svg>
        </button>
      </div>
    </div>
  );
}
