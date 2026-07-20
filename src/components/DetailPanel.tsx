"use client";

import {
  CATEGORY_MAP,
  LANE_MAP,
  CONNECTION_KIND_MAP,
  type HistoryEvent,
  type Connection,
  type Polity,
  type Story,
} from "@/lib/taxonomy";
import { formatYear, formatYearRange } from "@/lib/timescale";

interface Props {
  event: HistoryEvent | null;
  events: HistoryEvent[];
  connections: Connection[];
  polities: Polity[];
  stories: Story[];
  onActivateStory: (id: number) => void;
  onZoom: (e: HistoryEvent) => void;
  onClose: () => void;
  onLocate: (e: HistoryEvent) => void;
  onJump: (e: HistoryEvent) => void;
  onStartLink: (e: HistoryEvent) => void;
  onEdit: (e: HistoryEvent) => void;
  onDelete: (e: HistoryEvent) => void;
  onDeleteConnection: (c: Connection) => void;
  onEnrich: (e: HistoryEvent) => void;
  /** visitor mode: hide editing affordances (server enforces this regardless) */
  readOnly?: boolean;
  onBack?: () => void; // when docked in the sidebar: return to the year-slice
  backLabel?: string;
}

export default function DetailPanel({
  event,
  events,
  connections,
  polities,
  stories,
  onActivateStory,
  onZoom,
  onClose,
  onLocate,
  onJump,
  onStartLink,
  onEdit,
  onDelete,
  onDeleteConnection,
  onEnrich,
  readOnly = false,
  onBack,
  backLabel,
}: Props) {
  if (!event) return null;
  const cat = CATEGORY_MAP[event.category];
  const lane = LANE_MAP[event.lane];
  const hasGeo = event.lat != null && event.lng != null;
  const polity = event.polityId != null ? polities.find((p) => p.id === event.polityId) : null;

  const hostOf = (url: string) => {
    try {
      return new URL(url).hostname.replace(/^www\./, "");
    } catch {
      return url;
    }
  };
  // sourceUrl folds in as a source, deduped by URL against explicit sources
  const allSources = [
    ...(event.sourceUrl && !event.sources.some((s) => s.url === event.sourceUrl)
      ? [{ title: hostOf(event.sourceUrl), url: event.sourceUrl }]
      : []),
    ...event.sources,
  ];

  const byId = new Map(events.map((e) => [e.id, e]));
  const parent = event.parentId != null ? byId.get(event.parentId) : undefined;
  const children = events.filter((e) => e.parentId === event.id);
  const led = connections
    .filter((c) => c.fromId === event.id)
    .map((c) => ({ c, other: byId.get(c.toId) }))
    .filter((x) => x.other) as { c: Connection; other: HistoryEvent }[];
  const from = connections
    .filter((c) => c.toId === event.id)
    .map((c) => ({ c, other: byId.get(c.fromId) }))
    .filter((x) => x.other) as { c: Connection; other: HistoryEvent }[];

  return (
    <aside className="animate-rise flex h-full w-full flex-col overflow-hidden border-t border-white/10 bg-slate-950/80 backdrop-blur-xl md:border-l md:border-t-0">
      {onBack && (
        <button
          onClick={onBack}
          className="flex shrink-0 items-center gap-1.5 border-b border-white/10 px-4 py-2 text-left text-[11px] font-medium uppercase tracking-wide text-slate-400 transition hover:bg-white/5 hover:text-slate-200"
        >
          <span className="text-sm leading-none">←</span> {backLabel ?? "Around the world"}
        </button>
      )}
      <div className="flex-1 overflow-y-auto">
      <div className="h-1" style={{ background: cat?.color ?? "#64748b" }} />
      {event.imageUrl && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={event.imageUrl}
          alt=""
          className="h-36 w-full shrink-0 object-cover"
          onError={(e) => (e.currentTarget.style.display = "none")}
        />
      )}
      <div className="p-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="mb-1 flex items-center gap-2 text-[11px] font-medium uppercase tracking-wide text-slate-400">
              <span
                className="inline-block h-2 w-2 rounded-full"
                style={{ background: cat?.color }}
              />
              {cat?.label} · {lane?.label}
            </div>
            <h2 className="text-lg font-semibold leading-tight text-slate-100">
              {event.title}
            </h2>
            <div className="mt-0.5 font-mono text-sm text-sky-300">
              {formatYearRange(event.yearStart, event.yearEnd)}
            </div>
            {polity && (
              <div className="mt-1 inline-flex items-center gap-1.5 rounded-full bg-white/5 px-2 py-0.5 text-[11px] text-slate-300">
                <span className="text-slate-400">⌖</span>
                {polity.name}
                <span className="font-mono text-slate-500">
                  {formatYear(polity.startYear)}–{polity.endYear != null ? formatYear(polity.endYear) : "now"}
                </span>
              </div>
            )}
            {event.regions.length > 0 && (
              <div className="mt-1.5 flex flex-wrap items-center gap-1">
                <span className="text-[11px] uppercase tracking-wide text-slate-500">Spanned</span>
                {event.regions.map((r) => (
                  <span
                    key={r}
                    className="rounded-full bg-white/5 px-1.5 py-0.5 text-[11px] text-slate-300 ring-1 ring-inset ring-white/10"
                  >
                    {LANE_MAP[r]?.label ?? r}
                  </span>
                ))}
              </div>
            )}
          </div>
          <button
            onClick={onClose}
            aria-label="Close details"
            className="rounded-full p-1 text-slate-400 transition hover:bg-white/10 hover:text-slate-100"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M18 6 6 18M6 6l12 12" strokeLinecap="round" />
            </svg>
          </button>
        </div>

        {stories.length > 0 && (
          <div className="mt-3 flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] uppercase tracking-wide text-slate-500">Part of</span>
            {stories.map((s) => (
              <button
                key={s.id}
                onClick={() => onActivateStory(s.id)}
                className="inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] font-medium transition hover:brightness-110"
                style={{ background: s.color + "22", boxShadow: `inset 0 0 0 1px ${s.color}66`, color: "#e2e8f0" }}
              >
                <span className="h-1.5 w-1.5 rounded-full" style={{ background: s.color }} />
                {s.title}
              </button>
            ))}
          </div>
        )}

        {parent && (
          <button
            onClick={() => onJump(parent)}
            className="mt-3 flex w-full items-center gap-1.5 rounded-lg border border-white/10 bg-white/5 px-2.5 py-1.5 text-left text-xs text-slate-300 transition hover:bg-white/10"
          >
            <span className="text-slate-500">↑ part of</span>
            <span className="font-medium text-slate-200">{parent.title}</span>
          </button>
        )}

        {children.length > 0 && (
          <button
            onClick={() => onZoom(event)}
            className="mt-3 flex w-full items-center justify-between gap-2 rounded-lg border border-sky-400/30 bg-sky-500/10 px-3 py-2 text-left text-xs font-medium text-sky-200 transition hover:bg-sky-500/20"
          >
            <span>Contains {children.length} events</span>
            <span className="text-sky-300">zoom in →</span>
          </button>
        )}

        {event.description && (
          <p className="mt-3 text-sm leading-relaxed text-slate-300">
            {event.description}
          </p>
        )}

        {(from.length > 0 || led.length > 0) && (
          <div className="mt-4 space-y-2 border-t border-white/10 pt-3">
            {from.map(({ c, other }) => (
              <ThreadRow key={`f${c.id}`} c={c} other={other} incoming onJump={onJump} onDelete={readOnly ? undefined : onDeleteConnection} />
            ))}
            {led.map(({ c, other }) => (
              <ThreadRow key={`t${c.id}`} c={c} other={other} onJump={onJump} onDelete={readOnly ? undefined : onDeleteConnection} />
            ))}
          </div>
        )}

        {allSources.length > 0 && (
          <div className="mt-4 border-t border-white/10 pt-3">
            <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
              Sources
            </div>
            <ul className="space-y-1">
              {allSources.map((s, i) => (
                <li key={i} className="flex items-start gap-1.5">
                  <span className="mt-1 text-slate-600">›</span>
                  <a
                    href={s.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="min-w-0 flex-1 truncate text-sm text-sky-300 underline-offset-2 hover:underline"
                    title={s.url}
                  >
                    {s.title || s.url} ↗
                  </a>
                </li>
              ))}
            </ul>
          </div>
        )}

        <div className="mt-4 flex flex-wrap gap-2">
          {!readOnly && (
            <button
              onClick={() => onStartLink(event)}
              className="rounded-lg border border-amber-400/30 bg-amber-500/10 px-3 py-1.5 text-xs font-medium text-amber-200 transition hover:bg-amber-500/20"
            >
              ⤳ Link to…
            </button>
          )}
          {hasGeo && (
            <button
              onClick={() => onLocate(event)}
              className="rounded-lg border border-sky-400/30 bg-sky-500/10 px-3 py-1.5 text-xs font-medium text-sky-200 transition hover:bg-sky-500/20"
            >
              Show on map
            </button>
          )}
          {!readOnly && !event.imageUrl && (
            <button
              onClick={() => onEnrich(event)}
              title="Fetch an image and summary from Wikipedia"
              className="rounded-lg border border-violet-400/30 bg-violet-500/10 px-3 py-1.5 text-xs font-medium text-violet-200 transition hover:bg-violet-500/20"
            >
              ✨ Enrich
            </button>
          )}
        </div>

        {!readOnly && (
        <div className="mt-3 flex items-center gap-2 border-t border-white/10 pt-3">
          <button
            onClick={() => onEdit(event)}
            className="flex-1 rounded-lg border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:bg-white/10"
          >
            ✎ Edit
          </button>
          <button
            onClick={() => onDelete(event)}
            className="flex-1 rounded-lg border border-red-400/30 bg-red-500/10 px-3 py-1.5 text-xs font-medium text-red-300 transition hover:bg-red-500/20"
          >
            🗑 Delete
          </button>
        </div>
        )}
      </div>
      </div>
    </aside>
  );
}

