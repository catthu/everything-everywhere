"use client";

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import Timeline, { type Viewport } from "./Timeline";
import WorldMap from "./WorldMap";
import TimeScroller from "./TimeScroller";
import DetailPanel from "./DetailPanel";
import YearSlice from "./YearSlice";
import AddEventModal from "./AddEventModal";
import ConnectModal from "./ConnectModal";
import TrashDrawer from "./TrashDrawer";
import CsvModal from "./CsvModal";
import Toast, { type ToastData } from "./Toast";
import Link from "next/link";
import StoryBar from "./StoryBar";
import StoryPanel from "./StoryPanel";
import {
  CATEGORIES,
  type HistoryEvent,
  type CategoryKey,
  type Connection,
  type Polity,
  type LaneKey,
  type Story,
} from "@/lib/taxonomy";
import { encodeState, decodeState } from "@/lib/urlState";
import { searchEventIds, expandWithParents } from "@/lib/searchEvents";
import { adminHeaders, hasAdminKey } from "@/lib/adminClient";
import {
  yearToT,
  tToYear,
  formatYear,
  proximityWindow,
  BIG_BANG_YEAR,
  PRESENT_YEAR,
} from "@/lib/timescale";

interface Preset {
  label: string;
  left: number;
  right: number;
  cursor: number;
}

const PRESETS: Preset[] = [
  { label: "Everything", left: BIG_BANG_YEAR, right: PRESENT_YEAR, cursor: 0 },
  { label: "Big Bang", left: BIG_BANG_YEAR, right: -12_500_000_000, cursor: -13_600_000_000 },
  { label: "Life on Earth", left: -4_100_000_000, right: -400_000_000, cursor: -3_800_000_000 },
  { label: "Dinosaurs", left: -250_000_000, right: -55_000_000, cursor: -150_000_000 },
  { label: "Human Origins", left: -400_000, right: -6_000, cursor: -200_000 },
  { label: "Antiquity", left: -3500, right: 700, cursor: -500 },
  { label: "Year 1500", left: 1250, right: 1750, cursor: 1500 },
  { label: "Modern", left: 1750, right: PRESENT_YEAR + 5, cursor: 1969 },
];

function presetViewport(p: Preset): Viewport {
  return { t0: yearToT(p.left), t1: yearToT(p.right) };
}

interface Props {
  initialEvents: HistoryEvent[];
  initialConnections: Connection[];
  initialPolities: Polity[];
  initialStories: Story[];
  /** true when the server has a newsroom key — shows the World Street Journal links. */
  paperEnabled?: boolean;
}

