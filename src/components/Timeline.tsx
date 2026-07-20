"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import {
  yearToT,
  tToYear,
  generateTicks,
  formatYear,
  ERAS,
  MIN_T,
  MAX_T,
  PRESENT_YEAR,
} from "@/lib/timescale";
import {
  CATEGORY_MAP,
  CONNECTION_KIND_MAP,
  type HistoryEvent,
  type Connection,
  type Polity,
  type LaneKey,
  type Story,
} from "@/lib/taxonomy";
import { buildRows, buildRowIndex, rowKeyForEventIndexed, type Row } from "@/lib/laneLayout";
import { computeLod, declutter } from "@/lib/eventLod";

export interface Viewport {
  t0: number;
  t1: number;
}

interface Props {
  events: HistoryEvent[];
  connections: Connection[];
  polities: Polity[];
  story: Story | null;
  storyStepId: number | null;
  onOpenComposite: (e: HistoryEvent) => void;
  expandedLanes: Set<LaneKey>;
  onToggleLane: (lane: LaneKey) => void;
  viewport: Viewport;
  onViewportChange: (v: Viewport) => void;
  visibleCategories: Set<string>;
  showConnections: boolean;
  hoveredId: number | null;
  selectedId: number | null;
  cursorYear: number | null;
  /** currently-selected time range (drawn as a band), or null. */
  range?: { y0: number; y1: number } | null;
  /** search results: matching ids stay lit, everything else dims (null = no search). */
  highlightIds?: Set<number> | null;
  onHover: (e: HistoryEvent | null, x: number, y: number) => void;
  onSelect: (e: HistoryEvent) => void;
  onCursorYear: (year: number) => void;
  /** called when a plain drag sweeps out a time range. */
  onSelectRange: (yearA: number, yearB: number) => void;
  /** fly the viewport to the selected range (the floating ⤢ pill). */
  onZoomRange?: () => void;
  reducedMotion: boolean;
}

interface Placed {
  ev: HistoryEvent;
  x: number;
  xEnd: number; // for range events
  y: number;
  r: number;
  showLabel: boolean;
  alpha: number; // level-of-detail opacity
  open: number; // composite openness (0 = closed dot, 1 = full band); 0 for leaves
  childCount: number; // >0 → composite
}

const HEADER_H = 26; // era band strip
const AXIS_H = 40;
const LABEL_BAND_H = 12; // vertical granularity of label collision bands
const LANE_LABEL_W = 132;
const NARROW_GUTTER = 64; // slimmer lane column on phones
const MIN_WINDOW = 1e-4; // smallest allowed (t1-t0)
const ZOOM_SENSITIVITY = 0.003; // wheel/pinch → zoom factor exponent (higher = faster)

// Short lane names for the narrow gutter
const SHORT_LANE_LABEL: Record<string, string> = {
  "Earth & Life": "Earth",
  "West Asia": "W Asia",
  "South Asia": "S Asia",
  "East Asia": "E Asia",
  "SE Asia & Oceania": "SE Asia",
};

/** SSR-safe media query subscription. */
function useMedia(query: string): boolean {
  return useSyncExternalStore(
    (onChange) => {
      const mq = window.matchMedia(query);
      mq.addEventListener("change", onChange);
      return () => mq.removeEventListener("change", onChange);
    },
    () => window.matchMedia(query).matches,
    () => false,
  );
}

