"use client";

import { useState } from "react";
import {
  CONNECTION_KINDS,
  type HistoryEvent,
  type Connection,
  type ConnectionKind,
} from "@/lib/taxonomy";
import { formatYear } from "@/lib/timescale";
import { adminHeaders } from "@/lib/adminClient";

interface Props {
  from: HistoryEvent; // chronologically earlier (the cause)
  to: HistoryEvent; // chronologically later (the effect)
  onClose: () => void;
  onCreated: (c: Connection) => void;
}

export default function ConnectModal({ from, to, onClose, onCreated }: Props) {
  const [kind, setKind] = useState<ConnectionKind>("cause");
  const [label, setLabel] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/connections", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...adminHeaders() },
        body: JSON.stringify({ fromId: from.id, toId: to.id, kind, label }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Failed to link");
      onCreated(data.connection);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <form
        onClick={(e) => e.stopPropagation()}
        onSubmit={submit}
        className="animate-pop w-full max-w-md rounded-2xl border border-white/10 bg-slate-950/95 p-6 shadow-2xl"
      >
        <h2 className="mb-1 text-lg font-semibold text-slate-100">Draw a thread</h2>
        <p className="mb-4 text-xs text-slate-500">
          How did the earlier event lead to the later one?
        </p>

        {/* from → to summary */}
        <div className="mb-4 flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.03] p-3 text-sm">
          <div className="min-w-0 flex-1">
            <div className="truncate font-medium text-slate-200">{from.title}</div>
            <div className="font-mono text-[11px] text-slate-500">{formatYear(from.yearStart)}</div>
          </div>
          <span className="shrink-0 text-lg text-amber-300">→</span>
          <div className="min-w-0 flex-1 text-right">
            <div className="truncate font-medium text-slate-200">{to.title}</div>
            <div className="font-mono text-[11px] text-slate-500">{formatYear(to.yearStart)}</div>
          </div>
        </div>

        <label className="mb-1 block text-xs font-medium text-slate-400">Type of thread</label>
        <div className="mb-4 grid grid-cols-2 gap-2">
          {CONNECTION_KINDS.map((k) => {
            const on = kind === k.key;
            return (
              <button
                key={k.key}
                type="button"
                onClick={() => setKind(k.key)}
                className="flex items-center gap-2 rounded-lg px-3 py-2 text-left text-sm transition"
                style={{
                  background: on ? k.color + "22" : "rgba(255,255,255,0.02)",
                  boxShadow: on
                    ? `inset 0 0 0 1.5px ${k.color}`
                    : "inset 0 0 0 1px rgba(255,255,255,0.06)",
                  color: on ? "#f1f5f9" : "#94a3b8",
                }}
              >
                <span
                  className="h-2.5 w-2.5 shrink-0 rounded-full"
                  style={{ background: k.color }}
                />
                {k.label}
              </button>
            );
          })}
        </div>

        <label className="mb-1 block text-xs font-medium text-slate-400">
          Label <span className="text-slate-600">(optional)</span>
        </label>
        <input
          value={label}
          onChange={(e) => setLabel(e.target.value)}
          placeholder="e.g. blocked land routes push Europe to sea"
          className="w-full rounded-lg border border-white/10 bg-slate-900/70 px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:border-amber-400/60 focus:outline-none focus:ring-1 focus:ring-amber-400/40"
        />

        {error && <p className="mt-3 text-sm text-red-400">{error}</p>}

        <div className="mt-5 flex justify-end gap-2">
          <button type="button" onClick={onClose} className="rounded-lg px-4 py-2 text-sm text-slate-300 hover:bg-white/5">
            Cancel
          </button>
          <button
            type="submit"
            disabled={busy}
            className="rounded-lg bg-amber-500 px-4 py-2 text-sm font-medium text-slate-950 transition hover:bg-amber-400 disabled:opacity-50"
          >
            {busy ? "Linking…" : "Create thread"}
          </button>
        </div>
      </form>
    </div>
  );
}
