"use client";

import { useEffect, useState } from "react";
import { CATEGORY_MAP, LANE_MAP, type HistoryEvent } from "@/lib/taxonomy";
import { formatYearRange } from "@/lib/timescale";
import { adminHeaders } from "@/lib/adminClient";

interface Props {
  onClose: () => void;
  onRestored: (e: HistoryEvent) => void;
}

// Mounted only while open, so it fetches once on mount.
export default function TrashDrawer({ onClose, onRestored }: Props) {
  const [items, setItems] = useState<HistoryEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<number | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/trash", { headers: adminHeaders() })
      .then((r) => r.json())
      .then((d) => !cancelled && setItems(d.events ?? []))
      .catch(() => !cancelled && setItems([]))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, []);

  const restore = async (e: HistoryEvent) => {
    setBusyId(e.id);
    try {
      const res = await fetch(`/api/events/${e.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json", ...adminHeaders() },
        body: JSON.stringify({ restore: true }),
      });
      if (res.ok) {
        setItems((prev) => prev.filter((x) => x.id !== e.id));
        onRestored(e);
      }
    } finally {
      setBusyId(null);
    }
  };

  const purge = async (e: HistoryEvent) => {
    setBusyId(e.id);
    try {
      const res = await fetch(`/api/events/${e.id}?hard=true`, { method: "DELETE", headers: adminHeaders() });
      if (res.ok) setItems((prev) => prev.filter((x) => x.id !== e.id));
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="fixed inset-0 z-[55] flex justify-end bg-black/50 backdrop-blur-sm" onClick={onClose}>
      <div
        onClick={(e) => e.stopPropagation()}
        className="animate-slide-right flex h-full w-full max-w-sm flex-col border-l border-white/10 bg-slate-950/95 shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-white/10 px-4 py-3">
          <div>
            <h2 className="text-base font-semibold text-slate-100">Trash</h2>
            <p className="text-[11px] text-slate-500">Deleted events are kept here until you purge them.</p>
          </div>
          <button onClick={onClose} aria-label="Close trash" className="rounded-full p-1 text-slate-400 hover:bg-white/10 hover:text-slate-100">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M18 6 6 18M6 6l12 12" strokeLinecap="round" />
            </svg>
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-3">
          {loading && <p className="px-2 py-6 text-center text-sm text-slate-500">Loading…</p>}
          {!loading && items.length === 0 && (
            <p className="px-2 py-10 text-center text-sm text-slate-500">Trash is empty.</p>
          )}
          {items.map((e) => {
            const cat = CATEGORY_MAP[e.category];
            return (
              <div key={e.id} className="mb-2 rounded-xl border border-white/10 bg-white/[0.02] p-3">
                <div className="flex items-start gap-2">
                  <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full" style={{ background: cat?.color }} />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-medium text-slate-200">{e.title}</div>
                    <div className="font-mono text-[11px] text-slate-500">
                      {formatYearRange(e.yearStart, e.yearEnd)} · {LANE_MAP[e.lane]?.label}
                    </div>
                  </div>
                </div>
                <div className="mt-2 flex gap-2">
                  <button
                    disabled={busyId === e.id}
                    onClick={() => restore(e)}
                    className="rounded-lg border border-sky-400/30 bg-sky-500/10 px-2.5 py-1 text-xs font-medium text-sky-200 transition hover:bg-sky-500/20 disabled:opacity-50"
                  >
                    Restore
                  </button>
                  <button
                    disabled={busyId === e.id}
                    onClick={() => purge(e)}
                    className="rounded-lg border border-red-400/30 bg-red-500/10 px-2.5 py-1 text-xs font-medium text-red-300 transition hover:bg-red-500/20 disabled:opacity-50"
                  >
                    Delete forever
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