function ThreadRow({
  c,
  other,
  incoming,
  onJump,
  onDelete,
}: {
  c: Connection;
  other: HistoryEvent;
  incoming?: boolean;
  onJump: (e: HistoryEvent) => void;
  onDelete?: (c: Connection) => void;
}) {
  const color = CONNECTION_KIND_MAP[c.kind]?.color ?? "#94a3b8";
  return (
    <div className="group flex items-start gap-2 rounded-lg px-1.5 py-1 transition hover:bg-white/5">
      <span className="mt-0.5 shrink-0 font-mono text-xs" style={{ color }}>
        {incoming ? "←" : "→"}
      </span>
      <button onClick={() => onJump(other)} className="min-w-0 flex-1 text-left">
        <span className="block text-[11px] uppercase tracking-wide text-slate-500">
          {incoming ? "grew out of" : c.label || "led to"}
        </span>
        <span className="block truncate text-sm text-slate-200 group-hover:text-white">
          {other.title}
        </span>
        <span className="font-mono text-[11px] text-slate-500">
          {formatYear(other.yearStart)}
        </span>
      </button>
      {onDelete && (
      <button
        onClick={() => onDelete(c)}
        aria-label="Remove this thread"
        title="Remove this thread"
        className="mt-0.5 shrink-0 rounded p-1 text-slate-600 opacity-0 transition hover:bg-red-500/20 hover:text-red-300 group-hover:opacity-100"
      >
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M18 6 6 18M6 6l12 12" strokeLinecap="round" />
        </svg>
      </button>
      )}
    </div>
  );
}