export default function Timeline({
  events,
  connections,
  polities,
  story,
  storyStepId,
  onOpenComposite,
  expandedLanes,
  onToggleLane,
  viewport,
  onViewportChange,
  visibleCategories,
  showConnections,
  hoveredId,
  selectedId,
  cursorYear,
  range,
  highlightIds,
  onHover,
  onSelect,
  onCursorYear,
  onSelectRange,
  onZoomRange,
  reducedMotion,
}: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const sizeRef = useRef({ w: 0, h: 0 });
  const placedRef = useRef<Placed[]>([]);
  const arcsRef = useRef<
    { id: number; ax: number; ay: number; cpx: number; cpy: number; bx: number; by: number }[]
  >([]);
  const hoveredArcRef = useRef<number | null>(null);
  const badgesRef = useRef<{ ev: HistoryEvent; x: number; y: number; r: number }[]>([]);
  const rowLayoutRef = useRef<{ row: Row; yTop: number; yBottom: number }[]>([]);
  const vpRef = useRef(viewport);
  // keep the ref in sync for rAF/pointer readers (before the draw effect below)
  useEffect(() => {
    vpRef.current = viewport;
  }, [viewport]);

  // Mutable interaction state kept out of React to avoid re-renders per frame.
  const drag = useRef<{ active: boolean; lastX: number; lastT: number; moved: boolean }>(
    { active: false, lastX: 0, lastT: 0, moved: false },
  );
  const velRef = useRef(0); // t-units per ms
  const rafRef = useRef<number | null>(null); // pending draw frame
  const momentumRef = useRef<number | null>(null); // inertia loop frame (kept separate!)
  const mouseRef = useRef<{ x: number; y: number } | null>(null);
  // plain drag sweeps out a time range (x0→x1); Shift+drag pans instead.
  // On touch, drag PANS by default — the "▭ Select" chip arms a one-shot brush.
  const brush = useRef({ active: false, x0: 0, x1: 0, moved: false });
  // a tap in the lane-label gutter toggles polity expansion — tracked separately
  // from panning so a slightly-wobbly finger still counts as a tap, not a drag.
  const gutterTap = useRef({ active: false, x: 0, y: 0, moved: false });
  const [selectArmed, setSelectArmed] = useState(false);
  // multi-touch tracking for pinch-to-zoom
  const touches = useRef(new Map<number, { x: number; y: number }>());
  const pinch = useRef<{ dist: number } | null>(null);

  // layout + input adaptations
  const isNarrow = useMedia("(max-width: 767px)");
  const isCoarse = useMedia("(pointer: coarse)");
  const LANE_GUTTER = isNarrow ? NARROW_GUTTER : LANE_LABEL_W;
  const gutterRef = useRef(LANE_LABEL_W); // read by stable callbacks (plotW)
  const requestDrawRef = useRef<(() => void) | null>(null);
  useEffect(() => {
    gutterRef.current = LANE_GUTTER;
    requestDrawRef.current?.();
  }, [LANE_GUTTER]);

  // ---- coordinate helpers (read only refs → stable identities) ----
  const plotW = useCallback(() => Math.max(1, sizeRef.current.w - gutterRef.current), []);
  const tToX = useCallback(
    (t: number) => {
      const { t0, t1 } = vpRef.current;
      return LANE_GUTTER + ((t - t0) / (t1 - t0)) * plotW();
    },
    [plotW, LANE_GUTTER],
  );
  const xToT = useCallback(
    (x: number) => {
      const { t0, t1 } = vpRef.current;
      return t0 + ((x - LANE_GUTTER) / plotW()) * (t1 - t0);
    },
    [plotW, LANE_GUTTER],
  );

  const clampViewport = (t0: number, t1: number): Viewport => {
    let w = t1 - t0;
    if (w < MIN_WINDOW) w = MIN_WINDOW;
    if (w > MAX_T - MIN_T) w = MAX_T - MIN_T;
    if (t0 < MIN_T) {
      t0 = MIN_T;
      t1 = t0 + w;
    }
    if (t1 > MAX_T) {
      t1 = MAX_T;
      t0 = t1 - w;
    }
    if (t0 < MIN_T) t0 = MIN_T;
    return { t0, t1 };
  };

  // ---- draw ----
  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const { w, h } = sizeRef.current;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);

    const laneAreaTop = HEADER_H;
    const laneAreaH = h - HEADER_H - AXIS_H;
    const { t0, t1 } = vpRef.current;
    const yearLeft = tToYear(t0);
    const yearRight = tToYear(t1);

    // dynamic rows: continents, plus polity sub-rows for any expanded lanes
    const rows = buildRows(expandedLanes, polities, events, yearLeft, yearRight);
    const rowH = laneAreaH / Math.max(rows.length, 1);
    const rowTopY = (i: number) => laneAreaTop + i * rowH;
    const rowIndexByKey = new Map(rows.map((r, i) => [r.key, i]));
    rowLayoutRef.current = rows.map((r, i) => ({
      row: r,
      yTop: rowTopY(i),
      yBottom: rowTopY(i) + rowH,
    }));

    // era bands (full height, faint) + strip labels
    for (const era of ERAS) {
      const xa = tToX(yearToT(era.start));
      const xb = tToX(yearToT(era.end));
      const x0 = Math.max(LANE_GUTTER, Math.min(xa, xb));
      const x1 = Math.min(w, Math.max(xa, xb));
      if (x1 <= LANE_GUTTER || x0 >= w) continue;
      ctx.fillStyle = era.tint;
      ctx.fillRect(x0, laneAreaTop, x1 - x0, laneAreaH);
      if (x1 - x0 > 46) {
        ctx.fillStyle = "rgba(226,232,240,0.55)";
        ctx.font = "600 11px ui-sans-serif, system-ui, sans-serif";
        ctx.textAlign = "left";
        ctx.textBaseline = "middle";
        ctx.fillText(era.label, x0 + 6, HEADER_H / 2, x1 - x0 - 10);
      }
    }

    // row separators, zebra, and polity lifespan bars
    for (let i = 0; i < rows.length; i++) {
      const top = rowTopY(i);
      const r = rows[i];
      if (r.kind === "continent" && r.expanded) {
        // faint header tint for an expanded continent
        ctx.fillStyle = "rgba(56,189,248,0.05)";
        ctx.fillRect(LANE_GUTTER, top, w - LANE_GUTTER, rowH);
      } else if (i % 2 === 1) {
        ctx.fillStyle = "rgba(255,255,255,0.015)";
        ctx.fillRect(LANE_GUTTER, top, w - LANE_GUTTER, rowH);
      }
      if (r.kind === "polity") {
        // lifespan bar: starts at start_year, ends where the polity ends
        const bx0 = tToX(yearToT(r.polity.startYear));
        const bx1 = tToX(yearToT(r.polity.endYear ?? PRESENT_YEAR));
        const x0 = Math.max(LANE_GUTTER, Math.min(bx0, bx1));
        const x1 = Math.min(w, Math.max(bx0, bx1));
        if (x1 > LANE_GUTTER && x0 < w) {
          ctx.fillStyle = "rgba(148,163,184,0.14)";
          ctx.fillRect(x0, top + rowH * 0.28, x1 - x0, rowH * 0.44);
          // end caps to make start/finish legible
          ctx.strokeStyle = "rgba(148,163,184,0.4)";
          ctx.lineWidth = 1.5;
          if (bx0 >= LANE_GUTTER && bx0 <= w) {
            ctx.beginPath();
            ctx.moveTo(bx0, top + rowH * 0.24);
            ctx.lineTo(bx0, top + rowH * 0.76);
            ctx.stroke();
          }
          if (r.polity.endYear != null && bx1 >= LANE_GUTTER && bx1 <= w) {
            ctx.beginPath();
            ctx.moveTo(bx1, top + rowH * 0.24);
            ctx.lineTo(bx1, top + rowH * 0.76);
            ctx.stroke();
          }
        }
      }
      ctx.strokeStyle = "rgba(148,163,184,0.10)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(LANE_GUTTER, top + 0.5);
      ctx.lineTo(w, top + 0.5);
      ctx.stroke();
    }

    // axis ticks (vertical guide lines) with collision-avoided labels
    const ticks = generateTicks(yearLeft, yearRight, isNarrow ? 5 : 9);
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    ctx.font = "500 11px ui-sans-serif, system-ui, sans-serif";
    let lastLabelRight = -Infinity;
    for (const tk of ticks) {
      const x = tToX(tk.t);
      if (x < LANE_GUTTER - 1 || x > w) continue;
      ctx.strokeStyle = tk.major ? "rgba(148,163,184,0.16)" : "rgba(148,163,184,0.07)";
      ctx.beginPath();
      ctx.moveTo(x, laneAreaTop);
      ctx.lineTo(x, laneAreaTop + laneAreaH);
      ctx.stroke();
      if (tk.major) {
        const tw = ctx.measureText(tk.label).width;
        if (x - tw / 2 > lastLabelRight + 8) {
          ctx.fillStyle = "rgba(203,213,225,0.75)";
          ctx.fillText(tk.label, x, laneAreaTop + laneAreaH + 8);
          lastLabelRight = x + tw / 2;
        }
      }
    }

    // ---- level-of-detail: which events show, and how open composites are ----
    const eventPx = (e: HistoryEvent) => {
      const a = tToX(yearToT(e.yearStart));
      const b = e.yearEnd != null ? tToX(yearToT(e.yearEnd)) : a;
      return Math.abs(b - a);
    };
    // NB: hoveredId is deliberately NOT here — hover is pure presentation (drawn
    // brighter/bigger at draw time). Including it would let a hovered dot claim
    // declutter space and re-pack its row, making the dot jump on hover.
    const forceVisible = new Set<number>();
    if (selectedId != null) forceVisible.add(selectedId);
    if (story) for (const id of story.eventIds) forceVisible.add(id);
    if (highlightIds) for (const id of highlightIds) forceVisible.add(id); // search hits surface at any zoom
    // zoom = how many times narrower the view is than the full deep-time span
    // (1 = fully zoomed out); drives the generality tiers in computeLod.
    const zoom = MAX_T / Math.max(t1 - t0, 1e-6);
    const lod = computeLod({ events, pxSpan: eventPx, zoom, forceVisible });

    // ---- layout events into the row each belongs to ----
    const rowIndex = buildRowIndex(rows);
    const byRow = new Map<string, HistoryEvent[]>();
    for (const e of events) {
      if (!visibleCategories.has(e.category)) continue;
      if (!lod.alpha.has(e.id)) continue; // hidden by LOD (closed composite's child)
      const key = rowKeyForEventIndexed(e, rowIndex);
      if (key == null) continue;
      const arr = byRow.get(key);
      if (arr) arr.push(e);
      else byRow.set(key, [e]);
    }

    const placed: Placed[] = [];
    const subGap = 13;
    for (const [key, rowEvents] of byRow) {
      const i = rowIndexByKey.get(key);
      if (i == null) continue;
      const top = rowTopY(i);
      const isContinent = rows[i].kind === "continent";
      const topPad = isContinent ? Math.min(18, rowH * 0.32) : Math.min(10, rowH * 0.28);
      const maxSub = Math.max(1, Math.floor((rowH - topPad) / subGap));
      const rowEnds: number[] = [];
      const laid = rowEvents
        .map((e) => {
          const x = tToX(yearToT(e.yearStart));
          const xEnd = e.yearEnd != null ? tToX(yearToT(e.yearEnd)) : x;
          return { e, x, xEnd };
        })
        .filter((o) => o.xEnd >= LANE_GUTTER - 200 && o.x <= w + 200)
        .sort((a, b) => a.x - b.x || b.e.importance - a.e.importance);

      // density LOD: events compete for space in the row; the crowded-out fade away
      const density = declutter(
        laid.map((o) => ({
          id: o.e.id,
          x: o.x,
          // composites are the "general" markers — give them the edge over peers
          importance: o.e.importance + ((lod.childCount.get(o.e.id) ?? 0) > 0 ? 0.5 : 0),
          force: forceVisible.has(o.e.id),
        })),
      );

      for (const o of laid) {
        const dAlpha = density.get(o.e.id) ?? 1;
        if (dAlpha < 0.04 && !forceVisible.has(o.e.id)) continue; // crowded out entirely
        const labelW = o.e.importance >= 4 ? 120 : 0;
        const need = Math.max(o.xEnd, o.x + 8) + labelW + 8;
        let sub = -1;
        for (let s = 0; s < maxSub; s++) {
          if ((rowEnds[s] ?? -Infinity) <= o.x - 6) {
            sub = s;
            break;
          }
        }
        if (sub === -1) sub = rowEnds.length % maxSub;
        rowEnds[sub] = need;
        const y = top + topPad + sub * subGap + 3;
        const rad = 3 + Math.min(o.e.importance, 5) * 0.65;
        placed.push({
          ev: o.e,
          x: o.x,
          xEnd: o.xEnd,
          y,
          r: rad,
          showLabel: o.e.importance >= 4 || (highlightIds?.has(o.e.id) ?? false),
          alpha: (lod.alpha.get(o.e.id) ?? 1) * dAlpha,
          open: lod.open.get(o.e.id) ?? 0,
          childCount: lod.childCount.get(o.e.id) ?? 0,
        });
      }
    }
    placedRef.current = placed;

    // ---- composite bands: an opening parent morphs into a labeled span ----
    for (const p of placed) {
      if (p.childCount === 0 || p.open <= 0.02) continue;
      const cat = CATEGORY_MAP[p.ev.category];
      const color = cat?.color ?? "#94a3b8";
      const x0 = Math.max(p.x, LANE_GUTTER);
      const x1 = Math.min(p.xEnd, w);
      if (x1 <= x0) continue;
      const bandH = 9;
      const by = p.y - bandH / 2;
      ctx.globalAlpha = 0.14 + p.open * 0.16;
      ctx.fillStyle = color;
      ctx.fillRect(x0, by, x1 - x0, bandH);
      ctx.globalAlpha = 0.3 + p.open * 0.3;
      ctx.strokeStyle = color;
      ctx.lineWidth = 1;
      ctx.strokeRect(x0 + 0.5, by + 0.5, x1 - x0 - 1, bandH - 1);
      ctx.globalAlpha = 1;
      if (p.open > 0.55 && x1 - x0 > 40) {
        ctx.fillStyle = color;
        ctx.font = "600 10px ui-sans-serif, system-ui, sans-serif";
        ctx.textAlign = "left";
        ctx.textBaseline = "bottom";
        ctx.fillText(p.ev.title.toUpperCase(), x0 + 3, by - 2, x1 - x0 - 6);
      }
    }

    // ---- connection arcs ----
    const placedById = new Map<number, Placed>();
    for (const p of placed) placedById.set(p.ev.id, p);
    const activeId = hoveredId ?? selectedId;

    const drawArc = (
      a: Placed,
      b: Placed,
      color: string,
      alpha: number,
      lineWidth: number,
      arrow: boolean,
      label?: string,
    ) => {
      const ax = a.x;
      const ay = a.y;
      const bx = b.x;
      const by = b.y;
      const bow = Math.min(Math.max(Math.abs(bx - ax) * 0.16, 16), 110);
      const cpx = (ax + bx) / 2;
      const cpy = Math.min(ay, by) - bow;
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = color;
      ctx.lineWidth = lineWidth;
      ctx.beginPath();
      ctx.moveTo(ax, ay);
      ctx.quadraticCurveTo(cpx, cpy, bx, by);
      ctx.stroke();

      if (arrow) {
        // tangent near the target: derivative of quadratic at t≈0.86
        const t = 0.86;
        const dx = 2 * (1 - t) * (cpx - ax) + 2 * t * (bx - cpx);
        const dy = 2 * (1 - t) * (cpy - ay) + 2 * t * (by - cpy);
        const ang = Math.atan2(dy, dx);
        const px = (1 - t) * (1 - t) * ax + 2 * (1 - t) * t * cpx + t * t * bx;
        const py = (1 - t) * (1 - t) * ay + 2 * (1 - t) * t * cpy + t * t * by;
        const ah = 7;
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.moveTo(px + Math.cos(ang) * ah, py + Math.sin(ang) * ah);
        ctx.lineTo(px + Math.cos(ang + 2.5) * ah, py + Math.sin(ang + 2.5) * ah);
        ctx.lineTo(px + Math.cos(ang - 2.5) * ah, py + Math.sin(ang - 2.5) * ah);
        ctx.closePath();
        ctx.fill();
      }

      if (label) {
        ctx.globalAlpha = 1;
        ctx.font = "500 10px ui-sans-serif, system-ui, sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "bottom";
        const tw = ctx.measureText(label).width;
        const lx = cpx;
        const ly = cpy + 4;
        ctx.fillStyle = "rgba(10,14,25,0.85)";
        ctx.fillRect(lx - tw / 2 - 5, ly - 14, tw + 10, 15);
        ctx.fillStyle = color;
        ctx.fillText(label, lx, ly);
      }
      ctx.globalAlpha = 1;
    };

    // faint base web (skip the active event's links — those draw bright, on top)
    if (showConnections) {
      ctx.lineCap = "round";
      for (const c of connections) {
        const a = placedById.get(c.fromId);
        const b = placedById.get(c.toId);
        if (!a || !b) continue;
        if (activeId != null && (c.fromId === activeId || c.toId === activeId)) continue;
        const dim = activeId != null ? 0.05 : 0.13;
        drawArc(a, b, CONNECTION_KIND_MAP[c.kind]?.color ?? "#94a3b8", dim, 1, false);
      }
    }

    // selected-range band — live while dragging, else the committed range (under dots)
    let bandX0: number | null = null;
    let bandX1: number | null = null;
    if (brush.current.active) {
      bandX0 = Math.min(brush.current.x0, brush.current.x1);
      bandX1 = Math.max(brush.current.x0, brush.current.x1);
    } else if (range) {
      bandX0 = tToX(yearToT(range.y0));
      bandX1 = tToX(yearToT(range.y1));
    }
    if (bandX0 != null && bandX1 != null && bandX1 >= bandX0) {
      const bx0 = Math.max(LANE_GUTTER, bandX0);
      const bx1 = Math.min(w, bandX1);
      if (bx1 > LANE_GUTTER && bx0 < w) {
        ctx.fillStyle = "rgba(56,189,248,0.10)";
        ctx.fillRect(bx0, laneAreaTop, bx1 - bx0, laneAreaH);
        ctx.strokeStyle = "rgba(56,189,248,0.6)";
        ctx.lineWidth = 1.5;
        for (const ex of [bandX0, bandX1]) {
          if (ex >= LANE_GUTTER && ex <= w) {
            ctx.beginPath();
            ctx.moveTo(ex, laneAreaTop);
            ctx.lineTo(ex, laneAreaTop + laneAreaH);
            ctx.stroke();
          }
        }
      }
    }

    // cursor-year line (hidden while a range band is showing)
    if (cursorYear != null && bandX0 == null) {
      const cx = tToX(yearToT(cursorYear));
      if (cx >= LANE_GUTTER && cx <= w) {
        ctx.strokeStyle = "rgba(56,189,248,0.75)";
        ctx.lineWidth = 1.5;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.moveTo(cx, laneAreaTop);
        ctx.lineTo(cx, laneAreaTop + laneAreaH);
        ctx.stroke();
        ctx.setLineDash([]);
      }
    }

    // story path: a line threading the story's events in order (drawn under dots)
    const storyIds = story ? new Set(story.eventIds) : null;
    if (story) {
      const pts = story.eventIds
        .map((id) => placedById.get(id))
        .filter((p): p is Placed => !!p);
      if (pts.length >= 2) {
        ctx.strokeStyle = story.color;
        ctx.globalAlpha = 0.85;
        ctx.lineWidth = 2.5;
        ctx.lineJoin = "round";
        ctx.lineCap = "round";
        ctx.beginPath();
        pts.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
        ctx.stroke();
        ctx.globalAlpha = 1;
      }
    }

    // draw events (sorted by importance so labels for major events win space)
    const labelRows = new Map<number, [number, number][]>(); // y-band -> occupied [x0,x1] spans
    const badges: { ev: HistoryEvent; x: number; y: number; r: number }[] = [];
    const drawOrder = [...placed].sort((a, b) => b.ev.importance - a.ev.importance);
    for (const p of drawOrder) {
      const cat = CATEGORY_MAP[p.ev.category];
      const color = cat?.color ?? "#94a3b8";
      const isHover = p.ev.id === hoveredId;
      const isSel = p.ev.id === selectedId;
      const inStory = !storyIds || storyIds.has(p.ev.id);
      const isStep = storyStepId != null && p.ev.id === storyStepId;
      // dim what a story excludes, and (independently) what a search misses
      const inSearch = !highlightIds || highlightIds.has(p.ev.id);
      const storyDim = (inStory ? 1 : 0.18) * (inSearch ? 1 : 0.14);
      // a composite's dot fades out as it morphs into its band
      const compFade = p.childCount > 0 ? 1 - p.open : 1;
      ctx.globalAlpha = p.alpha * storyDim * compFade;

      // ⊕count badge for a (mostly) closed composite; records a click target
      if (p.childCount > 0 && p.open < 0.6) {
        const bAlpha = p.alpha * storyDim * (1 - p.open / 0.6);
        const bx = Math.max(p.x, p.xEnd) + p.r + 8;
        const label = `⊕${p.childCount}`;
        ctx.globalAlpha = bAlpha;
        ctx.font = "600 9px ui-sans-serif, system-ui, sans-serif";
        const bw = ctx.measureText(label).width + 8;
        ctx.fillStyle = "rgba(15,23,42,0.9)";
        ctx.beginPath();
        ctx.roundRect?.(bx - bw / 2, p.y - 7, bw, 14, 7);
        ctx.fill();
        ctx.strokeStyle = color + "aa";
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.fillStyle = color;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(label, bx, p.y);
        ctx.globalAlpha = p.alpha * storyDim * compFade;
        badges.push({ ev: p.ev, x: bx, y: p.y, r: Math.max(bw / 2, 9) });
      }

      // story step gets a ring in the story colour
      if (isStep && story) {
        ctx.strokeStyle = story.color;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r + 5, 0, Math.PI * 2);
        ctx.stroke();
      }

      // range bar
      if (p.xEnd - p.x > 2) {
        ctx.strokeStyle = color + "88";
        ctx.lineWidth = isHover || isSel ? 4 : 2.5;
        ctx.beginPath();
        ctx.moveTo(Math.max(p.x, LANE_GUTTER), p.y);
        ctx.lineTo(Math.min(p.xEnd, sizeRef.current.w), p.y);
        ctx.stroke();
      }

      // dot with glow for emphasis (hover/selection, or a search hit)
      const isHit = highlightIds != null && highlightIds.has(p.ev.id);
      if (isHover || isSel || isHit) {
        ctx.shadowColor = color;
        ctx.shadowBlur = isHover || isSel ? 12 : 8;
      }
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, isHover || isSel ? p.r + 1.5 : p.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
      if (isSel) {
        ctx.strokeStyle = "#e2e8f0";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r + 3.5, 0, Math.PI * 2);
        ctx.stroke();
      }

      // label — banded collision avoidance so dense areas stay legible. Bands
      // also check their NEIGHBOURS: sub-rows sit ~13px apart with an 11px font,
      // so text on adjacent sub-rows genuinely overlaps on screen. Faded events
      // keep a dimmed label wherever there's room (they draw at the dot's alpha);
      // only near-invisible ones stay text-free.
      const wantsLabel = p.showLabel || isHover || isSel;
      const labelForced = isHover || isSel;
      if (wantsLabel && (labelForced || p.alpha >= 0.3) && p.x < sizeRef.current.w - 24) {
        ctx.font = `${labelForced ? "600" : "500"} 11px ui-sans-serif, system-ui, sans-serif`;
        const lx = Math.max(p.x, p.xEnd) + 7;
        const tw = Math.min(ctx.measureText(p.ev.title).width, 150);
        const x0 = p.x - 4; // include the dot
        const x1 = lx + tw + 6;
        const band = Math.round(p.y / LABEL_BAND_H);
        const collides = [band - 1, band, band + 1].some((bd) =>
          (labelRows.get(bd) ?? []).some(([a, b]) => x0 < b && x1 > a),
        );
        if (labelForced || !collides) {
          ctx.fillStyle = labelForced ? "#f1f5f9" : "rgba(226,232,240,0.82)";
          ctx.textAlign = "left";
          ctx.textBaseline = "middle";
          ctx.fillText(p.ev.title, lx, p.y, 150);
          const spans = labelRows.get(band) ?? [];
          spans.push([x0, x1]);
          labelRows.set(band, spans);
        }
      }
      ctx.globalAlpha = 1;
    }
    badgesRef.current = badges;

    // ── region ribbon: an active multi-region event lights up the lanes it touched ──
    let ribbon: Placed | undefined;
    for (const id of [selectedId, hoveredId]) {
      if (id == null) continue;
      const p = placedById.get(id);
      if (p && p.ev.regions.length > 0) {
        ribbon = p;
        break;
      }
    }
    if (ribbon) {
      const color = CATEGORY_MAP[ribbon.ev.category]?.color ?? "#94a3b8";
      const rx0 = Math.max(ribbon.x, LANE_GUTTER);
      const rx1 = Math.min(Math.max(ribbon.xEnd, ribbon.x + 6), w);
      if (rx1 > LANE_GUTTER && ribbon.x <= w) {
        const ys: number[] = [ribbon.y];
        for (const laneKey of ribbon.ev.regions) {
          const idx = rowIndexByKey.get(`lane:${laneKey}`);
          if (idx == null) continue; // lane hidden at this zoom / not present
          const y = rowTopY(idx) + rowH / 2;
          ys.push(y);
          // translucent bar across the event's span in each touched lane
          ctx.globalAlpha = 0.26;
          ctx.fillStyle = color;
          ctx.fillRect(rx0, y - 3, rx1 - rx0, 6);
          ctx.globalAlpha = 1;
          // node where the ribbon crosses the lane — big, with a dark rim + glow
          ctx.shadowColor = color;
          ctx.shadowBlur = 8;
          ctx.fillStyle = color;
          ctx.beginPath();
          ctx.arc(rx0, y, 5.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.shadowBlur = 0;
          ctx.strokeStyle = "rgba(9,12,22,0.85)";
          ctx.lineWidth = 1.5;
          ctx.stroke();
        }
        // dashed vertical connector joining every touched lane
        if (ys.length > 1) {
          ctx.strokeStyle = color + "aa";
          ctx.lineWidth = 2;
          ctx.setLineDash([3, 3]);
          ctx.beginPath();
          ctx.moveTo(rx0, Math.min(...ys));
          ctx.lineTo(rx0, Math.max(...ys));
          ctx.stroke();
          ctx.setLineDash([]);
        }
      }
    }

    // highlighted arcs for the active event (drawn on top of dots).
    // Labels appear only for the arc under the cursor, to avoid pile-ups.
    const arcs: typeof arcsRef.current = [];
    if (showConnections && activeId != null) {
      ctx.lineCap = "round";
      for (const c of connections) {
        if (c.fromId !== activeId && c.toId !== activeId) continue;
        const a = placedById.get(c.fromId);
        const b = placedById.get(c.toId);
        if (!a || !b) continue;
        const bow = Math.min(Math.max(Math.abs(b.x - a.x) * 0.16, 16), 110);
        arcs.push({
          id: c.id,
          ax: a.x,
          ay: a.y,
          cpx: (a.x + b.x) / 2,
          cpy: Math.min(a.y, b.y) - bow,
          bx: b.x,
          by: b.y,
        });
        const isArcHover = c.id === hoveredArcRef.current;
        drawArc(
          a,
          b,
          CONNECTION_KIND_MAP[c.kind]?.color ?? "#94a3b8",
          isArcHover ? 1 : 0.85,
          isArcHover ? 3 : 2,
          true,
          isArcHover ? c.label || CONNECTION_KIND_MAP[c.kind]?.label : undefined,
        );
      }
    }
    arcsRef.current = arcs;

    // hover guideline + floating year
    const m = mouseRef.current;
    if (m && m.x >= LANE_GUTTER) {
      ctx.strokeStyle = "rgba(148,163,184,0.25)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(m.x, laneAreaTop);
      ctx.lineTo(m.x, laneAreaTop + laneAreaH);
      ctx.stroke();
      const yr = tToYear(xToT(m.x));
      const label = formatYear(yr);
      ctx.font = "600 11px ui-sans-serif, system-ui, sans-serif";
      const tw = ctx.measureText(label).width + 12;
      ctx.fillStyle = "rgba(15,23,42,0.92)";
      ctx.fillRect(m.x - tw / 2, laneAreaTop + laneAreaH + 2, tw, 18);
      ctx.fillStyle = "#7dd3fc";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(label, m.x, laneAreaTop + laneAreaH + 11);
    }

    // lane labels column (drawn last, opaque, sticky-left)
    ctx.fillStyle = "rgba(9,12,22,0.92)";
    ctx.fillRect(0, laneAreaTop, LANE_GUTTER, laneAreaH);
    ctx.strokeStyle = "rgba(148,163,184,0.18)";
    ctx.beginPath();
    ctx.moveTo(LANE_GUTTER + 0.5, 0);
    ctx.lineTo(LANE_GUTTER + 0.5, h);
    ctx.stroke();
    ctx.textAlign = "left";
    for (let i = 0; i < rows.length; i++) {
      const r = rows[i];
      const top = rowTopY(i);
      const yMid = top + rowH / 2;
      const inset = isNarrow ? 12 : 16;
      if (r.kind === "continent") {
        // chevron for expandable lanes
        if (r.expandable) {
          ctx.fillStyle = "rgba(148,163,184,0.8)";
          ctx.font = "9px ui-sans-serif, system-ui, sans-serif";
          ctx.textBaseline = "middle";
          ctx.fillText(r.expanded ? "▾" : "▸", isNarrow ? 3 : 6, yMid);
        }
        ctx.fillStyle = r.expanded ? "#7dd3fc" : "rgba(226,232,240,0.92)";
        ctx.font = isNarrow
          ? "600 10px ui-sans-serif, system-ui, sans-serif"
          : "600 12px ui-sans-serif, system-ui, sans-serif";
        ctx.textBaseline = "middle";
        const label = isNarrow ? (SHORT_LANE_LABEL[r.label] ?? r.label) : r.label;
        ctx.fillText(label, inset, yMid, LANE_GUTTER - inset - 6);
      } else if (r.kind === "polity") {
        ctx.fillStyle = "rgba(203,213,225,0.85)";
        ctx.font = `500 ${isNarrow ? 9 : 11}px ui-sans-serif, system-ui, sans-serif`;
        ctx.textBaseline = "middle";
        ctx.fillText(r.label, inset + 6, yMid, LANE_GUTTER - inset - 10);
      } else {
        ctx.fillStyle = "rgba(148,163,184,0.6)";
        ctx.font = `italic ${isNarrow ? 9 : 10}px ui-sans-serif, system-ui, sans-serif`;
        ctx.textBaseline = "middle";
        ctx.fillText(r.label, inset + 6, yMid, LANE_GUTTER - inset - 10);
      }
    }
  }, [events, connections, polities, story, storyStepId, expandedLanes, showConnections, visibleCategories, hoveredId, selectedId, cursorYear, range, highlightIds, isNarrow, LANE_GUTTER, tToX, xToT]);

  // schedule a draw
  const requestDraw = useCallback(() => {
    if (rafRef.current != null) return;
    rafRef.current = requestAnimationFrame(() => {
      rafRef.current = null;
      draw();
    });
  }, [draw]);
  useEffect(() => {
    requestDrawRef.current = requestDraw; // gutter-change effect repaints via this
  }, [requestDraw]);

  useEffect(() => {
    requestDraw();
  }, [requestDraw, viewport]);

  // cancel any scheduled frames on unmount
  useEffect(
    () => () => {
      if (rafRef.current != null) cancelAnimationFrame(rafRef.current);
      if (momentumRef.current != null) cancelAnimationFrame(momentumRef.current);
      rafRef.current = null; // reset so a remount can schedule again (StrictMode-safe)
      momentumRef.current = null;
    },
    [],
  );

  // resize handling
  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => {
      const rect = el.getBoundingClientRect();
      sizeRef.current = { w: rect.width, h: rect.height };
      requestDraw();
    });
    ro.observe(el);
    const rect = el.getBoundingClientRect();
    sizeRef.current = { w: rect.width, h: rect.height };
    requestDraw();
    return () => ro.disconnect();
  }, [requestDraw]);

  // wheel zoom (non-passive)
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const rect = canvas.getBoundingClientRect();
      const mx = e.clientX - rect.left;
      const { t0, t1 } = vpRef.current;
      const w = t1 - t0;
      // trackpad pinch / ctrl = zoom; vertical scroll = zoom too here
      const factor = Math.exp(e.deltaY * ZOOM_SENSITIVITY);
      const anchorT = xToT(mx);
      let nt0 = anchorT - (anchorT - t0) * factor;
      let nt1 = anchorT + (t1 - anchorT) * factor;
      // horizontal wheel pans
      if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) {
        const panT = (e.deltaX / plotW()) * w;
        nt0 = t0 + panT;
        nt1 = t1 + panT;
      }
      onViewportChange(clampViewport(nt0, nt1));
    };
    canvas.addEventListener("wheel", onWheel, { passive: false });
    return () => canvas.removeEventListener("wheel", onWheel);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [onViewportChange]);

  // momentum loop
  const startMomentum = useCallback(() => {
    if (reducedMotion) return;
    const step = () => {
      const v = velRef.current;
      if (Math.abs(v) < 1e-7) {
        momentumRef.current = null;
        return;
      }
      const { t0, t1 } = vpRef.current;
      const dt = v * 16;
      const clamped = clampViewport(t0 + dt, t1 + dt);
      onViewportChange(clamped);
      velRef.current = v * 0.92;
      momentumRef.current = requestAnimationFrame(step);
    };
    if (momentumRef.current == null) momentumRef.current = requestAnimationFrame(step);
     
  }, [onViewportChange, reducedMotion]);

  // ---- pointer handlers ----
  const hitTest = (x: number, y: number, radius = 12): HistoryEvent | null => {
    let best: HistoryEvent | null = null;
    let bestD = radius * radius;
    for (const p of placedRef.current) {
      const dx = x - p.x;
      const dy = y - p.y;
      const d = dx * dx + dy * dy;
      if (d < bestD) {
        bestD = d;
        best = p.ev;
      }
      // also hit the range bar
      if (p.xEnd - p.x > 2 && x >= p.x && x <= p.xEnd && Math.abs(dy) < 6) {
        best = p.ev;
        bestD = 0;
      }
    }
    return best;
  };

  // nearest active arc to the cursor (samples each quadratic curve)
  const arcHitTest = (x: number, y: number): number | null => {
    let best: number | null = null;
    let bestD = 8 * 8;
    for (const a of arcsRef.current) {
      for (let t = 0; t <= 1.0001; t += 0.06) {
        const mt = 1 - t;
        const px = mt * mt * a.ax + 2 * mt * t * a.cpx + t * t * a.bx;
        const py = mt * mt * a.ay + 2 * mt * t * a.cpy + t * t * a.by;
        const d = (x - px) ** 2 + (y - py) ** 2;
        if (d < bestD) {
          bestD = d;
          best = a.id;
        }
      }
    }
    return best;
  };

  const onPointerDown = (e: React.PointerEvent) => {
    const rect = canvasRef.current!.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    try {
      (e.target as Element).setPointerCapture(e.pointerId);
    } catch {
      /* synthetic events (tests) have no real pointer to capture */
    }
    velRef.current = 0;

    // a tap in the lane-label gutter is a toggle, never a pan (either input type)
    if (!e.shiftKey && x < LANE_GUTTER) {
      if (e.pointerType === "touch") touches.current.set(e.pointerId, { x, y });
      gutterTap.current = { active: true, x, y, moved: false };
      return;
    }

    if (e.pointerType === "touch") {
      touches.current.set(e.pointerId, { x, y });
      if (touches.current.size === 2) {
        // second finger → switch to pinch-zoom; cancel any pan/brush in flight
        const [p1, p2] = [...touches.current.values()];
        pinch.current = { dist: Math.max(10, Math.hypot(p2.x - p1.x, p2.y - p1.y)) };
        drag.current.active = false;
        brush.current.active = false;
        gutterTap.current.active = false;
        return;
      }
      // one finger: pan by default (mobile convention); the ▭ chip arms a brush
      if (selectArmed && x >= LANE_GUTTER) {
        brush.current = { active: true, x0: x, x1: x, moved: false };
      } else {
        drag.current = { active: true, lastX: x, lastT: performance.now(), moved: false };
      }
      return;
    }

    // mouse/pen: Shift+drag pans (with momentum); plain drag sweeps a range.
    if (e.shiftKey) {
      drag.current = { active: true, lastX: x, lastT: performance.now(), moved: false };
    } else {
      brush.current = { active: true, x0: x, x1: x, moved: false };
    }
  };

  const onPointerMove = (e: React.PointerEvent) => {
    const rect = canvasRef.current!.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    mouseRef.current = { x, y };

    // gutter tap in progress: cancel it only on a decisive move (finger wobble ok)
    if (gutterTap.current.active) {
      const thr = e.pointerType === "touch" ? 18 : 6;
      if (Math.abs(x - gutterTap.current.x) > thr || Math.abs(y - gutterTap.current.y) > thr)
        gutterTap.current.moved = true;
      return;
    }

    // pinch-zoom: two tracked touches → scale the window around their midpoint
    if (e.pointerType === "touch" && touches.current.has(e.pointerId)) {
      touches.current.set(e.pointerId, { x, y });
      if (pinch.current && touches.current.size >= 2) {
        const [p1, p2] = [...touches.current.values()];
        const dist = Math.max(10, Math.hypot(p2.x - p1.x, p2.y - p1.y));
        const factor = pinch.current.dist / dist;
        pinch.current.dist = dist;
        const midX = (p1.x + p2.x) / 2;
        const { t0, t1 } = vpRef.current;
        const anchorT = xToT(midX);
        onViewportChange(
          clampViewport(anchorT - (anchorT - t0) * factor, anchorT + (t1 - anchorT) * factor),
        );
        return;
      }
    }

    if (brush.current.active) {
      brush.current.x1 = x;
      if (Math.abs(x - brush.current.x0) > 3) brush.current.moved = true;
      requestDraw();
      return;
    }

    if (drag.current.active) {
      const dxPx = x - drag.current.lastX;
      if (Math.abs(dxPx) > 2) drag.current.moved = true;
      const { t0, t1 } = vpRef.current;
      const dT = -(dxPx / plotW()) * (t1 - t0);
      const now = performance.now();
      const dtMs = Math.max(1, now - drag.current.lastT);
      velRef.current = dT / dtMs;
      drag.current.lastX = x;
      drag.current.lastT = now;
      onViewportChange(clampViewport(t0 + dT, t1 + dT));
    } else {
      const hit = hitTest(x, y);
      onHover(hit, e.clientX, e.clientY);
      // arc-hover only matters when not over an event dot
      const arcHit = hit ? null : arcHitTest(x, y);
      const changed = arcHit !== hoveredArcRef.current;
      hoveredArcRef.current = arcHit;
      canvasRef.current!.style.cursor = hit || arcHit != null ? "pointer" : "crosshair";
      if (hit || arcHit != null || changed) requestDraw();
    }
  };

  const onPointerUp = (e: React.PointerEvent) => {
    const rect = canvasRef.current!.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    // lift a tracked touch; ending a pinch swallows the gesture (no click)
    if (e.pointerType === "touch") {
      touches.current.delete(e.pointerId);
      if (pinch.current) {
        if (touches.current.size < 2) pinch.current = null;
        drag.current.active = false;
        brush.current.active = false;
        gutterTap.current.active = false;
        return;
      }
    }

    // finishing a lane-gutter tap → toggle that lane's polity expansion
    if (gutterTap.current.active) {
      const moved = gutterTap.current.moved;
      gutterTap.current = { active: false, x: 0, y: 0, moved: false };
      if (!moved) {
        const hitRow = rowLayoutRef.current.find((rl) => y >= rl.yTop && y < rl.yBottom);
        if (hitRow && hitRow.row.kind === "continent" && hitRow.row.expandable)
          onToggleLane(hitRow.row.lane);
      }
      return;
    }

    // finishing a range brush
    if (brush.current.active) {
      const b = brush.current;
      brush.current = { active: false, x0: 0, x1: 0, moved: false };
      if (b.moved) {
        onSelectRange(tToYear(xToT(b.x0)), tToYear(xToT(b.x1)));
        setSelectArmed(false); // the ▭ chip is one-shot on touch
        requestDraw();
        return;
      }
      // otherwise it was really a click — fall through to the click logic below
    }

    const wasDrag = drag.current.moved;
    drag.current.active = false;
    if (!wasDrag) {
      // click a ⊕count badge → zoom into that composite's span
      const badge = badgesRef.current.find((b) => (x - b.x) ** 2 + (y - b.y) ** 2 <= b.r * b.r);
      if (badge) {
        onOpenComposite(badge.ev);
        return;
      }
      // fingers are less precise than a mouse — widen the tap target
      const hit = hitTest(x, y, e.pointerType === "touch" ? 20 : 12);
      if (hit) onSelect(hit);
      else if (x >= LANE_GUTTER) onCursorYear(tToYear(xToT(x)));
    } else {
      startMomentum();
    }
  };

  const onPointerLeave = () => {
    mouseRef.current = null;
    hoveredArcRef.current = null;
    onHover(null, 0, 0);
    requestDraw();
  };

  const onPointerCancel = (e: React.PointerEvent) => {
    touches.current.delete(e.pointerId);
    if (touches.current.size < 2) pinch.current = null;
    drag.current.active = false;
    brush.current.active = false;
    gutterTap.current.active = false;
    requestDraw();
  };

  // keyboard pan/zoom for accessibility
  const onKeyDown = (e: React.KeyboardEvent) => {
    const { t0, t1 } = vpRef.current;
    const w = t1 - t0;
    if (e.key === "ArrowRight") onViewportChange(clampViewport(t0 + w * 0.15, t1 + w * 0.15));
    else if (e.key === "ArrowLeft") onViewportChange(clampViewport(t0 - w * 0.15, t1 - w * 0.15));
    else if (e.key === "+" || e.key === "=") {
      const c = (t0 + t1) / 2;
      onViewportChange(clampViewport(c - w * 0.35, c + w * 0.35));
    } else if (e.key === "-") {
      const c = (t0 + t1) / 2;
      onViewportChange(clampViewport(c - w * 0.7, c + w * 0.7));
    } else return;
    e.preventDefault();
  };

  return (
    <div ref={wrapRef} className="relative h-full w-full touch-none">
      <canvas
        ref={canvasRef}
        className="h-full w-full outline-none"
        tabIndex={0}
        role="application"
        aria-label="Interactive deep-time history timeline. Drag to select a time range, Shift-drag to pan, scroll to zoom, arrow keys to navigate."
        style={{ cursor: "crosshair" }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerLeave={onPointerLeave}
        onPointerCancel={onPointerCancel}
        onKeyDown={onKeyDown}
      />
      {isCoarse && (
        <button
          onClick={() => setSelectArmed((v) => !v)}
          aria-label="Toggle range-select mode"
          className={`press absolute right-2 z-10 rounded-full border px-2.5 py-1 text-[11px] font-medium shadow-lg backdrop-blur-sm transition ${
            selectArmed
              ? "border-sky-400/60 bg-sky-500/25 text-sky-100"
              : "border-white/15 bg-slate-950/80 text-slate-300"
          }`}
          style={{ top: HEADER_H + 8 }}
        >
          ▭ {selectArmed ? "drag to select…" : "Select"}
        </button>
      )}
      {range &&
        onZoomRange &&
        (() => {
          // float a ⤢ pill over the visible middle of the selected range
          const { t0, t1 } = viewport;
          const a = yearToT(range.y0);
          const b = yearToT(range.y1);
          const lo = Math.max(Math.min(a, b), t0);
          const hi = Math.min(Math.max(a, b), t1);
          if (hi <= lo) return null; // range is offscreen
          const frac = ((lo + hi) / 2 - t0) / (t1 - t0);
          return (
            <button
              onClick={onZoomRange}
              aria-label="Zoom to selected range"
              title="Zoom the timeline to this range"
              className="press absolute z-10 -translate-x-1/2 rounded-full border border-sky-400/40 bg-slate-950/85 px-2.5 py-1 text-[11px] font-medium text-sky-300 shadow-lg backdrop-blur-sm transition hover:bg-sky-400/20"
              style={{
                top: HEADER_H + 8,
                left: `calc(${(frac * 100).toFixed(2)}% + ${((1 - frac) * LANE_GUTTER).toFixed(1)}px)`,
              }}
            >
              ⤢ zoom
            </button>
          );
        })()}
    </div>
  );
}
