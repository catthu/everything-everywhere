"use client";

import { useMemo, useState } from "react";
import { LANES, CATEGORIES, type HistoryEvent, type Polity, type Source } from "@/lib/taxonomy";
import { formatYear } from "@/lib/timescale";
import { adminHeaders } from "@/lib/adminClient";

interface Props {
  editEvent?: HistoryEvent | null; // present → edit mode
  /** visitor mode: submits to the review queue instead of creating directly */
  suggest?: boolean;
  defaultYear: number | null;
  polities: Polity[];
  events: HistoryEvent[]; // for the optional parent picker
  onClose: () => void;
  onSaved: (e: HistoryEvent, mode: "create" | "edit") => void;
  onSuggested?: () => void;
}

const field =
  "w-full rounded-lg border border-white/10 bg-slate-900/70 px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:border-sky-400/60 focus:outline-none focus:ring-1 focus:ring-sky-400/40";
const label = "mb-1 block text-xs font-medium text-slate-400";

const str = (v: number | string | null | undefined) =>
  v === null || v === undefined ? "" : String(v);

export default function AddEventModal({
  editEvent,
  suggest = false,
  defaultYear,
  polities,
  events,
  onClose,
  onSaved,
  onSuggested,
}: Props) {
  const isEdit = !!editEvent;
  const [title, setTitle] = useState(editEvent?.title ?? "");
  const [description, setDescription] = useState(editEvent?.description ?? "");
  const [yearStart, setYearStart] = useState<string>(
    editEvent ? String(editEvent.yearStart) : defaultYear != null ? String(Math.round(defaultYear)) : "",
  );
  const [yearEnd, setYearEnd] = useState(str(editEvent?.yearEnd));
  const [lane, setLane] = useState(editEvent?.lane ?? LANES[3].key);
  const [category, setCategory] = useState(editEvent?.category ?? CATEGORIES[3].key);
  const [polityId, setPolityId] = useState<string>(
    editEvent?.polityId != null ? String(editEvent.polityId) : "",
  );
  const [importance, setImportance] = useState(editEvent?.importance ?? 3);

  // polities available for the currently chosen lane
  const lanePolities = useMemo(
    () => polities.filter((p) => p.lane === lane).sort((a, b) => a.startYear - b.startYear),
    [polities, lane],
  );
  const [lat, setLat] = useState(str(editEvent?.lat));
  const [lng, setLng] = useState(str(editEvent?.lng));
  const [imageUrl, setImageUrl] = useState(editEvent?.imageUrl ?? "");
  const [sourceUrl, setSourceUrl] = useState(editEvent?.sourceUrl ?? "");
  const [sources, setSources] = useState<Source[]>(editEvent?.sources ?? []);
  const [parentId, setParentId] = useState<string>(
    editEvent?.parentId != null ? String(editEvent.parentId) : "",
  );
  const [busy, setBusy] = useState(false);

  // candidate parents: any event except self and this event's own descendants
  const parentOptions = useMemo(() => {
    const selfId = editEvent?.id;
    const descendants = new Set<number>();
    if (selfId != null) {
      const kids = new Map<number, number[]>();
      for (const e of events) {
        if (e.parentId == null) continue;
        const arr = kids.get(e.parentId) ?? [];
        arr.push(e.id);
        kids.set(e.parentId, arr);
      }
      const stack = [selfId];
      while (stack.length) {
        const id = stack.pop()!;
        for (const c of kids.get(id) ?? []) {
          if (!descendants.has(c)) {
            descendants.add(c);
            stack.push(c);
          }
        }
      }
    }
    return events
      .filter((e) => e.id !== selfId && !descendants.has(e.id))
      .sort((a, b) => a.title.localeCompare(b.title));
  }, [events, editEvent]);
  const [error, setError] = useState<string | null>(null);
  const [enriching, setEnriching] = useState(false);
  const [enrichMsg, setEnrichMsg] = useState<string | null>(null);

  const enrich = async () => {
    if (!title.trim()) {
      setEnrichMsg("Enter a title first.");
      return;
    }
    setEnriching(true);
    setEnrichMsg(null);
    try {
      const res = await fetch(`/api/enrich?title=${encodeURIComponent(title.trim())}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Lookup failed");
      const filled: string[] = [];
      if (data.imageUrl && !imageUrl) {
        setImageUrl(data.imageUrl);
        filled.push("image");
      }
      if (data.sourceUrl && !sourceUrl) {
        setSourceUrl(data.sourceUrl);
        filled.push("source");
      }
      if (data.extract && !description.trim()) {
        setDescription(data.extract);
        filled.push("description");
      }
      setEnrichMsg(
        filled.length ? `Filled ${filled.join(", ")} from Wikipedia.` : "Nothing new to fill.",
      );
    } catch (err) {
      setEnrichMsg(err instanceof Error ? err.message : "Lookup failed");
    } finally {
      setEnriching(false);
    }
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const payload = {
        title,
        description,
        yearStart: Number(yearStart),
        yearEnd: yearEnd === "" ? null : Number(yearEnd),
        lane,
        category,
        polityId: polityId === "" ? null : Number(polityId),
        parentId: parentId === "" ? null : Number(parentId),
        importance,
        lat: lat === "" ? null : Number(lat),
        lng: lng === "" ? null : Number(lng),
        imageUrl: imageUrl || null,
        sourceUrl: sourceUrl || null,
        sources: sources.filter((s) => s.url.trim() !== ""),
      };
      const res = await fetch(
        suggest ? "/api/suggestions" : isEdit ? `/api/events/${editEvent!.id}` : "/api/events",
        {
          method: isEdit && !suggest ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json", ...(suggest ? {} : adminHeaders()) },
          body: JSON.stringify(payload),
        },
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Failed to save event");
      if (suggest) onSuggested?.();
      else onSaved(data.event, isEdit ? "edit" : "create");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <form
        onClick={(e) => e.stopPropagation()}
        onSubmit={submit}
        className="animate-pop max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-white/10 bg-slate-950/95 p-6 shadow-2xl"
      >
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-semibold text-slate-100">
            {suggest ? "Suggest an event" : isEdit ? "Edit event" : "Add an event"}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full p-1 text-slate-400 hover:bg-white/10 hover:text-slate-100"
            aria-label="Close"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M18 6 6 18M6 6l12 12" strokeLinecap="round" />
            </svg>
          </button>
        </div>

        <div className="space-y-3">
          <div>
            <label className={label}>Title *</label>
            <div className="flex gap-2">
              <input className={field} value={title} onChange={(e) => setTitle(e.target.value)} required placeholder="e.g. Founding of Rome" />
              <button
                type="button"
                onClick={enrich}
                disabled={enriching}
                title="Fill description, image, and source from Wikipedia"
                className="shrink-0 rounded-lg border border-violet-400/30 bg-violet-500/10 px-3 py-2 text-xs font-medium text-violet-200 transition hover:bg-violet-500/20 disabled:opacity-50"
              >
                {enriching ? "…" : "✨ Wikipedia"}
              </button>
            </div>
            {enrichMsg && <p className="mt-1 text-[11px] text-slate-400">{enrichMsg}</p>}
          </div>
          <div>
            <label className={label}>Description</label>
            <textarea className={field} rows={2} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="What happened, and why it matters." />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={label}>Start year (negative = BCE)</label>
              <input className={field} type="number" value={yearStart} onChange={(e) => setYearStart(e.target.value)} required placeholder="-753" />
            </div>
            <div>
              <label className={label}>End year (optional)</label>
              <input className={field} type="number" value={yearEnd} onChange={(e) => setYearEnd(e.target.value)} placeholder="for spans" />
            </div>
          </div>
          <p className="-mt-1 text-[11px] text-slate-500">
            Deep time works too: the Big Bang is <span className="font-mono">-13800000000</span>.
          </p>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={label}>Region / lane</label>
              <select
                className={field}
                value={lane}
                onChange={(e) => {
                  setLane(e.target.value as typeof lane);
                  setPolityId(""); // polities are lane-specific
                }}
              >
                {LANES.map((l) => (
                  <option key={l.key} value={l.key}>{l.label}</option>
                ))}
              </select>
            </div>
            <div>
              <label className={label}>Category</label>
              <select className={field} value={category} onChange={(e) => setCategory(e.target.value as typeof category)}>
                {CATEGORIES.map((c) => (
                  <option key={c.key} value={c.key}>{c.label}</option>
                ))}
              </select>
            </div>
          </div>

          {lanePolities.length > 0 && (
            <div>
              <label className={label}>
                Polity <span className="text-slate-600">(optional — country/state within the region)</span>
              </label>
              <select className={field} value={polityId} onChange={(e) => setPolityId(e.target.value)}>
                <option value="">— none —</option>
                {lanePolities.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({formatYear(p.startYear)}–{p.endYear != null ? formatYear(p.endYear) : "now"})
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label className={label}>
              Contained in <span className="text-slate-600">(optional — a broader composite event, for semantic zoom)</span>
            </label>
            <select className={field} value={parentId} onChange={(e) => setParentId(e.target.value)}>
              <option value="">— none (top-level) —</option>
              {parentOptions.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.title} ({formatYear(e.yearStart)})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className={label}>Importance: {importance}</label>
            <input type="range" min={1} max={5} value={importance} onChange={(e) => setImportance(Number(e.target.value))} className="w-full accent-sky-400" />
          </div>

          <div>
            <div className="mb-1 flex items-center justify-between">
              <label className={label}>Sources / citations</label>
              <button
                type="button"
                onClick={() => setSources((s) => [...s, { title: "", url: "" }])}
                className="rounded-md px-2 py-0.5 text-[11px] font-medium text-sky-300 hover:bg-white/5"
              >
                + Add source
              </button>
            </div>
            {sources.length === 0 && (
              <p className="text-[11px] text-slate-500">Cite where this event comes from (title + link).</p>
            )}
            <div className="space-y-2">
              {sources.map((s, i) => (
                <div key={i} className="flex gap-2">
                  <input
                    className={field + " flex-[2]"}
                    placeholder="Title (e.g. Wikipedia)"
                    value={s.title}
                    onChange={(e) =>
                      setSources((arr) => arr.map((x, j) => (j === i ? { ...x, title: e.target.value } : x)))
                    }
                  />
                  <input
                    className={field + " flex-[3]"}
                    placeholder="https://…"
                    value={s.url}
                    onChange={(e) =>
                      setSources((arr) => arr.map((x, j) => (j === i ? { ...x, url: e.target.value } : x)))
                    }
                  />
                  <button
                    type="button"
                    onClick={() => setSources((arr) => arr.filter((_, j) => j !== i))}
                    aria-label="Remove source"
                    className="shrink-0 rounded-lg border border-white/10 px-2 text-slate-400 hover:bg-red-500/20 hover:text-red-300"
                  >
                    ×
                  </button>
                </div>
              ))}
            </div>
          </div>

          <details className="rounded-lg border border-white/10 bg-white/[0.02] p-3" open={isEdit && (!!editEvent?.lat || !!editEvent?.imageUrl)}>
            <summary className="cursor-pointer text-xs font-medium text-slate-400">Optional: location & media</summary>
            <div className="mt-3 space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className={label}>Latitude</label>
                  <input className={field} type="number" step="any" value={lat} onChange={(e) => setLat(e.target.value)} placeholder="41.9" />
                </div>
                <div>
                  <label className={label}>Longitude</label>
                  <input className={field} type="number" step="any" value={lng} onChange={(e) => setLng(e.target.value)} placeholder="12.5" />
                </div>
              </div>
              <div>
                <label className={label}>Image URL</label>
                <input className={field} value={imageUrl} onChange={(e) => setImageUrl(e.target.value)} placeholder="https://…" />
              </div>
              <div>
                <label className={label}>Source URL</label>
                <input className={field} value={sourceUrl} onChange={(e) => setSourceUrl(e.target.value)} placeholder="https://…" />
              </div>
            </div>
          </details>

          {error && <p className="text-sm text-red-400">{error}</p>}
        </div>

        <div className="mt-5 flex justify-end gap-2">
          <button type="button" onClick={onClose} className="rounded-lg px-4 py-2 text-sm text-slate-300 hover:bg-white/5">
            Cancel
          </button>
          <button type="submit" disabled={busy} className="rounded-lg bg-sky-500 px-4 py-2 text-sm font-medium text-white transition hover:bg-sky-400 disabled:opacity-50">
            {busy ? "Saving…" : suggest ? "Submit suggestion" : isEdit ? "Save changes" : "Add event"}
          </button>
        </div>
      </form>
    </div>
  );
}
