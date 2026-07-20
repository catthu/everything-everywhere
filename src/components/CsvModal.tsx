"use client";

import { useMemo, useRef, useState } from "react";
import {
  LANE_MAP,
  CATEGORY_MAP,
  LANES,
  CATEGORIES,
  CONNECTION_KIND_MAP,
  CONNECTION_KINDS,
  type HistoryEvent,
  type Connection,
} from "@/lib/taxonomy";
import {
  csvToRows,
  csvToConnRows,
  eventsToCsv,
  connectionsToCsv,
  sourcesFromCell,
  CSV_TEMPLATE,
  CSV_COLUMNS,
  CONNECTION_CSV_TEMPLATE,
  CONNECTION_CSV_COLUMNS,
} from "@/lib/csv";
import { adminHeaders } from "@/lib/adminClient";
import Link from "next/link";

type Mode = "events" | "connections";

interface Props {
  events: HistoryEvent[];
  connections: Connection[];
  /** visitor mode: event rows become suggestions; connection import is hidden */
  suggest?: boolean;
  onClose: () => void;
  onImported: (events: HistoryEvent[]) => void;
  onImportedConnections: (connections: Connection[]) => void;
  onSuggested?: (count: number) => void;
}

interface Checked {
  row: number;
  payload: Record<string, unknown> | null;
  error?: string;
  title: string;
}

