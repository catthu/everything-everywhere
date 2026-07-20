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
import { PRESENT_YEAR } from "@/lib/timescale";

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
  /** search results: matching ids stay lit, everything else dims (null = no search). */
  highlightIds?: Set<number> | null;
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
  highlightIds = null,
}: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const sizeRef = useRef({ w: 0, h: 0 });
  const projRef = useRef<GeoProjection | null>(null);
  const pinsRef = useRef<Pin[]>([]);
  const rafRef = useRef<number | null>(null);

  const located = useMemo(
    () => events.filter((e) => e.lat != null && e.lng != null),
    [events],
  );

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

    const projection = geoNaturalEarth1().fitExtent(
      [
        [compact ? 4 : 20, compact ? 4 : 20],
        [w - (compact ? 4 : 20), h - (compact ? 4 : 20)],
      ],
      land,
    );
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

    // pins
    const pins: Pin[] = [];
    const ptById = new Map<number, [number, number]>();
    for (const ev of located) {
      if (!visibleCategories.has(ev.category)) continue;
      const p = projection([ev.lng as number, ev.lat as number]);
      if (!p) continue;
      pins.push({ ev, x: p[0], y: p[1] });
      ptById.set(ev.id, [p[0], p[1]]);
    }
    pinsRef.current = pins;

    // connection arcs (flight-path style) between geolocated pairs.
    // Not in deep time — the linked events don't belong to that era's map.
    if (showConnections && !compact && mode !== "deeptime") {
      const activeId = hoveredId ?? selectedId;
      ctx.lineCap = "round";
      for (const c of connections) {
        const a = ptById.get(c.fromId);
        const b = ptById.get(c.toId);
        if (!a || !b) continue;
        const active = activeId != null && (c.fromId === activeId || c.toId === activeId);
        if (activeId != null && !active) continue; // focus mode: only active links
        const color = CONNECTION_KIND_MAP[c.kind]?.color ?? "#94a3b8";
        const mx = (a[0] + b[0]) / 2;
        const my = (a[1] + b[1]) / 2;
        const dist = Math.hypot(b[0] - a[0], b[1] - a[1]);
        // control point perpendicular-ish, bowed up for a great-circle feel
        const cpx = mx;
        const cpy = my - Math.min(dist * 0.3, 140);
        ctx.globalAlpha = active ? 0.9 : 0.22;
        ctx.strokeStyle = color;
        ctx.lineWidth = active ? 2 : 1;
        ctx.beginPath();
        ctx.moveTo(a[0], a[1]);
        ctx.quadraticCurveTo(cpx, cpy, b[0], b[1]);
        ctx.stroke();
        // arrowhead at target for active links
        if (active) {
          const t = 0.9;
          const dx = 2 * (1 - t) * (cpx - a[0]) + 2 * t * (b[0] - cpx);
          const dy = 2 * (1 - t) * (cpy - a[1]) + 2 * t * (b[1] - cpy);
          const ang = Math.atan2(dy, dx);
          ctx.fillStyle = color;
          ctx.beginPath();
          ctx.moveTo(b[0], b[1]);
          ctx.lineTo(b[0] - Math.cos(ang - 0.4) * 9, b[1] - Math.sin(ang - 0.4) * 9);
          ctx.lineTo(b[0] - Math.cos(ang + 0.4) * 9, b[1] - Math.sin(ang + 0.4) * 9);
          ctx.closePath();
          ctx.fill();
        }
        ctx.globalAlpha = 1;
      }
    }

    // story journey: connect the story's geolocated events in order
    const storyIds = story ? new Set(story.eventIds) : null;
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

    const inWindow = (ev: HistoryEvent) => {
      if (!timeWindow) return true;
      const end = ev.yearEnd ?? ev.yearStart;
      return end >= timeWindow.yearLeft && ev.yearStart <= timeWindow.yearRight;
    };

    for (const pin of pins) {
      const outsideStory = storyIds != null && !storyIds.has(pin.ev.id);
      const outsideSearch = highlightIds != null && !highlightIds.has(pin.ev.id);
      if (outsideStory || outsideSearch) {
        // de-emphasise pins outside the active story / search results
        const c = CATEGORY_MAP[pin.ev.category]?.color ?? "#94a3b8";
        ctx.globalAlpha = 0.12;
        ctx.fillStyle = c;
        ctx.beginPath();
        ctx.arc(pin.x, pin.y, 2, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
        continue;
      }
      const cat = CATEGORY_MAP[pin.ev.category];
      const color = cat?.color ?? "#94a3b8";
      const isHover = pin.ev.id === hoveredId;
      const isSel = pin.ev.id === selectedId;
      const lit = inWindow(pin.ev);
      // don't scatter modern-located events over deep-time coastlines
      if (mode === "deeptime" && !lit) continue;
      const r = compact ? 2.2 : 3 + Math.min(pin.ev.importance, 5) * 0.6;
      if ((isHover || isSel) && lit) {
        ctx.shadowColor = color;
        ctx.shadowBlur = compact ? 6 : 12;
      }
      ctx.fillStyle = color;
      ctx.globalAlpha = lit ? (compact ? 0.9 : 0.85) : 0.12;
      ctx.beginPath();
      ctx.arc(pin.x, pin.y, isHover || isSel ? r + 1.5 : r, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.shadowBlur = 0;
      if (isSel && !compact) {
        ctx.strokeStyle = "#e2e8f0";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(pin.x, pin.y, r + 3.5, 0, Math.PI * 2);
        ctx.stroke();
      }
      if (!compact && lit && pin.ev.importance >= 5) {
        ctx.fillStyle = "rgba(226,232,240,0.85)";
        ctx.font = "500 10px ui-sans-serif, system-ui, sans-serif";
        ctx.textAlign = "left";
        ctx.textBaseline = "middle";
        ctx.fillText(pin.ev.title, pin.x + r + 4, pin.y, 130);
      }
    }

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
  }, [located, connections, showConnections, story, storyStepId, visibleCategories, hoveredId, selectedId, compact, timeWindow, highlightIds]);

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

  return (
    <div ref={wrapRef} className={className ?? "h-full w-full"}>
      <canvas
        ref={canvasRef}
        className="h-full w-full"
        style={{ cursor: compact ? "default" : "crosshair" }}
        onPointerMove={(e) => {
          if (compact) return;
          const rect = canvasRef.current!.getBoundingClientRect();
          const hit = hitTest(e.clientX - rect.left, e.clientY - rect.top);
          onHover(hit, e.clientX, e.clientY);
          canvasRef.current!.style.cursor = hit ? "pointer" : "crosshair";
        }}
        onPointerLeave={() => !compact && onHover(null, 0, 0)}
        onClick={(e) => {
          const rect = canvasRef.current!.getBoundingClientRect();
          const hit = hitTest(e.clientX - rect.left, e.clientY - rect.top);
          if (hit) onSelect(hit);
        }}
      />
    </div>
  );
}
