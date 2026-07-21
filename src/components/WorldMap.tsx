"use client";

import { useEffect, useMemo, useRef } from "react";
import { geoNaturalEarth1, geoPath, type GeoProjection } from "d3-geo";
import { feature } from "topojson-client";
import type { FeatureCollection } from "geojson";
import worldData from "world-atlas/countries-110m.json";
import paleomapData from "@/data/paleomaps.json";
import {
  CATEGORY_MAP,
  CONNECTION_KIND_MAP,
  type HistoryEvent,
  type Connection,
  type Story,
} from "@/lib/taxonomy";
import { basemapFor } from "@/lib/basemap";
import { PRESENT_YEAR, proximityWindow, formatYear } from "@/lib/timescale";
import { declutterMarks, type MapMark } from "@/lib/mapDeclutter";

const MAX_ZOOM = 12;

// Reconstructed paleocoastlines (GPlates · Merdith 2021), baked at a few ages.
const PALEO = paleomapData as unknown as Record<string, FeatureCollection>;
const PALEO_AGES = [50, 100, 170, 250, 350, 500, 650, 800, 1000];
const ERA_LABEL: Record<number, string> = {
  50: "Paleogene",
  100: "Cretaceous",
  170: "Jurassic — Pangaea rifting apart",
  250: "Permian–Triassic — the supercontinent Pangaea",
  350: "Carboniferous — Pangaea assembling",
  500: "Cambrian",
  650: "Cryogenian — Snowball Earth",
  800: "Tonian — Rodinia breaking up",
  1000: "Rodinia — an early supercontinent",
};

/** Nearest baked paleomap age (Ma) for a given age, or null beyond good data. */
function nearestPaleoAge(ageMa: number): number | null {
  if (ageMa > 1100) return null; // deeper than ~1 Ga — no reliable coastlines
  let best = PALEO_AGES[0];
  for (const a of PALEO_AGES) if (Math.abs(a - ageMa) < Math.abs(best - ageMa)) best = a;
  return best;
}

// Prepared once: land as GeoJSON features.
const land = feature(
  worldData as never,
  (worldData as never as { objects: { countries: never } }).objects.countries,
) as unknown as FeatureCollection;

// deterministic pseudo-random in [0,1) from an integer seed
const rand = (n: number) => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};

interface Props {
  events: HistoryEvent[];
  connections?: Connection[];
  showConnections?: boolean;
  story?: Story | null;
  storyStepId?: number | null;
  visibleCategories: Set<string>;
  hoveredId: number | null;
  selectedId: number | null;
  onHover: (e: HistoryEvent | null, x: number, y: number) => void;
  onSelect: (e: HistoryEvent) => void;
  compact?: boolean; // mini-map styling
  className?: string;
  timeWindow?: { yearLeft: number; yearRight: number }; // events outside are dimmed
  /** the broad on-screen time range (the whole band viewport). A causal thread to an
   *  event outside this range is not drawn; inside the range but outside timeWindow →
   *  drawn as a ghost with its year, for context. */
  rangeWindow?: { yearLeft: number; yearRight: number };
  /** search results: matching ids stay lit, everything else dims (null = no search). */
  highlightIds?: Set<number> | null;
  /** the playhead year — causal lines animate cause→effect as it passes each effect. */
  focusYear?: number | null;
  /** true only while the playhead is actively moving (scrub/autoplay) — gates the
   *  causal-line animation so a static moment shows no lines. */
  focusMoving?: boolean;
}

interface Pin {
  ev: HistoryEvent;
  x: number;
  y: number;
}