function download(name: string, text: string) {
  const blob = new Blob([text], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
}

function validateEventRow(
  r: Record<string, string>,
  idByTitle: Map<string, number>,
): {
  error: string | undefined;
  payload: Record<string, unknown> | null;
} {
  const title = (r.title ?? "").trim();
  if (!title) return { error: "missing title", payload: null };
  if (r.yearStart === "" || !Number.isFinite(Number(r.yearStart)))
    return { error: "invalid yearStart", payload: null };
  if (!(r.lane in LANE_MAP)) return { error: `unknown lane "${r.lane}"`, payload: null };
  if (!(r.category in CATEGORY_MAP))
    return { error: `unknown category "${r.category}"`, payload: null };
  const parentTitle = (r.parentTitle ?? "").trim();
  let parentId: number | null = null;
  if (parentTitle) {
    const pid = idByTitle.get(parentTitle);
    if (pid == null) return { error: `no event "${parentTitle}"`, payload: null };
    parentId = pid;
  }
  return {
    error: undefined,
    payload: {
      title,
      description: r.description ?? "",
      yearStart: Number(r.yearStart),
      yearEnd: r.yearEnd === "" || r.yearEnd == null ? null : Number(r.yearEnd),
      lane: r.lane,
      category: r.category,
      lat: r.lat === "" || r.lat == null ? null : Number(r.lat),
      lng: r.lng === "" || r.lng == null ? null : Number(r.lng),
      importance: r.importance ? Number(r.importance) : 3,
      imageUrl: r.imageUrl || null,
      sourceUrl: r.sourceUrl || null,
      sources: sourcesFromCell(r.sources ?? ""),
      parentId,
    },
  };
}

export default function CsvModal({
  events,
  connections,
  suggest = false,
  onClose,
  onImported,
  onImportedConnections,
  onSuggested,
}: Props) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [mode, setMode] = useState<Mode>("events");
  const [checked, setChecked] = useState<Checked[] | null>(null);
  const [unknownCols, setUnknownCols] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const titleSet = useMemo(() => new Set(events.map((e) => e.title)), [events]);
  const idByTitle = useMemo(() => {
    const m = new Map<string, number>();
    for (const e of events) if (!m.has(e.title)) m.set(e.title, e.id);
    return m;
  }, [events]);

  const valid = checked?.filter((c) => c.payload) ?? [];
  const invalid = checked?.filter((c) => !c.payload) ?? [];

  const reset = (m: Mode) => {
    setMode(m);
    setChecked(null);
    setUnknownCols([]);
    setError(null);
  };

  const validateConnRow = (
    r: Record<string, string>,
  ): { error: string | undefined; payload: Record<string, unknown> | null } => {
    const from = (r.fromTitle ?? "").trim();
    const to = (r.toTitle ?? "").trim();
    const kind = (r.kind ?? "influence").trim() || "influence";
    if (!from || !to) return { error: "missing fromTitle/toTitle", payload: null };
    if (!titleSet.has(from)) return { error: `no event "${from}"`, payload: null };
    if (!titleSet.has(to)) return { error: `no event "${to}"`, payload: null };
    if (from === to) return { error: "links to itself", payload: null };
    if (!(kind in CONNECTION_KIND_MAP)) return { error: `unknown kind "${kind}"`, payload: null };
    return {
      error: undefined,
      payload: { fromTitle: from, toTitle: to, kind, label: r.label ?? "" },
    };
  };

  const onFile = async (file: File) => {
    setError(null);
    const text = await file.text();
    if (mode === "events") {
      const { rows, unknownHeaders } = csvToRows(text);
      setUnknownCols(unknownHeaders);
      if (rows.length === 0) {
        setError("No data rows found. Make sure the first line is a header.");
        setChecked([]);
        return;
      }
      setChecked(
        rows.map((r, i) => {
          const v = validateEventRow(r, idByTitle);
          return { row: i + 1, payload: v.payload, error: v.error, title: r.title ?? "" };
        }),
      );
    } else {
      const { rows, unknownHeaders } = csvToConnRows(text);
      setUnknownCols(unknownHeaders);
      if (rows.length === 0) {
        setError("No data rows found. Make sure the first line is a header.");
        setChecked([]);
        return;
      }
      setChecked(
        rows.map((r, i) => {
          const v = validateConnRow(r);
          return {
            row: i + 1,
            payload: v.payload,
            error: v.error,
            title: `${r.fromTitle ?? ""} → ${r.toTitle ?? ""}`,
          };
        }),
      );
    }
  };

  const doImport = async () => {
    if (valid.length === 0) return;
    setBusy(true);
    setError(null);
    try {
      if (mode === "events") {
        if (suggest) {
          // visitors: rows go to the review queue, not straight onto the timeline
          const res = await fetch("/api/suggestions", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ events: valid.map((c) => c.payload) }),
          });
          const data = await res.json();
          if (!res.ok) throw new Error(data.error ?? "Submission failed");
          onSuggested?.(data.submitted ?? valid.length);
        } else {
          const res = await fetch("/api/events/bulk", {
            method: "POST",
            headers: { "Content-Type": "application/json", ...adminHeaders() },
            body: JSON.stringify({ events: valid.map((c) => c.payload) }),
          });
          const data = await res.json();
          if (!res.ok) throw new Error(data.error ?? "Import failed");
          onImported(data.events);
        }
      } else {
        const res = await fetch("/api/connections/bulk", {
          method: "POST",
          headers: { "Content-Type": "application/json", ...adminHeaders() },
          body: JSON.stringify({ connections: valid.map((c) => c.payload) }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error ?? "Import failed");
        onImportedConnections(data.connections);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Import failed");
    } finally {
      setBusy(false);
    }
  };

  const cols = mode === "events" ? CSV_COLUMNS : CONNECTION_CSV_COLUMNS;
  const tabCls = (m: Mode) =>
    `px-3 py-1.5 text-xs font-medium transition ${
      mode === m ? "bg-white/10 text-white" : "text-slate-400 hover:text-slate-200"
    }`;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm" onClick={onClose}>
      <div
        onClick={(e) => e.stopPropagation()}
        className="animate-pop flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-white/10 bg-slate-950/95 shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-white/10 px-6 py-4">
          <div>
            <h2 className="text-lg font-semibold text-slate-100">
              {suggest ? "Suggest events in bulk" : "Import & export"}
            </h2>
            <p className="text-[11px] text-slate-500">
              Columns: <span className="font-mono">{cols.join(", ")}</span>
              {" · "}
              <Link href="/csv-format" target="_blank" className="text-sky-400 hover:underline">
                full format spec ↗
              </Link>
            </p>
          </div>
          <button onClick={onClose} aria-label="Close" className="rounded-full p-1 text-slate-400 hover:bg-white/10 hover:text-slate-100">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M18 6 6 18M6 6l12 12" strokeLinecap="round" />
            </svg>
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6">
          {/* mode toggle */}
          <div className="mb-4 inline-flex overflow-hidden rounded-lg border border-white/10">
            <button className={tabCls("events")} onClick={() => reset("events")}>Events</button>
            {!suggest && (
              <button className={tabCls("connections")} onClick={() => reset("connections")}>Connections</button>
            )}
          </div>

          <div className="mb-4 flex flex-wrap gap-2">
            {mode === "events" ? (
              <>
                <button onClick={() => download("world-history-events.csv", eventsToCsv(events))} className="rounded-lg border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-white/10">
                  ↓ Export events ({events.length})
                </button>
                <button onClick={() => download("events-template.csv", CSV_TEMPLATE)} className="rounded-lg border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-white/10">
                  ↓ Template
                </button>
              </>
            ) : (
              <>
                <button onClick={() => download("world-history-connections.csv", connectionsToCsv(connections, events))} className="rounded-lg border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-white/10">
                  ↓ Export connections ({connections.length})
                </button>
                <button onClick={() => download("connections-template.csv", CONNECTION_CSV_TEMPLATE)} className="rounded-lg border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-white/10">
                  ↓ Template
                </button>
              </>
            )}
            <button onClick={() => fileRef.current?.click()} className="rounded-lg bg-sky-500 px-3 py-1.5 text-xs font-semibold text-white hover:bg-sky-400">
              ↑ Choose CSV file…
            </button>
            <input
              ref={fileRef}
              type="file"
              accept=".csv,text/csv"
              className="hidden"
              onChange={(e) => e.target.files?.[0] && onFile(e.target.files[0])}
            />
          </div>

          <p className="mb-4 text-xs text-slate-500">
            {mode === "events" ? (
              <>
                Valid lanes: <span className="font-mono text-slate-400">{LANES.map((l) => l.key).join(", ")}</span>
                <br />
                Valid categories: <span className="font-mono text-slate-400">{CATEGORIES.map((c) => c.key).join(", ")}</span>
              </>
            ) : (
              <>
                <span className="font-mono text-slate-400">fromTitle</span> and{" "}
                <span className="font-mono text-slate-400">toTitle</span> must exactly match existing event titles.
                <br />
                Valid kinds: <span className="font-mono text-slate-400">{CONNECTION_KINDS.map((k) => k.key).join(", ")}</span>
              </>
            )}
          </p>

          {unknownCols.length > 0 && (
            <p className="mb-3 rounded-lg border border-amber-400/20 bg-amber-500/10 px-3 py-2 text-xs text-amber-200">
              Ignored unknown columns: {unknownCols.join(", ")}
            </p>
          )}

          {checked && (
            <div className="rounded-xl border border-white/10">
              <div className="flex items-center gap-4 border-b border-white/10 px-4 py-2 text-xs">
                <span className="text-emerald-300">{valid.length} ready</span>
                {invalid.length > 0 && <span className="text-red-300">{invalid.length} skipped</span>}
              </div>
              <div className="max-h-64 overflow-y-auto">
                {checked.slice(0, 200).map((c) => (
                  <div key={c.row} className="flex items-center gap-2 border-b border-white/5 px-4 py-1.5 text-xs last:border-0">
                    <span className="w-8 shrink-0 font-mono text-slate-600">{c.row}</span>
                    <span className={`shrink-0 ${c.payload ? "text-emerald-400" : "text-red-400"}`}>
                      {c.payload ? "✓" : "✕"}
                    </span>
                    <span className="min-w-0 flex-1 truncate text-slate-300">
                      {c.title.trim() ? c.title : <span className="text-slate-600">(empty)</span>}
                    </span>
                    {c.error && <span className="shrink-0 text-red-400">{c.error}</span>}
                  </div>
                ))}
              </div>
            </div>
          )}

          {error && <p className="mt-3 text-sm text-red-400">{error}</p>}
        </div>

        <div className="flex justify-end gap-2 border-t border-white/10 px-6 py-4">
          <button onClick={onClose} className="rounded-lg px-4 py-2 text-sm text-slate-300 hover:bg-white/5">Close</button>
          <button
            onClick={doImport}
            disabled={busy || valid.length === 0}
            className="rounded-lg bg-emerald-500 px-4 py-2 text-sm font-medium text-slate-950 transition hover:bg-emerald-400 disabled:opacity-40"
          >
            {busy
              ? suggest ? "Submitting…" : "Importing…"
              : suggest
                ? `Suggest ${valid.length} event${valid.length === 1 ? "" : "s"} for review`
                : `Import ${valid.length} ${mode === "events" ? "event" : "connection"}${valid.length === 1 ? "" : "s"}`}
          </button>
        </div>
      </div>
    </div>
  );
}