export default function HistoryExplorer({
  initialEvents,
  initialConnections,
  initialPolities,
  initialStories,
  paperEnabled = false,
}: Props) {
  const [events, setEvents] = useState<HistoryEvent[]>(initialEvents);
  const [connections, setConnections] = useState<Connection[]>(initialConnections);
  const [polities] = useState<Polity[]>(initialPolities);
  const [stories] = useState<Story[]>(initialStories);
  const [expandedLanes, setExpandedLanes] = useState<Set<LaneKey>>(new Set());
  const [activeStoryId, setActiveStoryId] = useState<number | null>(null);
  const [storyStep, setStoryStep] = useState(0);
  const [showConnections, setShowConnections] = useState(true);
  const [linkingFrom, setLinkingFrom] = useState<HistoryEvent | null>(null);
  const [pendingLink, setPendingLink] = useState<
    { from: HistoryEvent; to: HistoryEvent } | null
  >(null);
  const [viewport, setViewport] = useState<Viewport>(() =>
    presetViewport(PRESETS[6]),
  ); // open on "Year 1500" to showcase the concept
  const [visibleCategories, setVisibleCategories] = useState<Set<string>>(
    () => new Set(CATEGORIES.map((c) => c.key)),
  );
  const [hovered, setHovered] = useState<{
    ev: HistoryEvent;
    x: number;
    y: number;
  } | null>(null);
  const [selected, setSelected] = useState<HistoryEvent | null>(null);
  const [cursorYear, setCursorYear] = useState<number | null>(1500);
  // a swept time range (drag on the timeline / map strip) → the slice lists everything in it
  const [rangeSel, setRangeSel] = useState<{ y0: number; y1: number } | null>(null);
  // search: matching events stay lit on the timeline/map, everything else dims
  const [searchQuery, setSearchQuery] = useState("");
  const [searchBoth, setSearchBoth] = useState(false); // false = titles only
  const lexicalIds = useMemo(
    () => searchEventIds(events, searchQuery, searchBoth),
    [events, searchQuery, searchBoth],
  );

  // semantic layer: debounce, then ask /api/search (embeds the query with the
  // locally cached model). Results are tagged with the query they answered so
  // stale responses are ignored by derivation, not by racy state juggling.
  const [semantic, setSemantic] = useState<{ q: string; ids: Set<number>; ok: boolean } | null>(null);
  useEffect(() => {
    const q = searchQuery.trim();
    if (q.length < 3) return; // lexical alone below this
    const ctl = new AbortController();
    const t = setTimeout(async () => {
      try {
        const res = await fetch(`/api/search?q=${encodeURIComponent(q)}`, { signal: ctl.signal });
        if (!res.ok) {
          setSemantic({ q, ids: new Set(), ok: false }); // model unavailable → lexical only
          return;
        }
        const { matches } = (await res.json()) as { matches: { title: string }[] };
        const byTitle = new Map(events.map((e) => [e.title, e.id]));
        const ids = new Set(
          matches.map((m) => byTitle.get(m.title)).filter((x): x is number => x != null),
        );
        setSemantic({ q, ids, ok: true });
      } catch {
        if (!ctl.signal.aborted) setSemantic({ q, ids: new Set(), ok: false });
      }
    }, 300);
    return () => {
      clearTimeout(t);
      ctl.abort();
    };
  }, [searchQuery, events]);

  const semanticFresh = semantic != null && semantic.q === searchQuery.trim();
  const searchIds = useMemo(() => {
    if (!lexicalIds && !(semanticFresh && semantic!.ids.size)) return lexicalIds;
    const out = new Set(lexicalIds ?? []);
    if (semanticFresh) for (const id of semantic!.ids) out.add(id);
    return out;
  }, [lexicalIds, semantic, semanticFresh]);
  // matched hidden children also light their ancestor composites (roll-up glow)
  const searchGlowIds = useMemo(
    () => (searchIds ? expandWithParents(searchIds, events) : null),
    [searchIds, events],
  );
  // the broad on-screen time range (the whole band viewport). A causal thread to an
  // event OUTSIDE this range isn't drawn at all; one inside the range but outside the
  // tight era window (mapFocus) is drawn as a ghost. Two thresholds, graceful decay.
  const mapRange = useMemo(
    () => ({ yearLeft: tToYear(viewport.t0), yearRight: tToYear(viewport.t1) }),
    [viewport],
  );
  // the map shows the SAME era-appropriate window as the "around the world" list —
  // the selected range if any, else the playhead ± the logarithmic proximity window.
  const mapFocus = useMemo(() => {
    if (rangeSel) return { yearLeft: rangeSel.y0, yearRight: rangeSel.y1 };
    if (cursorYear != null) {
      const w = proximityWindow(cursorYear);
      return { yearLeft: cursorYear - w, yearRight: cursorYear + w };
    }
    return mapRange;
  }, [rangeSel, cursorYear, mapRange]);
  const [view, setView] = useState<"timeline" | "map">("timeline");
  const [showAdd, setShowAdd] = useState(false);
  const [editing, setEditing] = useState<HistoryEvent | null>(null);
  const [showTrash, setShowTrash] = useState(false);
  const [showCsv, setShowCsv] = useState(false);
  const [toast, setToast] = useState<ToastData | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const toastSeq = useRef(0);
  const [showSlice, setShowSlice] = useState(true);
  // phones: the info panel is a bottom sheet — collapsed "peek" bar ↔ expanded.
  // Desktop (md+) ignores this and always shows the side column.
  const [sheetOpen, setSheetOpen] = useState(false);
  const [activePreset, setActivePreset] = useState<string>("Year 1500");
  // map "play": autoplay sweeps the playhead across the band once; scrubbing =
  // the user dragging the band. Either counts as "moving" → the map animates threads.
  const [playing, setPlaying] = useState(false);
  const [scrubbing, setScrubbing] = useState(false);
  const focusMoving = playing || scrubbing;
  // playback speed multiplier (1 = ~11s per band sweep); read via a ref inside
  // the rAF loop so dragging the slider retimes playback without restarting it.
  const [playSpeed, setPlaySpeed] = useState(1);
  const playSpeedRef = useRef(1);
  useEffect(() => {
    playSpeedRef.current = playSpeed;
  }, [playSpeed]);
  const playRef = useRef<{ raf: number | null; t: number; last: number }>({
    raf: null,
    t: 0,
    last: 0,
  });

  // admin mode: unlocked by entering the password on /review (stored locally,
  // verified server-side on every mutating call — this flag only shapes the UI)
  const admin = useSyncExternalStore(
    (onChange) => {
      window.addEventListener("storage", onChange);
      return () => window.removeEventListener("storage", onChange);
    },
    () => hasAdminKey(),
    () => false,
  );

  // media query as an external store (SSR-safe, no setState-in-effect)
  const reducedMotion = useSyncExternalStore(
    (onChange) => {
      const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
      mq.addEventListener("change", onChange);
      return () => mq.removeEventListener("change", onChange);
    },
    () => window.matchMedia("(prefers-reduced-motion: reduce)").matches,
    () => false,
  );

  // ── Permalink: restore state from the URL hash on first load ──
  const hydrated = useRef(false);
  const hashTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  // One-time hydration from an external system (the URL); the sync setState
  // calls are intentional and run exactly once on mount.
  /* eslint-disable react-hooks/set-state-in-effect */
  useEffect(() => {
    const s = decodeState(window.location.hash);
    if (s.t0 != null && s.t1 != null) {
      setViewport({ t0: s.t0, t1: s.t1 });
      setActivePreset("");
    }
    if (s.cursorYear !== undefined) setCursorYear(s.cursorYear);
    if (s.view) setView(s.view);
    if (s.showConnections !== undefined) setShowConnections(s.showConnections);
    if (s.categories) setVisibleCategories(new Set(s.categories));
    if (s.selectedId != null) {
      const found = initialEvents.find((e) => e.id === s.selectedId);
      if (found) setSelected(found);
    }
    if (s.storyId != null) {
      const st = initialStories.find((x) => x.id === s.storyId);
      if (st) {
        setActiveStoryId(st.id);
        setStoryStep(0);
        setShowSlice(false);
        if (s.t0 == null) {
          // no explicit viewport → fit to the story's span
          const ys = st.eventIds
            .map((id) => initialEvents.find((e) => e.id === id)?.yearStart)
            .filter((y): y is number => y != null);
          if (ys.length) {
            let t0 = yearToT(Math.min(...ys));
            let t1 = yearToT(Math.max(...ys));
            const pad = (t1 - t0) * 0.12 || 0.3;
            t0 -= pad;
            t1 += pad;
            setViewport({ t0, t1 });
            setActivePreset("");
          }
        }
      }
    }
    hydrated.current = true;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  /* eslint-enable react-hooks/set-state-in-effect */

  // ── Permalink: sync state → URL hash (debounced; replaceState, no history spam) ──
  useEffect(() => {
    if (!hydrated.current) return;
    if (hashTimer.current) clearTimeout(hashTimer.current);
    hashTimer.current = setTimeout(() => {
      const hash = encodeState({
        t0: viewport.t0,
        t1: viewport.t1,
        cursorYear,
        view,
        categories: [...visibleCategories] as CategoryKey[],
        showConnections,
        selectedId: selected?.id ?? null,
        storyId: activeStoryId,
      });
      history.replaceState(null, "", `#${hash}`);
    }, 350);
    return () => {
      if (hashTimer.current) clearTimeout(hashTimer.current);
    };
  }, [viewport, cursorYear, view, visibleCategories, showConnections, selected, activeStoryId]);

  const copyPermalink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      showToast({ message: "Link copied — it restores this exact view" }, 3500);
    } catch {
      showToast({ message: "Couldn't copy — copy the URL from the address bar" }, 4000);
    }
  };

  const toggleCategory = (key: CategoryKey) => {
    setVisibleCategories((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const allOn = visibleCategories.size === CATEGORIES.length;
  const toggleAll = () =>
    setVisibleCategories(
      allOn ? new Set() : new Set(CATEGORIES.map((c) => c.key)),
    );

  // ── eased viewport animation (presets, story jumps) ──
  const viewportRef = useRef(viewport);
  useEffect(() => {
    viewportRef.current = viewport;
  }, [viewport]);
  const vpAnimRef = useRef<number | null>(null);

  // ── autoplay: sweep the playhead across the band's visible range ONCE.
  //    Advancing in log-time keeps the pace even; the cursor drives the map. ──
  useEffect(() => {
    if (!playing) return;
    const st = playRef.current;
    const vp0 = viewportRef.current;
    // start from the current playhead, clamped into the band's visible range; if
    // it's already at/past the end, rewind so ▶ Play always runs a full sweep.
    const start = cursorYear != null ? yearToT(cursorYear) : vp0.t0;
    st.t =
      start >= vp0.t1 - (vp0.t1 - vp0.t0) * 0.02 ? vp0.t0 : Math.max(start, vp0.t0);
    st.last = 0;
    let acc = 0;
    const step = (now: number) => {
      if (st.last === 0) st.last = now;
      const dt = Math.min(0.05, (now - st.last) / 1000); // clamp big gaps
      st.last = now;
      const { t0, t1 } = viewportRef.current;
      st.t += ((t1 - t0) / 11) * playSpeedRef.current * dt; // ~11s per sweep at 1×
      if (st.t >= t1) {
        // reached the end: settle on the final year and stop (play once)
        setCursorYear(tToYear(t1));
        setRangeSel(null);
        setPlaying(false);
        return;
      }
      acc += dt;
      if (acc >= 0.033) {
        // ~30fps state updates keep the re-render cost down
        acc = 0;
        setCursorYear(tToYear(st.t));
        setRangeSel(null);
      }
      st.raf = requestAnimationFrame(step);
    };
    st.raf = requestAnimationFrame(step);
    return () => {
      if (st.raf != null) cancelAnimationFrame(st.raf);
      st.raf = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playing]);

  const stopViewportAnim = () => {
    if (vpAnimRef.current != null) {
      cancelAnimationFrame(vpAnimRef.current);
      vpAnimRef.current = null;
    }
  };

  const flyTo = (target: Viewport, ms = 500) => {
    stopViewportAnim();
    if (reducedMotion) {
      setViewport(target);
      return;
    }
    const from = viewportRef.current;
    let start: number | null = null; // taken from the first frame's timestamp
    const ease = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
    const step = (now: number) => {
      if (start == null) start = now;
      const p = Math.min(1, (now - start) / ms);
      const k = ease(p);
      setViewport({
        t0: from.t0 + (target.t0 - from.t0) * k,
        t1: from.t1 + (target.t1 - from.t1) * k,
      });
      vpAnimRef.current = p < 1 ? requestAnimationFrame(step) : null;
    };
    vpAnimRef.current = requestAnimationFrame(step);
  };

  useEffect(() => stopViewportAnim, []); // cancel on unmount

  const applyPreset = (p: Preset) => {
    setActivePreset(p.label);
    flyTo(presetViewport(p));
    setCursorYear(p.cursor);
    setShowSlice(true);
  };

  // fly the viewport to an event's span (used by ⊕ composite badges)
  const zoomToEvent = (e: HistoryEvent) => {
    setActivePreset("");
    const lo = yearToT(e.yearStart);
    const hi = yearToT(e.yearEnd ?? e.yearStart);
    if (hi - lo < 0.02) {
      flyTo({ t0: lo - 0.6, t1: hi + 0.6 }, 500);
    } else {
      const pad = (hi - lo) * 0.35; // generous so children are comfortably open
      flyTo({ t0: lo - pad, t1: hi + pad }, 500);
    }
    setSelected(e);
    setCursorYear(e.yearStart);
    setSheetOpen(true); // surface the detail sheet on phones
  };

  const handleSelect = (e: HistoryEvent) => {
    // If we're in "link" mode, the next click picks the target and opens the
    // thread-type picker (earlier event becomes the cause).
    if (linkingFrom && linkingFrom.id !== e.id) {
      const [from, to] =
        linkingFrom.yearStart <= e.yearStart ? [linkingFrom, e] : [e, linkingFrom];
      setPendingLink({ from, to });
      setLinkingFrom(null);
      return;
    }
    setPlaying(false); // picking an event to inspect halts the autoplay sweep
    setSelected(e);
    setCursorYear(e.yearStart);
    setSheetOpen(true); // surface the detail sheet on phones
  };

  // fly the viewport to the selected time range (the sidebar's ⤢ button)
  const zoomToRange = () => {
    if (!rangeSel) return;
    setActivePreset("");
    const lo = yearToT(rangeSel.y0);
    const hi = yearToT(rangeSel.y1);
    const pad = Math.max((hi - lo) * 0.08, 0.02);
    flyTo({ t0: lo - pad, t1: hi + pad }, 500);
  };

  // a drag on the timeline / map strip swept out a time range → show it in the slice
  const selectRange = (yearA: number, yearB: number) => {
    const y0 = Math.min(yearA, yearB);
    const y1 = Math.max(yearA, yearB);
    setRangeSel({ y0, y1 });
    setSelected(null);
    setShowSlice(true);
  };
  // a plain click / event pick reverts to a single moment
  const pickMoment = (yr: number) => {
    setPlaying(false); // a deliberate jump wins over the autoplay sweep
    setRangeSel(null);
    setCursorYear(yr);
    setShowSlice(true);
  };
  // manual band drag takes over from autoplay
  const handleScrubbing = (s: boolean) => {
    if (s) {
      setPlaying(false);
      setSelected(null); // scrubbing takes over focus; drop any stuck selection
    }
    setScrubbing(s);
  };

  // toggle autoplay; starting play clears any lingering selection so the
  // animated cause→effect threads aren't pinned to a stuck focused event.
  const togglePlay = () => {
    if (!playing) setSelected(null);
    setPlaying(!playing);
  };

  const onConnectionCreated = (c: Connection) => {
    setConnections((prev) => [...prev.filter((p) => p.id !== c.id), c]);
    setPendingLink(null);
    const anchor = events.find((e) => e.id === c.fromId) ?? null;
    if (anchor) setSelected(anchor);
  };

  const locateOnMap = (e: HistoryEvent) => {
    setView("map");
    setSelected(e);
  };

  // leaving the map stops autoplay — the Play/Pause control only exists there,
  // so a running sweep would otherwise drag the timeline cursor with no way out.
  const goTimeline = () => {
    setPlaying(false);
    setView("timeline");
  };

  const onSaved = (e: HistoryEvent, mode: "create" | "edit") => {
    setEvents((prev) =>
      mode === "edit" ? prev.map((x) => (x.id === e.id ? e : x)) : [...prev, e],
    );
    setShowAdd(false);
    setEditing(null);
    setSelected(e);
    setCursorYear(e.yearStart);
  };

  const showToast = (t: Omit<ToastData, "id">, ms = 7000) => {
    if (toastTimer.current) clearTimeout(toastTimer.current);
    const id = ++toastSeq.current;
    setToast({ ...t, id });
    toastTimer.current = setTimeout(() => {
      setToast((cur) => (cur?.id === id ? null : cur));
    }, ms);
  };

  const deleteEvent = async (e: HistoryEvent) => {
    // optimistic: drop the event and any arcs touching it
    const affected = connections.filter((c) => c.fromId === e.id || c.toId === e.id);
    setEvents((prev) => prev.filter((x) => x.id !== e.id));
    setConnections((prev) => prev.filter((c) => c.fromId !== e.id && c.toId !== e.id));
    setSelected(null);
    try {
      await fetch(`/api/events/${e.id}`, { method: "DELETE", headers: adminHeaders() });
    } catch {
      /* ignore; undo still available */
    }
    showToast({
      message: `Deleted “${e.title}”`,
      actionLabel: "Undo",
      onAction: async () => {
        try {
          await fetch(`/api/events/${e.id}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json", ...adminHeaders() },
            body: JSON.stringify({ restore: true }),
          });
        } catch {
          /* ignore */
        }
        setEvents((prev) =>
          prev.some((x) => x.id === e.id) ? prev : [...prev, e],
        );
        setConnections((prev) => {
          const have = new Set(prev.map((c) => c.id));
          return [...prev, ...affected.filter((c) => !have.has(c.id))];
        });
      },
    });
  };

  const deleteConnection = async (c: Connection) => {
    setConnections((prev) => prev.filter((x) => x.id !== c.id));
    try {
      await fetch(`/api/connections/${c.id}`, { method: "DELETE", headers: adminHeaders() });
    } catch {
      /* ignore */
    }
    showToast({
      message: "Thread removed",
      actionLabel: "Undo",
      onAction: async () => {
        try {
          await fetch(`/api/connections/${c.id}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ restore: true }),
          });
        } catch {
          /* ignore */
        }
        setConnections((prev) => (prev.some((x) => x.id === c.id) ? prev : [...prev, c]));
      },
    });
  };

  const restoreFromTrash = async (e: HistoryEvent) => {
    setEvents((prev) => (prev.some((x) => x.id === e.id) ? prev : [...prev, e]));
    // restoring an event may bring back its connections — refresh the arc set
    try {
      const data = await (await fetch("/api/connections")).json();
      if (data.connections) setConnections(data.connections);
    } catch {
      /* ignore */
    }
    showToast({ message: `Restored “${e.title}”` }, 4000);
  };

  const onImported = (imported: HistoryEvent[]) => {
    setEvents((prev) => [...prev, ...imported]);
    setShowCsv(false);
    showToast({ message: `Imported ${imported.length} event${imported.length === 1 ? "" : "s"}` }, 4000);
  };

  const enrichEvent = async (e: HistoryEvent) => {
    try {
      const res = await fetch(`/api/enrich?title=${encodeURIComponent(e.title)}`);
      const data = await res.json();
      if (!res.ok) {
        showToast({ message: data.error ?? "No Wikipedia match" }, 4000);
        return;
      }
      const merged = {
        ...e,
        imageUrl: e.imageUrl ?? data.imageUrl ?? null,
        sourceUrl: e.sourceUrl ?? data.sourceUrl ?? null,
        description: e.description?.trim() ? e.description : data.extract ?? "",
      };
      const patch = await fetch(`/api/events/${e.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json", ...adminHeaders() },
        body: JSON.stringify(merged),
      });
      const pd = await patch.json();
      if (patch.ok && pd.event) {
        setEvents((prev) => prev.map((x) => (x.id === e.id ? pd.event : x)));
        setSelected(pd.event);
        showToast({ message: `Enriched “${e.title}” from Wikipedia` }, 3500);
      } else {
        showToast({ message: pd.error ?? "Couldn't save enrichment" }, 4000);
      }
    } catch {
      showToast({ message: "Enrichment failed" }, 4000);
    }
  };

  const onImportedConnections = (imported: Connection[]) => {
    setConnections((prev) => {
      const have = new Set(prev.map((c) => c.id));
      return [...prev, ...imported.filter((c) => !have.has(c.id))];
    });
    setShowCsv(false);
    showToast({ message: `Imported ${imported.length} connection${imported.length === 1 ? "" : "s"}` }, 4000);
  };

  const centerYear = useMemo(
    () => Math.round(tToYear((viewport.t0 + viewport.t1) / 2)),
    [viewport],
  );

  // ── stories ──
  const activeStory = useMemo(
    () => (activeStoryId != null ? stories.find((s) => s.id === activeStoryId) ?? null : null),
    [activeStoryId, stories],
  );
  const eventById = useMemo(() => new Map(events.map((e) => [e.id, e])), [events]);
  const storiesForEvent = (id: number) => stories.filter((s) => s.eventIds.includes(id));

  const fitToEvents = (ids: number[]) => {
    const ys = ids.map((id) => eventById.get(id)?.yearStart).filter((y): y is number => y != null);
    if (ys.length === 0) return;
    const lo = Math.min(...ys);
    const hi = Math.max(...ys);
    let t0 = yearToT(lo);
    let t1 = yearToT(hi);
    if (t1 - t0 < 0.01) {
      t0 -= 0.3;
      t1 += 0.3;
    } else {
      const pad = (t1 - t0) * 0.12;
      t0 -= pad;
      t1 += pad;
    }
    setActivePreset("");
    flyTo({ t0, t1 }, 600);
  };

  const activateStory = (story: Story) => {
    setActiveStoryId(story.id);
    setStoryStep(0);
    setSelected(null);
    setShowSlice(false);
    setSheetOpen(true); // surface the story panel on phones
    fitToEvents(story.eventIds);
  };

  const exitStory = () => {
    setActiveStoryId(null);
    setSelected(null);
  };

  const goToStoryStep = (index: number) => {
    if (!activeStory) return;
    const id = activeStory.eventIds[index];
    const e = eventById.get(id);
    if (!e) return;
    setStoryStep(index);
    setSelected(e);
    setCursorYear(e.yearStart);
    // pan (keep zoom) to centre the event
    const span = viewportRef.current.t1 - viewportRef.current.t0;
    const c = yearToT(e.yearStart);
    flyTo({ t0: c - span / 2, t1: c + span / 2 }, 450);
  };

  return (
    <div className="relative flex h-[100dvh] w-full flex-col overflow-hidden bg-[#070912] text-slate-100">
      {/* ambient cosmic backdrop */}
      <div className="pointer-events-none absolute inset-0 opacity-70 [background:radial-gradient(1200px_600px_at_15%_-10%,rgba(56,189,248,0.10),transparent),radial-gradient(1000px_500px_at_90%_110%,rgba(167,139,250,0.10),transparent)]" />

      {/* ── Header ── */}
      <header className="relative z-20 border-b border-white/10 bg-slate-950/60 backdrop-blur-md">
        {/* row 1 — identity · search · views · primary action */}
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2 px-4 pb-1.5 pt-2.5">
          <div className="flex items-center gap-2">
            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-gradient-to-br from-sky-400 to-violet-500 text-sm font-bold text-slate-950">
              ✦
            </div>
            <h1 className="text-[15px] font-semibold leading-none tracking-tight">Everything Everywhere</h1>
          </div>

          <div className="ml-auto flex flex-wrap items-center gap-2">
            {/* search: light up matching events, dim the rest */}
            <div className="flex items-center gap-1.5">
              <div className="relative">
                <svg
                  className="pointer-events-none absolute left-2 top-1/2 -translate-y-1/2 text-slate-500"
                  width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"
                >
                  <circle cx="11" cy="11" r="7" />
                  <path d="m20 20-3.5-3.5" strokeLinecap="round" />
                </svg>
                <input
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Escape") setSearchQuery("");
                  }}
                  placeholder="Search events…"
                  aria-label="Search events"
                  className="w-36 rounded-lg border border-white/10 bg-white/5 py-1.5 pl-7 pr-6 text-xs text-slate-200 outline-none transition placeholder:text-slate-500 focus:w-52 focus:border-sky-400/40"
                />
                {searchQuery && (
                  <button
                    onClick={() => setSearchQuery("")}
                    aria-label="Clear search"
                    className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded-full p-0.5 text-slate-500 hover:text-slate-200"
                  >
                    <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                      <path d="M18 6 6 18M6 6l12 12" strokeLinecap="round" />
                    </svg>
                  </button>
                )}
              </div>
              {searchIds && (
                <>
                  <button
                    onClick={() => setSearchBoth((v) => !v)}
                    title="What the search matches against"
                    className="press rounded-full border border-white/10 bg-white/5 px-2 py-1 text-[10px] font-medium text-slate-400 transition hover:text-slate-200"
                  >
                    {searchBoth ? "name+desc" : "name"}
                  </button>
                  <span
                    title={
                      semanticFresh
                        ? semantic!.ok
                          ? "Matching events (incl. semantic matches)"
                          : "Matching events (lexical search — semantic search is off)"
                        : "Matching events"
                    }
                    className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                      searchIds.size > 0 ? "bg-sky-400/15 text-sky-300" : "bg-white/5 text-slate-500"
                    } ${searchQuery.trim().length >= 3 && !semanticFresh ? "animate-pulse" : ""}`}
                  >
                    {searchIds.size}
                  </span>
                </>
              )}
            </div>

            {/* the three ways to explore, as one segmented control */}
            <div className="flex overflow-hidden rounded-lg border border-white/10">
              <button
                onClick={goTimeline}
                className={`px-3 py-1.5 text-xs font-medium transition ${
                  view === "timeline" ? "bg-white/10 text-white" : "text-slate-400 hover:text-slate-200"
                }`}
              >
                ⏱ Timeline
              </button>
              <button
                onClick={() => setView("map")}
                className={`px-3 py-1.5 text-xs font-medium transition ${
                  view === "map" ? "bg-white/10 text-white" : "text-slate-400 hover:text-slate-200"
                }`}
              >
                🗺 Map
              </button>
              <Link
                href="/stories"
                title="Browse narrative stories"
                className="border-l border-white/10 px-3 py-1.5 text-xs font-medium text-violet-200 transition hover:bg-violet-500/15"
              >
                📖 Stories
              </Link>
              {paperEnabled && (
                <Link
                  href={cursorYear != null ? `/paper/${Math.round(cursorYear)}` : "/paper"}
                  title="Read that morning's World Street Journal"
                  className="border-l border-white/10 px-3 py-1.5 text-xs font-medium text-amber-200 transition hover:bg-amber-500/15"
                >
                  📰 Paper
                </Link>
              )}
            </div>

            {admin ? (
              <button
                onClick={() => {
                  setEditing(null);
                  setShowAdd(true);
                }}
                className="press rounded-lg bg-sky-500 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-sky-400"
              >
                + Add event
              </button>
            ) : (
              <button
                onClick={() => {
                  setEditing(null);
                  setShowAdd(true);
                }}
                title="Propose an event — it goes to the review queue"
                className="press rounded-lg bg-sky-500 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-sky-400"
              >
                💡 Suggest event
              </button>
            )}
          </div>
        </div>

        {/* row 2 — time travel · tools */}
        <div className="flex items-center gap-2 px-4 pb-2">
          <div className="-mx-1 flex min-w-0 flex-1 items-center gap-1 overflow-x-auto px-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {PRESETS.map((p) => (
              <button
                key={p.label}
                onClick={() => applyPreset(p)}
                className={`press shrink-0 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-medium transition ${
                  activePreset === p.label
                    ? "bg-sky-500/20 text-sky-200 ring-1 ring-sky-400/40"
                    : "text-slate-400 hover:bg-white/5 hover:text-slate-200"
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            <button
              onClick={() => setShowConnections((v) => !v)}
              title="Toggle cause-and-effect threads between events"
              className={`press rounded-lg border px-2.5 py-1 text-xs font-medium transition ${
                showConnections
                  ? "border-amber-400/40 bg-amber-500/15 text-amber-200"
                  : "border-white/10 text-slate-400 hover:text-slate-200"
              }`}
            >
              ⤳ Threads
            </button>
            <button
              onClick={copyPermalink}
              title="Copy a link that restores this exact view"
              className="press rounded-lg border border-white/10 px-2.5 py-1 text-xs font-medium text-slate-400 transition hover:text-slate-200"
            >
              🔗 Share
            </button>
            <button
              onClick={() => setShowCsv(true)}
              title={admin ? "Import or export events as CSV" : "Suggest events in bulk via CSV, or export the data"}
              className="press hidden rounded-lg border border-white/10 px-2.5 py-1 text-xs font-medium text-slate-400 transition hover:text-slate-200 sm:block"
            >
              ⇅ CSV
            </button>
            {admin && (
              <>
                <span className="mx-0.5 hidden h-4 w-px bg-white/15 sm:block" />
                <button
                  onClick={() => setShowTrash(true)}
                  title="View deleted events"
                  className="press hidden rounded-lg border border-white/10 px-2.5 py-1 text-xs font-medium text-slate-400 transition hover:text-slate-200 sm:block"
                >
                  🗑 Trash
                </button>
                <Link
                  href="/review"
                  title="Review suggested events"
                  className="rounded-lg border border-emerald-400/30 bg-emerald-500/10 px-2.5 py-1 text-xs font-medium text-emerald-200 transition hover:bg-emerald-500/20"
                >
                  ✓ Review
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* ── Category filter row: one swipeable line on phones, wraps on desktop ── */}
      <div className="relative z-10 flex flex-nowrap items-center gap-1.5 overflow-x-auto border-b border-white/5 bg-slate-950/40 px-4 py-2 backdrop-blur-sm md:flex-wrap md:overflow-visible [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        <button
          onClick={toggleAll}
          className="mr-1 shrink-0 rounded-md px-2 py-1 text-[11px] font-medium text-slate-400 hover:bg-white/5"
        >
          {allOn ? "Hide all" : "Show all"}
        </button>
        {CATEGORIES.map((c) => {
          const on = visibleCategories.has(c.key);
          return (
            <button
              key={c.key}
              onClick={() => toggleCategory(c.key)}
              className={`press flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-[11px] font-medium transition ${
                on ? "text-slate-200" : "text-slate-600"
              }`}
              style={{
                background: on ? c.color + "22" : "transparent",
                boxShadow: on ? `inset 0 0 0 1px ${c.color}55` : "inset 0 0 0 1px rgba(255,255,255,0.06)",
              }}
            >
              <span
                className="h-2 w-2 rounded-full transition"
                style={{ background: on ? c.color : "#475569" }}
              />
              {c.label}
            </button>
          );
        })}
      </div>

      {/* ── Main stage ── */}
      <main className="relative flex flex-1 flex-col overflow-hidden md:flex-row">
        {/* stage: the timeline/map canvas plus its floating overlays */}
        <div className="relative min-h-0 flex-1 overflow-hidden">
        {view === "timeline" ? (
          <Timeline
            events={events}
            connections={connections}
            polities={polities}
            story={activeStory}
            storyStepId={activeStory ? activeStory.eventIds[storyStep] ?? null : null}
            onOpenComposite={zoomToEvent}
            expandedLanes={expandedLanes}
            onToggleLane={(lane) =>
              setExpandedLanes((prev) => {
                const next = new Set(prev);
                if (next.has(lane)) next.delete(lane);
                else next.add(lane);
                return next;
              })
            }
            viewport={viewport}
            onViewportChange={(v) => {
              stopViewportAnim(); // user gesture takes over from any fly-to
              setActivePreset("");
              setViewport(v);
            }}
            visibleCategories={visibleCategories}
            showConnections={showConnections}
            hoveredId={hovered?.ev.id ?? null}
            selectedId={selected?.id ?? null}
            cursorYear={cursorYear}
            range={rangeSel}
            highlightIds={searchGlowIds}
            onHover={(ev, x, y) => setHovered(ev ? { ev, x, y } : null)}
            onSelect={handleSelect}
            onCursorYear={pickMoment}
            onSelectRange={selectRange}
            onZoomRange={zoomToRange}
            reducedMotion={reducedMotion}
          />
        ) : (
          <div className="flex h-full flex-col">
            <div className="relative min-h-0 flex-1">
              <WorldMap
                events={events}
                connections={connections}
                showConnections={showConnections}
                story={activeStory}
                storyStepId={activeStory ? activeStory.eventIds[storyStep] ?? null : null}
                visibleCategories={visibleCategories}
                hoveredId={hovered?.ev.id ?? null}
                selectedId={selected?.id ?? null}
                onHover={(ev, x, y) => setHovered(ev ? { ev, x, y } : null)}
                onSelect={handleSelect}
                timeWindow={mapFocus}
                rangeWindow={mapRange}
                highlightIds={searchGlowIds}
                focusYear={cursorYear}
                focusMoving={focusMoving}
              />
              <button
                onClick={goTimeline}
                className="press absolute left-4 top-4 z-20 rounded-lg border border-white/10 bg-slate-950/70 px-3 py-1.5 text-xs font-medium text-slate-200 backdrop-blur-md transition hover:border-sky-400/40 hover:text-white"
              >
                ← Back to timeline
              </button>
              {/* play: sweep the playhead across the band, animating causal threads */}
              <div className="absolute bottom-3 left-4 z-20 flex items-center gap-2">
                <button
                  onClick={togglePlay}
                  aria-label={playing ? "Pause" : "Play through time"}
                  title={playing ? "Pause" : "Play through time — watch cause & effect unfold"}
                  className={`press flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium backdrop-blur-md transition ${
                    playing
                      ? "border-sky-400/50 bg-sky-500/20 text-sky-100"
                      : "border-white/10 bg-slate-950/70 text-slate-200 hover:border-sky-400/40 hover:text-white"
                  }`}
                >
                  {playing ? "⏸ Pause" : "▶ Play"}
                </button>
                <label className="flex items-center gap-1.5 rounded-lg border border-white/10 bg-slate-950/70 px-2.5 py-1.5 text-xs font-medium text-slate-300 backdrop-blur-md">
                  <span className="text-slate-500" aria-hidden>
                    Speed
                  </span>
                  <input
                    type="range"
                    min={0.25}
                    max={4}
                    step={0.25}
                    value={playSpeed}
                    onChange={(e) => setPlaySpeed(Number(e.target.value))}
                    aria-label="Playback speed"
                    title={`Playback speed: ${playSpeed}×`}
                    className="h-1 w-20 cursor-pointer accent-sky-400"
                  />
                  <span className="w-8 tabular-nums text-sky-300">{playSpeed}×</span>
                </label>
              </div>
              <span className="pointer-events-none absolute bottom-2 left-1/2 z-10 -translate-x-1/2 text-[10px] uppercase tracking-wide text-slate-500">
                Around the world · {formatYear(Math.round(mapFocus.yearLeft))} – {formatYear(Math.round(mapFocus.yearRight))}
              </span>
              {/* prominent playhead year, sitting in the ocean above Antarctica */}
              {focusMoving && cursorYear != null && (
                <span className="pointer-events-none absolute bottom-[13%] left-1/2 z-10 -translate-x-1/2 select-none font-mono text-4xl font-bold tabular-nums text-slate-500/60 md:text-5xl">
                  {formatYear(Math.round(cursorYear))}
                </span>
              )}
            </div>
            <TimeScroller
              events={events}
              viewport={viewport}
              onViewportChange={(v) => {
                stopViewportAnim(); // user gesture takes over from any fly-to
                setActivePreset("");
                setViewport(v);
              }}
              visibleCategories={visibleCategories}
              cursorYear={cursorYear}
              onCursorYear={pickMoment}
              range={rangeSel}
              onScrubbing={handleScrubbing}
            />
          </div>
        )}

        {/* story bar (overlays either view) */}
        {activeStory && (
          <StoryBar
            story={activeStory}
            step={storyStep}
            events={events}
            onStep={goToStoryStep}
            onExit={exitStory}
          />
        )}


        {/* linking-mode banner */}
        {linkingFrom && (
          <div className="pointer-events-auto absolute left-1/2 top-4 z-40 flex -translate-x-1/2 items-center gap-3 rounded-full border border-amber-400/40 bg-amber-500/15 px-4 py-2 text-sm text-amber-100 shadow-xl backdrop-blur">
            <span>
              Linking from <b>{linkingFrom.title}</b> — now click the event it led to.
            </span>
            <button
              onClick={() => setLinkingFrom(null)}
              className="rounded-full bg-white/10 px-2 py-0.5 text-xs hover:bg-white/20"
            >
              Cancel
            </button>
          </div>
        )}

        {/* hover tooltip */}
        {hovered && (
          <div
            className="pointer-events-none fixed z-40 max-w-[240px] -translate-x-1/2 -translate-y-full rounded-lg border border-white/10 bg-slate-900/95 px-2.5 py-1.5 text-xs shadow-xl"
            style={{ left: hovered.x, top: hovered.y - 12 }}
          >
            <div className="font-semibold text-slate-100">{hovered.ev.title}</div>
            <div className="font-mono text-[11px] text-sky-300">
              {formatYear(hovered.ev.yearStart)}
            </div>
          </div>
        )}

        {/* empty-slice hint / reopen */}
        {cursorYear != null && !showSlice && (
          <button
            onClick={() => setShowSlice(true)}
            className="absolute bottom-4 left-4 z-20 rounded-full border border-white/10 bg-slate-950/80 px-3 py-1.5 text-xs text-slate-300 backdrop-blur hover:bg-white/10"
          >
            Show what happened near {formatYear(cursorYear)}
          </button>
        )}
        </div>

        {/* right sidebar: a fixed column on md+, a peek↔expand bottom sheet on phones.
            Content: selected event → detail; else an active story → story panel;
            else the year-slice */}
        {(selected || activeStory || ((cursorYear != null || rangeSel) && showSlice)) && (
          <div
            className={`flex w-full shrink-0 flex-col bg-slate-950/95 md:static md:z-auto md:h-auto md:w-[336px] md:rounded-none md:bg-transparent md:shadow-none ${
              sheetOpen
                ? "fixed inset-x-0 bottom-0 top-[12vh] z-40 rounded-t-2xl shadow-2xl shadow-black/60"
                : "h-11"
            }`}
          >
            {/* peek / grab bar — phones only */}
            <button
              onClick={() => setSheetOpen((v) => !v)}
              aria-label={sheetOpen ? "Collapse panel" : "Expand panel"}
              className="flex h-11 shrink-0 items-center justify-between gap-3 rounded-t-2xl border-t border-white/10 bg-slate-950/95 px-4 md:hidden"
            >
              <span className="flex min-w-0 items-center gap-2.5">
                <span className="h-1 w-8 shrink-0 rounded-full bg-white/25" />
                <span className="truncate text-xs font-medium text-slate-300">
                  {selected
                    ? selected.title
                    : activeStory
                      ? activeStory.title
                      : rangeSel
                        ? `${formatYear(rangeSel.y0)} – ${formatYear(rangeSel.y1)}`
                        : cursorYear != null
                          ? `Around the world · ${formatYear(cursorYear)}`
                          : "Details"}
                </span>
              </span>
              <span className="shrink-0 text-xs text-slate-400">{sheetOpen ? "▾" : "▴"}</span>
            </button>
            <div className={`min-h-0 flex-1 ${sheetOpen ? "" : "hidden"} md:block`}>
            {selected ? (
              <DetailPanel
                event={selected}
                events={events}
                readOnly={!admin}
                connections={connections}
                polities={polities}
                stories={storiesForEvent(selected.id)}
                onActivateStory={(id) => {
                  const s = stories.find((x) => x.id === id);
                  if (s) activateStory(s);
                }}
                onZoom={zoomToEvent}
                backLabel={
                  activeStory
                    ? `Story · ${activeStory.title}`
                    : cursorYear != null
                      ? `Around the world · ${formatYear(cursorYear)}`
                      : "Around the world"
                }
                onBack={() => {
                  setSelected(null);
                  if (!activeStory) setShowSlice(true);
                }}
                onClose={() => {
                  setSelected(null);
                  setShowSlice(false);
                }}
                onLocate={locateOnMap}
                onJump={handleSelect}
                onStartLink={(e) => {
                  setLinkingFrom(e);
                  setSelected(null);
                }}
                onEdit={(e) => {
                  setEditing(e);
                  setShowAdd(true);
                }}
                onDelete={deleteEvent}
                onDeleteConnection={deleteConnection}
                onEnrich={enrichEvent}
              />
            ) : activeStory ? (
              <StoryPanel
                story={activeStory}
                events={events}
                step={storyStep}
                onSelect={(e, i) => goToStoryStep(i)}
                onClose={exitStory}
              />
            ) : (
              <YearSlice
                events={events}
                year={cursorYear ?? PRESENT_YEAR}
                range={rangeSel}
                visibleCategories={visibleCategories}
                onSelect={handleSelect}
                onClose={() => {
                  setShowSlice(false);
                  setRangeSel(null);
                }}
                onClearRange={() => setRangeSel(null)}
                onZoomRange={zoomToRange}
                showPaper={paperEnabled}
              />
            )}
            </div>
          </div>
        )}
      </main>

      {/* ── Footer hint ── */}
      <footer className="relative z-10 hidden items-center justify-between md:flex border-t border-white/10 bg-slate-950/60 px-4 py-1.5 text-[11px] text-slate-500 backdrop-blur-md">
        <span className="hidden sm:inline">
          Drag to select a time range · Shift-drag or scroll to pan/zoom · Click an event to trace its threads
        </span>
        <span className="font-mono">
          Center: {formatYear(centerYear)} · {events.length} events
        </span>
      </footer>

      {(showAdd || editing) && (
        <AddEventModal
          key={editing?.id ?? "new"}
          editEvent={editing}
          suggest={!admin}
          onSuggested={() => {
            setShowAdd(false);
            showToast({ message: "Thanks! Your suggestion is waiting for review." });
          }}
          defaultYear={cursorYear}
          polities={polities}
          events={events}
          onClose={() => {
            setShowAdd(false);
            setEditing(null);
          }}
          onSaved={onSaved}
        />
      )}

      {pendingLink && (
        <ConnectModal
          from={pendingLink.from}
          to={pendingLink.to}
          onClose={() => setPendingLink(null)}
          onCreated={onConnectionCreated}
        />
      )}

      {showTrash && (
        <TrashDrawer onClose={() => setShowTrash(false)} onRestored={restoreFromTrash} />
      )}

      {showCsv && (
        <CsvModal
          events={events}
          connections={connections}
          suggest={!admin}
          onClose={() => setShowCsv(false)}
          onImported={onImported}
          onImportedConnections={onImportedConnections}
          onSuggested={(n) => {
            setShowCsv(false);
            showToast({
              message: `Thanks! ${n} suggestion${n === 1 ? "" : "s"} submitted for review.`,
            });
          }}
        />
      )}

      <Toast toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
}
