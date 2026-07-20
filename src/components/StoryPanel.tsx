"use client";

import Link from "next/link";
import { CATEGORY_MAP, type Story, type HistoryEvent } from "@/lib/taxonomy";
import { formatYear } from "@/lib/timescale";

interface Props {
  story: Story;
  events: HistoryEvent[];
  step: number;
  onSelect: (e: HistoryEvent, index: number) => void;
  onClose: () => void;
}

export default function StoryPanel({ story, events, step, onSelect, onClose }: Props) {
  const byId = new Map(events.map((e) => [e.id, e]));
  const ordered = story.eventIds.map((id) => byId.get(id)).filter(Boolean) as HistoryEvent[];

  return (
    <aside className="animate-rise flex h-full w-full flex-col overflow-hidden border-t border-white/10 bg-slate-950/80 backdrop-blur-xl md:border-l md:border-t-0">
      <div className="border-b border-white/10 px-4 py-3">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="h-2.5 w-2.5 rounded-full" style={{ background: story.color }} />
            <span className="text-[11px] font-medium uppercase tracking-wide text-slate-400">Story</span>
          </div>
          <button onClick={onClose} aria-label="Exit story" className="rounded-full p-1 text-slate-400 hover:bg-white/10 hover:text-slate-100">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M18 6 6 18M6 6l12 12" strokeLinecap="round" /></svg>
          </button>
        </div>
        <h2 className="mt-1 text-base font-semibold leading-tight text-slate-100">{story.title}</h2>
        <p className="mt-1 text-xs leading-relaxed text-slate-400">{story.description}</p>
        <Link href={`/stories/${story.id}`} className="mt-2 inline-block text-[11px] text-sky-300 hover:underline">
          Read the full story ↗
        </Link>
      </div>

      <ol className="flex-1 overflow-y-auto px-3 py-2">
        {ordered.map((e, i) => {
          const cat = CATEGORY_MAP[e.category];
          const active = i === step;
          return (
            <li key={e.id}>
              <button
                onClick={() => onSelect(e, i)}
                className={`flex w-full items-start gap-2 rounded-lg px-2 py-1.5 text-left transition ${
                  active ? "bg-white/10" : "hover:bg-white/5"
                }`}
              >
                <span className="mt-0.5 w-5 shrink-0 text-center font-mono text-[11px] text-slate-500">{i + 1}</span>
                <span className="mt-1 h-2 w-2 shrink-0 rounded-full" style={{ background: cat?.color }} />
                <span className="min-w-0 flex-1">
                  <span className={`block truncate text-sm ${active ? "text-white" : "text-slate-200"}`}>{e.title}</span>
                  <span className="font-mono text-[11px] text-slate-500">{formatYear(e.yearStart)}</span>
                </span>
              </button>
            </li>
          );
        })}
      </ol>
    </aside>
  );
}
