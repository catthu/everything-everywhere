"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { LANE_MAP, CATEGORY_MAP, type LaneKey, type CategoryKey } from "@/lib/taxonomy";
import { formatYearRange } from "@/lib/timescale";
import { getAdminKey, setAdminKey, clearAdminKey, adminHeaders } from "@/lib/adminClient";

interface SuggestionView {
  id: number;
  suggester: string;
  createdAt: string;
  payload: {
    title: string;
    description?: string;
    yearStart: number;
    yearEnd?: number | null;
    lane: string;
    category: string;
    lat?: number | null;
    lng?: number | null;
    importance?: number;
    sources?: { title: string; url: string }[];
  };
}

type Phase = "locked" | "checking" | "open";

export default function ReviewPage() {
  const [phase, setPhase] = useState<Phase>("locked");
  const [password, setPassword] = useState("");
  const [authError, setAuthError] = useState<string | null>(null);
  const [pending, setPending] = useState<SuggestionView[] | null>(null);
  const [busyId, setBusyId] = useState<number | "all" | null>(null);
  const [done, setDone] = useState({ approved: 0, rejected: 0 });

  const load = useCallback(async (key: string): Promise<boolean> => {
    const res = await fetch("/api/suggestions?status=pending", {
      headers: { "x-admin-key": key },
    });
    if (!res.ok) return false;
    const data = await res.json();
    setPending(data.suggestions);
    return true;
  }, []);

  // an already-stored key unlocks silently
  useEffect(() => {
    const key = getAdminKey();
    if (!key) return;
    let cancelled = false;
    (async () => {
      if ((await load(key)) && !cancelled) setPhase("open");
    })();
    return () => {
      cancelled = true;
    };
  }, [load]);

  const unlock = async (e: React.FormEvent) => {
    e.preventDefault();
    setPhase("checking");
    setAuthError(null);
    if (await load(password.trim())) {
      setAdminKey(password.trim());
      setPhase("open");
    } else {
      setPhase("locked");
      setAuthError("That password didn't work.");
    }
  };

  const review = async (id: number, action: "approve" | "reject") => {
    setBusyId(id);
    try {
      const res = await fetch(`/api/suggestions/${id}`, {
        method: "POST",
        headers: { "Content-Type": "application/json", ...adminHeaders() },
        body: JSON.stringify({ action }),
      });
      if (res.ok) {
        setPending((prev) => prev?.filter((s) => s.id !== id) ?? null);
        setDone((d) => ({ ...d, [action === "approve" ? "approved" : "rejected"]: d[action === "approve" ? "approved" : "rejected"] + 1 }));
      }
    } finally {
      setBusyId(null);
    }
  };

  const approveAll = async () => {
    if (!pending?.length) return;
    setBusyId("all");
    try {
      for (const s of [...pending]) {
        // sequential on purpose: keeps ids/parent references consistent
        await review(s.id, "approve");
      }
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="min-h-dvh bg-[#070912] text-slate-100">
      <header className="flex items-center justify-between border-b border-white/10 bg-slate-950/60 px-5 py-3 backdrop-blur-md">
        <div className="flex items-center gap-2">
          <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-gradient-to-br from-emerald-400 to-sky-500 text-sm font-bold text-slate-950">
            ✓
          </div>
          <h1 className="text-[15px] font-semibold tracking-tight">Review suggestions</h1>
        </div>
        <div className="flex items-center gap-3 text-xs">
          {phase === "open" && (
            <button
              onClick={() => {
                clearAdminKey();
                setPending(null);
                setPhase("locked");
              }}
              className="text-slate-500 hover:text-slate-300"
            >
              Lock
            </button>
          )}
          <Link href="/" className="text-sky-400 hover:underline">
            ← Back to the timeline
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-5 py-8">
        {phase !== "open" ? (
          <form onSubmit={unlock} className="mx-auto mt-16 max-w-sm text-center">
            <div className="mb-3 text-4xl">🔐</div>
            <h2 className="text-lg font-semibold">Reviewer access</h2>
            <p className="mt-1 text-sm text-slate-400">
              Enter the admin password to see and approve suggested events.
            </p>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Admin password"
              autoFocus
              className="mt-4 w-full rounded-lg border border-white/10 bg-slate-900/70 px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:border-emerald-400/60 focus:outline-none"
            />
            {authError && <p className="mt-2 text-xs text-red-400">{authError}</p>}
            <button
              type="submit"
              disabled={phase === "checking" || !password.trim()}
              className="mt-3 w-full rounded-lg bg-emerald-500 px-4 py-2 text-sm font-semibold text-white transition hover:bg-emerald-400 disabled:opacity-50"
            >
              {phase === "checking" ? "Checking…" : "Unlock"}
            </button>
          </form>
        ) : (
          <>
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm text-slate-400">
                <span className="font-semibold text-slate-200">{pending?.length ?? 0}</span> pending
                {done.approved + done.rejected > 0 && (
                  <span className="ml-2 text-xs text-slate-500">
                    ({done.approved} approved · {done.rejected} rejected this session)
                  </span>
                )}
              </p>
              {(pending?.length ?? 0) > 1 && (
                <button
                  onClick={approveAll}
                  disabled={busyId != null}
                  className="rounded-lg bg-emerald-500/15 px-3 py-1.5 text-xs font-semibold text-emerald-300 ring-1 ring-inset ring-emerald-400/30 transition hover:bg-emerald-500/25 disabled:opacity-50"
                >
                  {busyId === "all" ? "Approving…" : `Approve all ${pending!.length}`}
                </button>
              )}
            </div>

            {pending?.length === 0 && (
              <p className="rounded-xl border border-white/10 bg-white/5 px-4 py-10 text-center text-sm text-slate-400">
                Nothing waiting for review. 🎉
              </p>
            )}

            <ul className="space-y-3">
              {pending?.map((s) => {
                const cat = CATEGORY_MAP[s.payload.category as CategoryKey];
                const lane = LANE_MAP[s.payload.lane as LaneKey];
                return (
                  <li
                    key={s.id}
                    className="rounded-xl border border-white/10 bg-slate-950/70 p-4"
                  >
                    <div className="flex items-start justify-between gap-4">
                      <div className="min-w-0">
                        <div className="mb-0.5 flex items-center gap-2 text-[11px] font-medium uppercase tracking-wide text-slate-400">
                          <span className="inline-block h-2 w-2 rounded-full" style={{ background: cat?.color ?? "#64748b" }} />
                          {cat?.label ?? s.payload.category} · {lane?.label ?? s.payload.lane}
                          {s.payload.importance != null && <span>· imp {s.payload.importance}</span>}
                        </div>
                        <h3 className="font-semibold text-slate-100">{s.payload.title}</h3>
                        <div className="font-mono text-xs text-sky-300">
                          {formatYearRange(s.payload.yearStart, s.payload.yearEnd ?? null)}
                        </div>
                        {s.payload.description && (
                          <p className="mt-1.5 text-sm leading-relaxed text-slate-300">
                            {s.payload.description}
                          </p>
                        )}
                        {(s.payload.sources?.length ?? 0) > 0 && (
                          <p className="mt-1 truncate text-xs text-slate-500">
                            {s.payload.sources!.map((x) => x.url).join(" · ")}
                          </p>
                        )}
                        {s.suggester && (
                          <p className="mt-1 text-[11px] text-slate-500">from {s.suggester}</p>
                        )}
                      </div>
                      <div className="flex shrink-0 flex-col gap-2">
                        <button
                          onClick={() => review(s.id, "approve")}
                          disabled={busyId != null}
                          className="rounded-lg bg-emerald-500 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-emerald-400 disabled:opacity-50"
                        >
                          ✓ Approve
                        </button>
                        <button
                          onClick={() => review(s.id, "reject")}
                          disabled={busyId != null}
                          className="rounded-lg border border-red-400/30 bg-red-500/10 px-3 py-1.5 text-xs font-medium text-red-300 transition hover:bg-red-500/20 disabled:opacity-50"
                        >
                          ✕ Reject
                        </button>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </main>
    </div>
  );
}
