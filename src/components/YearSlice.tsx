"use client";

import { useMemo } from "react";
import {
  LANES,
  CATEGORY_MAP,
  type HistoryEvent,
  type LaneKey,
} from "@/lib/taxonomy";
import { formatYear, formatYearRange, proximityWindow } from "@/lib/timescale";

export interface YearRange {
  y0: number; // earlier (chronologically smaller) year
  y1: number; // later year
}

interface Props {
  events: HistoryEvent[];
  year: number;
  /** when set, the panel lists every event overlapping [y0, y1] instead of a moment. */
  range?: YearRange | null;
  visibleCategories: Set<string>;
  onSelect: (e: HistoryEvent) => void;
  onClose: () => void;
  /** clear the range and fall back to the single-moment view. */
  onClearRange?: () => void;
  /** fly the viewport to the selected range. */
  onZoomRange?: () => void;
  /** show the "read the paper" link (only when the server has a newsroom key). */
  showPaper?: boolean;
}

export default function YearSlice({
  events,
  year,
  range,
  visibleCategories,
  onSelect,
  onClose,
  onClearRange,
  onZoomRange,
  showPaper = false,
}: Props) {
  const win = proximityWindow(year);
  const eventById = useMemo(() => new Map(events.map((e) => [e.id, e])), [events]);

  const byLane = useMemo(() => {
    const groups = new Map<LaneKey, { ev: HistoryEvent; dist: number }[]>();
    for (const e of events) {
      if (!visibleCategories.has(e.category)) continue;
      let dist: number;
      if (range) {
        // range mode: keep any event whose span overlaps [y0, y1]; order chronologically
        const end = e.yearEnd ?? e.yearStart;
        if (end < range.y0 || e.yearStart > range.y1) continue;
        dist = e.yearStart;
      } else {
        const covers =
          e.yearEnd != null && year >= e.yearStart - win && year <= e.yearEnd + win;
        const near = Math.abs(e.yearStart - year) <= win;
        if (!covers && !near) continue;
        dist = covers ? 0 : Math.abs(e.yearStart - year);
      }
      const arr = groups.get(e.lane) ?? [];
      arr.push({ ev: e, dist });
      groups.set(e.lane, arr);
    }
    for (const arr of groups.values()) {
      arr.sort((a, b) => a.dist - b.dist || b.ev.importance - a.ev.importance);
    }
    return groups;
  }, [events, year, win, range, visibleCategories]);

  const activeLanes = LANES.filter((l) => byLane.get(l.key)?.length);
  const total = Array.from(byLane.values()).reduce((n, a) => n + a.length, 0);

  return (
    <aside className="animate-rise flex h-full w-full flex-col overflow-hidden border-t border-white/10 bg-slate-950/80 backdrop-blur-xl md:border-l md:border-t-0">
      <div className="flex items-center justify-between border-b border-white/10 px-4 py-3">
        <div className="min-w-0">
          <div className="text-[11px] font-medium uppercase tracking-wide text-slate-400">
            Around the world
          </div>
          {range ? (
            <div className="flex items-center gap-1.5">
              <span className="truncate font-mono text-base font-semibold text-sky-300">
                {formatYear(range.y0)} – {formatYear(range.y1)}
              </span>
              {onZoomRange && (
                <button
                  onClick={onZoomRange}
                  aria-label="Zoom to range"
                  title="Zoom the timeline to this range"
                  className="press shrink-0 rounded-full bg-sky-400/15 px-2 py-0.5 text-[11px] font-medium text-sky-300 ring-1 ring-inset ring-sky-400/30 transition hover:bg-sky-400/25"
                >
                  ⤢ zoom
                </button>
              )}
              {onClearRange && (
                <button
                  onClick={onClearRange}
                  aria-label="Clear range"
                  title="Clear range"
                  className="shrink-0 rounded-full p-0.5 text-slate-500 hover:bg-white/10 hover:text-slate-200"
                >
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                    <path d="M18 6 6 18M6 6l12 12" strokeLinecap="round" />
                  </svg>
                </button>
              )}
            </div>
          ) : (
            <div className="font-mono text-base font-semibold text-sky-300">
              {formatYear(year)}
            </div>
          )}
        </div>
        <div className="flex items-center gap-2">
          <span className="rounded-full bg-white/5 px-2 py-0.5 text-xs text-slate-400">
            {total}
          </span>
          {showPaper && (
            <a
              href={`/paper/${Math.round(range ? (range.y0 + range.y1) / 2 : year)}`}
              target="_blank"
              rel="noopener"
              aria-label="Read the paper for this date"
              title="Read that morning's World Street Journal"
              className="press rounded-full p-1 text-slate-400 hover:bg-white/10 hover:text-slate-100"
            >
              📰
            </a>
          )}
          <button
            onClick={onClose}
            aria-label="Close year slice"
            className="rounded-full p-1 text-slate-400 hover:bg-white/10 hover:text-slate-100"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M18 6 6 18M6 6l12 12" strokeLinecap="round" />
            </svg>
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto px-3 py-2">
        {activeLanes.length === 0 && (
          <p className="px-1 py-6 text-center text-sm text-slate-500">
            {range ? (
              <>Nothing recorded in this range yet.<br />Suggest an event to fill it in.</>
            ) : (
              <>Nothing recorded near this moment yet.<br />Suggest an event to fill it in.</>
            )}
          </p>
        )}
        {activeLanes.map((lane) => (
          <div key={lane.key} className="mb-2">
            <div className="px-1 py-1 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
              {lane.label}
            </div>
            {byLane.get(lane.key)!.map(({ ev }) => {
              const cat = CATEGORY_MAP[ev.category];
              const parent = ev.parentId != null ? eventById.get(ev.parentId) : undefined;
              return (
                <button
                  key={ev.id}
                  onClick={() => onSelect(ev)}
                  className={`group flex w-full items-start gap-2 rounded-lg px-2 py-1.5 text-left transition hover:bg-white/5 ${
                    parent ? "ml-3" : ""
                  }`}
                >
                  <span
                    className="mt-1.5 h-2 w-2 shrink-0 rounded-full"
                    style={{ background: cat?.color }}
                  />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm text-slate-200 group-hover:text-white">
                      {ev.title}
                    </span>
                    <span className="font-mono text-[11px] text-slate-500">
                      {formatYearRange(ev.yearStart, ev.yearEnd)}
                      {parent && <span className="ml-1.5 not-italic text-slate-600">↑ {parent.title}</span>}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
        ))}
      </div>
    </aside>
  );
}