export default function WorldMap({
  events,
  connections = [],
  showConnections = true,
  story = null,
  storyStepId = null,
  visibleCategories,
  hoveredId,
  selectedId,
  onHover,
  onSelect,
  compact = false,
  className,
  timeWindow,
  rangeWindow,
  highlightIds = null,
  focusYear = null,
  focusMoving = false,
}: Props) {
  const eventById = useMemo(() => new Map(events.map((e) => [e.id, e])), [events]);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const sizeRef = useRef({ w: 0, h: 0 });
  const projRef = useRef<GeoProjection | null>(null);
  const pinsRef = useRef<Pin[]>([]);
  const rafRef = useRef<number | null>(null);
  // geographic zoom/pan transform: screen = base(point)·k + (x,y). Kept in a ref
  // (never React state) so panning/zooming triggers no re-renders. NB: hoveredId
  // is deliberately excluded from the declutter's forced set — hover is pure
  // presentation and must not re-pack the map (same lesson as the timeline).
  const viewRef = useRef({ k: 1, x: 0, y: 0 });
  const drag = useRef({ active: false, lastX: 0, lastY: 0, moved: false });
  const touches = useRef(new Map<number, { x: number; y: number }>());
  const pinch = useRef<{ dist: number } | null>(null);

  // clamp the transform so the world can't be flung entirely off-screen
  const clampView = (k: number, x: number, y: number) => {
    const { w, h } = sizeRef.current;
    const kk = Math.max(1, Math.min(MAX_ZOOM, k));
    // at k=1, x=y=0 fits the world; allow panning only within the grown extent
    const maxX = (kk - 1) * w * 0.5 + 40;
    const maxY = (kk - 1) * h * 0.5 + 40;
    return { k: kk, x: Math.max(-maxX, Math.min(maxX, x)), y: Math.max(-maxY, Math.min(maxY, y)) };
  };

  // zoom by a factor around a screen anchor (keeps that point fixed)
  const zoomAround = (factor: number, cx: number, cy: number) => {
    const v = viewRef.current;
    const nk = Math.max(1, Math.min(MAX_ZOOM, v.k * factor));
    const f = nk / v.k;
    viewRef.current = clampView(nk, cx - f * (cx - v.x), cy - f * (cy - v.y));
    requestDraw();
  };

  const located = useMemo(
    () => events.filter((e) => e.lat != null && e.lng != null),
    [events],
  );

  // Same-city clusters (many events share one city's coords) can't be separated by
  // zoom alone — they project to the same point. Give each a small deterministic
  // offset in BASE pixels, arranged in a golden-angle spiral around the cluster.
  // Because it's applied before the ×k zoom, it's a tight dot at world view and
  // fans out (revealing each event) as you zoom into the city. Isolated events: none.
  const clusterOffset = useMemo(() => {
    const groups = new Map<string, HistoryEvent[]>();
    for (const e of located) {
      const key = `${Math.round((e.lat as number) * 2) / 2},${Math.round((e.lng as number) * 2) / 2}`;
      const g = groups.get(key);
      if (g) g.push(e);
      else groups.set(key, [e]);
    }
    const off = new Map<number, [number, number]>();
    const GA = Math.PI * (3 - Math.sqrt(5)); // golden angle → even disk packing
    for (const arr of groups.values()) {
      if (arr.length < 2) continue;
      arr.sort((a, b) => b.importance - a.importance || a.id - b.id); // top event centered
      arr.forEach((e, i) => {
        const r = 2.3 * Math.sqrt(i);
        off.set(e.id, [Math.cos(i * GA) * r, Math.sin(i * GA) * r]);
      });
    }
    return off;
  }, [located]);

  const draw = () => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const { w, h } = sizeRef.current;
    if (w === 0 || h === 0) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);

    const mode = basemapFor(timeWindow);

    // ── Cosmos: no Earth yet — a starfield instead of a map ──
    if (mode === "cosmos") {
      ctx.fillStyle = "rgba(5,7,15,0.6)";
      ctx.fillRect(0, 0, w, h);
      const stars = compact ? 60 : 260;
      for (let i = 0; i < stars; i++) {
        const x = rand(i) * w;
        const y = rand(i + 9999) * h;
        const b = 0.25 + rand(i + 5555) * 0.75;
        const r = rand(i + 1234) < 0.08 ? 1.6 : 0.8;
        ctx.fillStyle = `rgba(226,232,240,${b.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      }
      pinsRef.current = [];
      if (!compact) {
        ctx.fillStyle = "rgba(148,163,184,0.85)";
        ctx.font = "600 13px ui-sans-serif, system-ui, sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText("Before Earth", w / 2, h / 2 - 8);
        ctx.fillStyle = "rgba(148,163,184,0.5)";
        ctx.font = "11px ui-sans-serif, system-ui, sans-serif";
        ctx.fillText("The Solar System forms ~4.6 billion years ago", w / 2, h / 2 + 12);
      }
      return;
    }

    const m = compact ? 4 : 20;
    const projection = geoNaturalEarth1().fitExtent(
      [
        [m, m],
        [w - m, h - m],
      ],
      land,
    );
    // apply the geographic zoom/pan transform on top of the fitted base
    const { k, x: vx, y: vy } = viewRef.current;
    if (k !== 1 || vx !== 0 || vy !== 0) {
      const bs = projection.scale();
      const [btx, bty] = projection.translate();
      projection.scale(bs * k).translate([btx * k + vx, bty * k + vy]);
    }
    projRef.current = projection;
    const path = geoPath(projection, ctx);

    // In deep time, pick the paleomap age from the window's midpoint.
    let paleoAge: number | null = null;
    let midAgeMa = 0;
    if (mode === "deeptime" && timeWindow) {
      midAgeMa = (PRESENT_YEAR - (timeWindow.yearLeft + timeWindow.yearRight) / 2) / 1e6;
      paleoAge = nearestPaleoAge(midAgeMa);
    }

    if (paleoAge != null && PALEO[String(paleoAge)]) {
      // real reconstructed coastlines for this era (warm "old map" tint)
      ctx.beginPath();
      path(PALEO[String(paleoAge)]);
      ctx.fillStyle = compact ? "rgba(92,82,58,0.6)" : "rgba(78,72,52,0.82)";
      ctx.fill();
      ctx.lineWidth = 0.5;
      ctx.strokeStyle = "rgba(150,136,102,0.35)";
      ctx.stroke();
    } else if (mode === "deeptime") {
      // Deep Precambrian — no reliable coastlines: an ocean world, NOT modern land
      ctx.beginPath();
      path({ type: "Sphere" });
      ctx.fillStyle = compact ? "rgba(28,48,68,0.4)" : "rgba(26,46,66,0.5)";
      ctx.fill();
      ctx.lineWidth = 0.5;
      ctx.strokeStyle = "rgba(80,120,150,0.25)";
      ctx.stroke();
    } else {
      ctx.beginPath();
      path(land);
      ctx.fillStyle = compact ? "rgba(56,72,110,0.55)" : "rgba(30,41,59,0.85)";
      ctx.fill();
      ctx.lineWidth = 0.5;
      ctx.strokeStyle = "rgba(100,116,139,0.35)";
      ctx.stroke();
    }

    // pins (drop those projected well off-canvas when zoomed in)
    const pins: Pin[] = [];
    const ptById = new Map<number, [number, number]>();
    const pad = 40;
    for (const ev of located) {
      if (!visibleCategories.has(ev.category)) continue;
      const p = projection([ev.lng as number, ev.lat as number]);
      if (!p) continue;
      // spread same-city clusters; the offset grows with zoom (×k) so they fan out
      const o = clusterOffset.get(ev.id);
      const sx = o ? p[0] + o[0] * k : p[0];
      const sy = o ? p[1] + o[1] * k : p[1];
      ptById.set(ev.id, [sx, sy]);
      if (sx < -pad || sx > w + pad || sy < -pad || sy > h + pad) continue;
      pins.push({ ev, x: sx, y: sy });
    }

    // events in the era-appropriate time window (matches the "around the world"
    // list). Outside the window → hidden (the map is a snapshot at the playhead).
    const inWindow = (ev: HistoryEvent) => {
      if (!timeWindow) return true;
      const end = ev.yearEnd ?? ev.yearStart;
      return end >= timeWindow.yearLeft && ev.yearStart <= timeWindow.yearRight;
    };
    // the broad on-screen range: a causal thread to an event OUTSIDE this is not drawn.
    const inRange = (ev: HistoryEvent) => {
      if (!rangeWindow) return true;
      const end = ev.yearEnd ?? ev.yearStart;
      return end >= rangeWindow.yearLeft && ev.yearStart <= rangeWindow.yearRight;
    };

    // ── screen-space declutter (2D LOD): crowded low-importance pins fade;
    //    zooming in spreads pins apart so more reveal. Hover is NOT forced here. ──
    const storyIds = story ? new Set(story.eventIds) : null;
    const isOutside = (ev: HistoryEvent) =>
      (storyIds != null && !storyIds.has(ev.id)) ||
      (highlightIds != null && !highlightIds.has(ev.id));
    const forced = new Set<number>();
    if (selectedId != null) forced.add(selectedId);
    if (storyStepId != null) forced.add(storyStepId);
    if (storyIds) for (const id of storyIds) forced.add(id);
    if (highlightIds) for (const id of highlightIds) forced.add(id);
    const marks: MapMark[] = [];
    for (const p of pins) {
      if (isOutside(p.ev) || !inWindow(p.ev)) continue;
      marks.push({ id: p.ev.id, x: p.x, y: p.y, priority: p.ev.importance, forced: forced.has(p.ev.id) });
    }
    const declut = compact ? null : declutterMarks(marks, 15);

    // occupied label boxes [x0,y0,x1,y1] — shared by the neighbour chips (drawn
    // with the causal threads) and the pin labels, so neither draws over the other
    const labelRects: [number, number, number, number][] = [];
    const overlaps = (r: [number, number, number, number]) =>
      labelRects.some((q) => r[0] < q[2] && r[2] > q[0] && r[1] < q[3] && r[3] > q[1]);

    // ── causal threads ──
    // Two modes: (1) FOCUS — clicking/hovering an event traces its threads (static);
    // (2) ANIMATED — while the playhead is MOVING (scrub/autoplay), each cause→effect
    // line draws as the playhead crosses the effect's era, ghosting the cause at the
    // start. Nothing at rest, so a static moment shows no lines.
    if (showConnections && !compact && mode !== "deeptime") {
      const activeId = hoveredId ?? selectedId;
      ctx.lineCap = "round";
      // control point that bows the arc up for a great-circle feel
      const ctrl = (a: [number, number], b: [number, number]): [number, number] => [
        (a[0] + b[0]) / 2,
        (a[1] + b[1]) / 2 - Math.min(Math.hypot(b[0] - a[0], b[1] - a[1]) * 0.3, 140),
      ];
      const bez = (a: [number, number], cp: [number, number], b: [number, number], t: number) => {
        const mt = 1 - t;
        return [
          mt * mt * a[0] + 2 * mt * t * cp[0] + t * t * b[0],
          mt * mt * a[1] + 2 * mt * t * cp[1] + t * t * b[1],
        ];
      };

      if (activeId != null) {
        // FOCUS: the active event's threads, fully drawn, with the neighbour's dot.
        // A neighbour off the current era-window is drawn as a GHOST (hollow, faint)
        // and every neighbour is labelled with its year so an off-screen-in-time dot
        // is never a mystery target.
        const nbLabels: { x: number; y: number; r: number; title: string; year: string; ghost: boolean }[] = [];
        for (const c of connections) {
          if (c.fromId !== activeId && c.toId !== activeId) continue;
          const a = ptById.get(c.fromId);
          const b = ptById.get(c.toId);
          if (!a || !b) continue;
          const ea = eventById.get(c.fromId);
          const eb = eventById.get(c.toId);
          // an endpoint outside the broad on-screen range isn't shown → skip the thread
          if (!ea || !eb || !inRange(ea) || !inRange(eb)) continue;
          const color = CONNECTION_KIND_MAP[c.kind]?.color ?? "#94a3b8";
          const cp = ctrl(a, b);
          ctx.globalAlpha = 0.9;
          ctx.strokeStyle = color;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(a[0], a[1]);
          ctx.quadraticCurveTo(cp[0], cp[1], b[0], b[1]);
          ctx.stroke();
          const [dx, dy] = [bez(a, cp, b, 0.92)[0] - b[0], bez(a, cp, b, 0.92)[1] - b[1]];
          const ang = Math.atan2(-dy, -dx);
          ctx.fillStyle = color;
          ctx.beginPath();
          ctx.moveTo(b[0], b[1]);
          ctx.lineTo(b[0] - Math.cos(ang - 0.4) * 9, b[1] - Math.sin(ang - 0.4) * 9);
          ctx.lineTo(b[0] - Math.cos(ang + 0.4) * 9, b[1] - Math.sin(ang + 0.4) * 9);
          ctx.closePath();
          ctx.fill();
          // the connected neighbour's dot, so the line has a visible target
          const nb = c.fromId === activeId ? c.toId : c.fromId;
          const np = ptById.get(nb);
          const ne = eventById.get(nb);
          if (np && ne) {
            const ncolor = CATEGORY_MAP[ne.category]?.color ?? "#94a3b8";
            const ghost = !inWindow(ne); // off the current era-window → context-only
            if (ghost) {
              // hollow, faint ring: reads as "elsewhere in time"
              ctx.globalAlpha = 0.35;
              ctx.fillStyle = ncolor;
              ctx.beginPath();
              ctx.arc(np[0], np[1], 3, 0, Math.PI * 2);
              ctx.fill();
              ctx.globalAlpha = 0.85;
              ctx.strokeStyle = ncolor;
              ctx.lineWidth = 1.25;
              ctx.setLineDash([2, 2]);
              ctx.beginPath();
              ctx.arc(np[0], np[1], 5.5, 0, Math.PI * 2);
              ctx.stroke();
              ctx.setLineDash([]);
            } else {
              // on-era neighbour: a solid dot
              ctx.globalAlpha = 0.95;
              ctx.fillStyle = ncolor;
              ctx.beginPath();
              ctx.arc(np[0], np[1], 4, 0, Math.PI * 2);
              ctx.fill();
            }
            nbLabels.push({ x: np[0], y: np[1], r: ghost ? 6 : 4, title: ne.title, year: formatYear(ne.yearStart), ghost });
          }
          ctx.globalAlpha = 1;
        }
        // neighbour labels on top of all arcs: "Title" + year, with a legibility chip.
        // Reserve the active pin's own label box first — it force-draws later, so
        // chips must steer around it rather than the other way round.
        const ap = ptById.get(activeId);
        const ae = eventById.get(activeId);
        if (ap && ae) {
          ctx.font = "500 10px ui-sans-serif, system-ui, sans-serif";
          const aw = Math.min(ctx.measureText(ae.title).width, 130);
          labelRects.push([ap[0] + 2, ap[1] - 9, ap[0] + aw + 14, ap[1] + 9]);
        }
        ctx.textBaseline = "middle";
        for (const l of nbLabels) {
          ctx.font = "600 11px ui-sans-serif, system-ui, sans-serif";
          const tw = Math.min(ctx.measureText(l.title).width, 150);
          ctx.font = "500 10px ui-sans-serif, system-ui, sans-serif";
          const yw = ctx.measureText(l.year).width;
          const boxW = Math.max(tw, yw) + 12;
          const flip = l.x + l.r + 6 + boxW > w; // near the right edge → put label left
          const bx = flip ? l.x - l.r - 6 - boxW : l.x + l.r + 6;
          let by = l.y - 15;
          // crowded neighbours: step the chip downward until it finds clear space
          for (let tries = 0; tries < 5; tries++) {
            if (!overlaps([bx, by, bx + boxW, by + 30])) break;
            by += 33;
          }
          labelRects.push([bx, by, bx + boxW, by + 30]);
          ctx.globalAlpha = 1;
          ctx.fillStyle = "rgba(2,6,23,0.72)";
          ctx.beginPath();
          ctx.roundRect(bx, by, boxW, 30, 5);
          ctx.fill();
          const textX = bx + 6;
          ctx.textAlign = "left";
          ctx.font = "600 11px ui-sans-serif, system-ui, sans-serif";
          ctx.fillStyle = l.ghost ? "rgba(226,232,240,0.78)" : "#f1f5f9";
          ctx.fillText(l.title, textX, by + 9, 150);
          ctx.font = "500 10px ui-sans-serif, system-ui, sans-serif";
          ctx.fillStyle = l.ghost ? "rgba(148,163,184,0.95)" : "rgba(148,163,184,0.85)";
          ctx.fillText((l.ghost ? "⟳ " : "") + l.year, textX, by + 21);
        }
        ctx.globalAlpha = 1;
      } else if (focusMoving && focusYear != null) {
        // ANIMATED: draw only threads whose effect is near the moving playhead.
        // Ghosted causes get a compact "Title · year" chip (deduped across a hub's
        // many threads) so a line never originates from an anonymous dot.
        const causeLabels = new Map<number, { x: number; y: number; title: string; year: string; alpha: number }>();
        for (const c of connections) {
          const pf = ptById.get(c.fromId);
          const pt = ptById.get(c.toId);
          const ef = eventById.get(c.fromId);
          const et = eventById.get(c.toId);
          if (!pf || !pt || !ef || !et) continue;
          // an endpoint off the broad on-screen range isn't shown → skip the thread
          if (!inRange(ef) || !inRange(et)) continue;
          // chronological order: cause = earlier, effect = later
          const forward = ef.yearStart <= et.yearStart;
          const pCause = forward ? pf : pt;
          const pEffect = forward ? pt : pf;
          const eCause = forward ? ef : et;
          const yEffect = forward ? et.yearStart : ef.yearStart;
          const w2 = proximityWindow(yEffect);
          const d = (focusYear - yEffect) / w2; // 0 at the effect
          // asymmetric life: grow in over [-1.6, 0], fade out over [0, 1] — dying
          // exactly when the effect dot leaves the era window, so the line never
          // points at a pin that's no longer drawn.
          if (d < -1.6 || d > 1) continue;
          const grow = Math.max(0, Math.min(1, (d + 1.6) / 1.6)); // extend cause→effect
          const alpha = d <= 0 ? 1 + d / 1.6 : 1 - d;
          if (alpha < 0.02) continue;
          const color = CONNECTION_KIND_MAP[c.kind]?.color ?? "#94a3b8";
          const cp = ctrl(pCause, pEffect);
          ctx.globalAlpha = alpha * 0.85;
          ctx.strokeStyle = color;
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          const N = 22;
          for (let i = 0; i <= N; i++) {
            const [x, y] = bez(pCause, cp, pEffect, (i / N) * grow);
            if (i === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          }
          ctx.stroke();
          // ghost the cause at the tail (brightest while the line is still short)
          ctx.globalAlpha = alpha * (0.3 + 0.5 * (1 - grow));
          ctx.fillStyle = color;
          ctx.beginPath();
          ctx.arc(pCause[0], pCause[1], 3.5, 0, Math.PI * 2);
          ctx.fill();
          // a bright travelling head at the growing tip
          if (grow > 0.02 && grow < 0.995) {
            const [hx, hy] = bez(pCause, cp, pEffect, grow);
            ctx.globalAlpha = alpha;
            ctx.beginPath();
            ctx.arc(hx, hy, 2.5, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.globalAlpha = 1;
          // a cause outside the era window has no pin of its own → needs a label
          if (!inWindow(eCause) && alpha >= 0.15) {
            const prev = causeLabels.get(eCause.id);
            if (!prev || prev.alpha < alpha) {
              causeLabels.set(eCause.id, {
                x: pCause[0],
                y: pCause[1],
                title: eCause.title,
                year: formatYear(eCause.yearStart),
                alpha,
              });
            }
          }
        }
        // single-line chips for the ghosted causes, collision-avoided; a chip that
        // can't find space after a few nudges is skipped (extreme crowding only)
        ctx.font = "500 10px ui-sans-serif, system-ui, sans-serif";
        ctx.textAlign = "left";
        ctx.textBaseline = "middle";
        for (const l of causeLabels.values()) {
          const text = `${l.title} · ${l.year}`;
          const tw = Math.min(ctx.measureText(text).width, 170);
          const boxW = tw + 10;
          const flip = l.x + 8 + boxW > w;
          const bx = flip ? l.x - 8 - boxW : l.x + 8;
          let by = l.y - 8;
          let placed = false;
          for (let tries = 0; tries < 4; tries++) {
            if (!overlaps([bx, by, bx + boxW, by + 16])) {
              placed = true;
              break;
            }
            by += 18;
          }
          if (!placed) continue;
          labelRects.push([bx, by, bx + boxW, by + 16]);
          ctx.globalAlpha = Math.min(1, l.alpha + 0.15);
          ctx.fillStyle = "rgba(2,6,23,0.7)";
          ctx.beginPath();
          ctx.roundRect(bx, by, boxW, 16, 4);
          ctx.fill();
          ctx.fillStyle = "rgba(203,213,225,0.9)";
          ctx.fillText(text, bx + 5, by + 8, 170);
        }
        ctx.globalAlpha = 1;
      }
    }

    // story journey: connect the story's geolocated events in order
    if (story && !compact) {
      const pts = story.eventIds
        .map((id) => ptById.get(id))
        .filter((p): p is [number, number] => !!p);
      if (pts.length >= 2) {
        ctx.strokeStyle = story.color;
        ctx.globalAlpha = 0.85;
        ctx.lineWidth = 2;
        ctx.lineJoin = "round";
        ctx.lineCap = "round";
        ctx.setLineDash([6, 4]);
        ctx.beginPath();
        pts.forEach((p, i) => (i === 0 ? ctx.moveTo(p[0], p[1]) : ctx.lineTo(p[0], p[1])));
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.globalAlpha = 1;
      }
      // ring the current story step
      if (storyStepId != null) {
        const sp = ptById.get(storyStepId);
        if (sp) {
          ctx.strokeStyle = story.color;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(sp[0], sp[1], 9, 0, Math.PI * 2);
          ctx.stroke();
        }
      }
    }

    // sort so important pins (and their labels) draw last / on top
    const drawOrder = [...pins].sort((a, b) => a.ev.importance - b.ev.importance);
    const drawn: Pin[] = [];
    // pin labels reuse labelRects (declared above) so they also avoid neighbour chips
    ctx.font = "500 10px ui-sans-serif, system-ui, sans-serif";
    for (const pin of drawOrder) {
      if (isOutside(pin.ev)) {
        // de-emphasise pins outside the active story / search results
        const c = CATEGORY_MAP[pin.ev.category]?.color ?? "#94a3b8";
        ctx.globalAlpha = 0.12;
        ctx.fillStyle = c;
        ctx.beginPath();
        ctx.arc(pin.x, pin.y, 2, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
        drawn.push(pin);
        continue;
      }
      const isHover = pin.ev.id === hoveredId;
      const isSel = pin.ev.id === selectedId;
      // outside the era-appropriate window: hidden, unless it's the selected event
      const lit = inWindow(pin.ev);
      if (!lit && !isSel) continue;
      const dAlpha = declut?.get(pin.ev.id) ?? 1;
      if (dAlpha < 0.04 && !isHover && !isSel) continue; // crowded out
      const cat = CATEGORY_MAP[pin.ev.category];
      const color = cat?.color ?? "#94a3b8";
      const r = compact ? 2.2 : 3 + Math.min(pin.ev.importance, 5) * 0.6;
      if (isHover || isSel) {
        ctx.shadowColor = color;
        ctx.shadowBlur = compact ? 6 : 12;
      }
      ctx.fillStyle = color;
      ctx.globalAlpha = isHover || isSel ? 1 : (compact ? 0.9 : 0.92) * dAlpha;
      ctx.beginPath();
      ctx.arc(pin.x, pin.y, isHover || isSel ? r + 1.5 : r, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.shadowBlur = 0;
      drawn.push(pin);
      if (isSel && !compact) {
        ctx.strokeStyle = "#e2e8f0";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(pin.x, pin.y, r + 3.5, 0, Math.PI * 2);
        ctx.stroke();
      }
      // label: solidly-visible, important-enough pins, with collision avoidance —
      // more labels fit as you zoom in (pins spread apart, fewer collide)
      const wantsLabel = isHover || isSel || (dAlpha > 0.85 && pin.ev.importance >= 3);
      if (!compact && wantsLabel) {
        const tw = Math.min(ctx.measureText(pin.ev.title).width, 130);
        const lx = pin.x + r + 4;
        const rect: [number, number, number, number] = [lx - 2, pin.y - 7, lx + tw + 2, pin.y + 7];
        const collides = labelRects.some((q) => rect[0] < q[2] && rect[2] > q[0] && rect[1] < q[3] && rect[3] > q[1]);
        if (isHover || isSel || !collides) {
          ctx.fillStyle = isHover || isSel ? "#f1f5f9" : `rgba(226,232,240,${(0.55 + 0.35 * dAlpha).toFixed(2)})`;
          ctx.textAlign = "left";
          ctx.textBaseline = "middle";
          ctx.fillText(pin.ev.title, lx, pin.y, 130);
          labelRects.push(rect);
        }
      }
    }
    // only drawn pins are hit-testable (decluttered ones reveal on zoom)
    pinsRef.current = drawn;

    if (!compact) {
      ctx.textAlign = "center";
      ctx.textBaseline = "top";
      if (mode === "deeptime" && paleoAge != null) {
        ctx.fillStyle = "rgba(214,204,180,0.9)";
        ctx.font = "600 12px ui-sans-serif, system-ui, sans-serif";
        ctx.fillText(`~${Math.round(midAgeMa)} Ma · ${ERA_LABEL[paleoAge]}`, w / 2, 8, w - 40);
        ctx.fillStyle = "rgba(148,163,184,0.5)";
        ctx.font = "italic 10px ui-sans-serif, system-ui, sans-serif";
        ctx.fillText("reconstructed coastlines (GPlates · Merdith 2021)", w / 2, 25, w - 40);
      } else if (mode === "deeptime") {
        ctx.fillStyle = "rgba(148,163,184,0.6)";
        ctx.font = "italic 11px ui-sans-serif, system-ui, sans-serif";
        ctx.fillText(
          "Early Earth — a near-global ocean; the first small continents aren't reliably mapped",
          w / 2,
          10,
          w - 40,
        );
      } else if (timeWindow && (timeWindow.yearLeft + timeWindow.yearRight) / 2 < -12000) {
        // human-origins / ice-age window on the modern map
        ctx.fillStyle = "rgba(148,163,184,0.55)";
        ctx.font = "italic 10px ui-sans-serif, system-ui, sans-serif";
        ctx.fillText(
          "Ice Age coastlines differed — lower seas exposed land bridges (Beringia, Sunda–Sahul)",
          w / 2,
          10,
          w - 40,
        );
      }
    }
  };

  const requestDraw = () => {
    if (rafRef.current != null) return;
    rafRef.current = requestAnimationFrame(() => {
      rafRef.current = null;
      draw();
    });
  };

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
    return () => {
      ro.disconnect();
      if (rafRef.current != null) cancelAnimationFrame(rafRef.current);
      rafRef.current = null; // reset so a later remount can schedule again (StrictMode-safe)
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    requestDraw();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [located, connections, showConnections, story, storyStepId, visibleCategories, hoveredId, selectedId, compact, timeWindow, rangeWindow, highlightIds, focusYear, focusMoving]);

  const hitTest = (x: number, y: number): HistoryEvent | null => {
    // fingers are less precise than a mouse — widen the tap target on touch screens
    const coarse = window.matchMedia("(pointer: coarse)").matches;
    let best: HistoryEvent | null = null;
    let bestD = (compact ? 8 : coarse ? 18 : 12) ** 2;
    for (const pin of pinsRef.current) {
      const d = (x - pin.x) ** 2 + (y - pin.y) ** 2;
      if (d < bestD) {
        bestD = d;
        best = pin.ev;
      }
    }
    return best;
  };

  const resetView = () => {
    viewRef.current = { k: 1, x: 0, y: 0 };
    requestDraw();
  };

  // wheel zoom (non-passive so preventDefault works)
  useEffect(() => {
    const c = canvasRef.current;
    if (!c || compact) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const rect = c.getBoundingClientRect();
      zoomAround(Math.exp(-e.deltaY * 0.0015), e.clientX - rect.left, e.clientY - rect.top);
    };
    c.addEventListener("wheel", onWheel, { passive: false });
    return () => c.removeEventListener("wheel", onWheel);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [compact]);

  const relXY = (e: React.PointerEvent) => {
    const rect = canvasRef.current!.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  };

  const onDown = (e: React.PointerEvent) => {
    if (compact) return;
    const { x, y } = relXY(e);
    try {
      (e.target as Element).setPointerCapture(e.pointerId);
    } catch {
      /* jsdom / synthetic events */
    }
    if (e.pointerType === "touch") {
      touches.current.set(e.pointerId, { x, y });
      if (touches.current.size === 2) {
        const [p1, p2] = [...touches.current.values()];
        pinch.current = { dist: Math.max(10, Math.hypot(p2.x - p1.x, p2.y - p1.y)) };
        drag.current.active = false;
        return;
      }
    }
    drag.current = { active: true, lastX: x, lastY: y, moved: false };
  };

  const onMove = (e: React.PointerEvent) => {
    if (compact) return;
    const { x, y } = relXY(e);
    if (e.pointerType === "touch" && touches.current.has(e.pointerId)) {
      touches.current.set(e.pointerId, { x, y });
      if (pinch.current && touches.current.size >= 2) {
        const [p1, p2] = [...touches.current.values()];
        const dist = Math.max(10, Math.hypot(p2.x - p1.x, p2.y - p1.y));
        zoomAround(dist / pinch.current.dist, (p1.x + p2.x) / 2, (p1.y + p2.y) / 2);
        pinch.current.dist = dist;
        return;
      }
    }
    if (drag.current.active) {
      const dx = x - drag.current.lastX;
      const dy = y - drag.current.lastY;
      if (Math.abs(dx) > 2 || Math.abs(dy) > 2) drag.current.moved = true;
      drag.current.lastX = x;
      drag.current.lastY = y;
      const v = viewRef.current;
      viewRef.current = clampView(v.k, v.x + dx, v.y + dy);
      canvasRef.current!.style.cursor = "grabbing";
      requestDraw();
      return;
    }
    const hit = hitTest(x, y);
    onHover(hit, e.clientX, e.clientY);
    canvasRef.current!.style.cursor = hit ? "pointer" : "grab";
  };

  const onUp = (e: React.PointerEvent) => {
    if (compact) return;
    const { x, y } = relXY(e);
    if (e.pointerType === "touch") {
      touches.current.delete(e.pointerId);
      if (pinch.current) {
        if (touches.current.size < 2) pinch.current = null;
        drag.current.active = false;
        return;
      }
    }
    const wasDrag = drag.current.moved;
    drag.current.active = false;
    if (canvasRef.current) canvasRef.current.style.cursor = "grab";
    if (!wasDrag) {
      const hit = hitTest(x, y);
      if (hit) onSelect(hit);
    }
  };

  const onCancel = (e: React.PointerEvent) => {
    touches.current.delete(e.pointerId);
    if (touches.current.size < 2) pinch.current = null;
    drag.current.active = false;
  };

  const ctrlBtn =
    "flex h-7 w-7 items-center justify-center rounded-md border border-white/10 bg-slate-950/80 text-sm text-slate-200 backdrop-blur transition hover:border-sky-400/40 hover:bg-slate-900";

  return (
    <div ref={wrapRef} className={`relative ${className ?? "h-full w-full"}`}>
      <canvas
        ref={canvasRef}
        className="h-full w-full touch-none"
        style={{ cursor: compact ? "default" : "grab" }}
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onCancel}
        onPointerLeave={() => {
          if (!compact && !drag.current.active) onHover(null, 0, 0);
        }}
      />
      {!compact && (
        <div className="absolute bottom-3 right-3 z-10 flex flex-col gap-1">
          <button
            onClick={() => zoomAround(1.6, sizeRef.current.w / 2, sizeRef.current.h / 2)}
            aria-label="Zoom in"
            className={ctrlBtn}
          >
            +
          </button>
          <button
            onClick={() => zoomAround(1 / 1.6, sizeRef.current.w / 2, sizeRef.current.h / 2)}
            aria-label="Zoom out"
            className={ctrlBtn}
          >
            −
          </button>
          <button onClick={resetView} aria-label="Reset map view" title="Reset view" className={ctrlBtn}>
            ⤢
          </button>
        </div>
      )}
    </div>
  );
}
