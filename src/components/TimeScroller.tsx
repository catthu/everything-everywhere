"use client";

import { useCallback, useEffect, useRef } from "react";
import {
  yearToT,
  tToYear,
  generateTicks,
  formatYear,
  MIN_T,
  MAX_T,
} from "@/lib/timescale";
import { CATEGORY_MAP, type HistoryEvent } from "@/lib/taxonomy";

interface Viewport {
  t0: number;
  t1: number;
}

interface Props {
  events: HistoryEvent[];
  viewport: Viewport;
  onViewportChange: (v: Viewport) => void;
  visibleCategories: Set<string>;
  cursorYear: number | null;
  onCursorYear: (year: number) => void;
  /** currently-selected time range (drawn as a band), or null. */
  range?: { y0: number; y1: number } | null;
  /** true while the user is actively dragging the playhead (drives map animation). */
  onScrubbing?: (scrubbing: boolean) => void;
}

const MIN_WINDOW = 1e-4;

// A thin time strip for the map view: DRAG to scrub the playhead (animates the
// map's causal threads), tap to jump, scroll to pan/zoom.
export default function TimeScroller({
  events,
  viewport,
  onViewportChange,
  visibleCategories,
  cursorYear,
  onCursorYear,
  range,
  onScrubbing,
}: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const sizeRef = useRef({ w: 0, h: 0 });
  const vpRef = useRef(viewport);
  // keep the ref in sync for rAF/pointer readers (before the draw effect below)
  useEffect(() => {
    vpRef.current = viewport;
  }, [viewport]);
  // drag sweeps out a range (x0→x1); a barely-moved drag is treated as a click.
  const brush = useRef({ active: false, x0: 0, x1: 0, moved: false });
  const mouseX = useRef<number | null>(null);
  const rafRef = useRef<number | null>(null);

  const plotW = () => Math.max(1, sizeRef.current.w);
  const tToX = (t: number) => {
    const { t0, t1 } = vpRef.current;
    return ((t - t0) / (t1 - t0)) * plotW();
  };
  const xToT = (x: number) => {
    const { t0, t1 } = vpRef.current;
    return t0 + (x / plotW()) * (t1 - t0);
  };

  const clamp = (t0: number, t1: number): Viewport => {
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

  const draw = useCallback(() => {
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

    const { t0, t1 } = vpRef.current;
    const yearLeft = tToYear(t0);
    const yearRight = tToYear(t1);
    const dotY = h * 0.42;

    // ticks with collision-avoided labels
    ctx.font = "500 10px ui-sans-serif, system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "bottom";
    let lastLabelRight = -Infinity;
    for (const tk of generateTicks(yearLeft, yearRight, 7)) {
      const x = tToX(tk.t);
      if (x < 0 || x > w) continue;
      ctx.strokeStyle = tk.major ? "rgba(148,163,184,0.18)" : "rgba(148,163,184,0.08)";
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h - 15);
      ctx.stroke();
      if (tk.major) {
        const tw = ctx.measureText(tk.label).width;
        if (x - tw / 2 > lastLabelRight + 8) {
          ctx.fillStyle = "rgba(203,213,225,0.7)";
          ctx.fillText(tk.label, x, h - 3);
          lastLabelRight = x + tw / 2;
        }
      }
    }

    // event dots
    for (const e of events) {
      if (!visibleCategories.has(e.category)) continue;
      const x = tToX(yearToT(e.yearStart));
      if (x < -2 || x > w + 2) continue;
      ctx.fillStyle = (CATEGORY_MAP[e.category]?.color ?? "#94a3b8") + "cc";
      ctx.beginPath();
      ctx.arc(x, dotY, 2 + Math.min(e.importance, 5) * 0.35, 0, Math.PI * 2);
      ctx.fill();
    }

    // committed range band (set from the timeline); the scrub is shown by the cursor
    let bandX0: number | null = null;
    let bandX1: number | null = null;
    if (range) {
      bandX0 = tToX(yearToT(range.y0));
      bandX1 = tToX(yearToT(range.y1));
    }
    if (bandX0 != null && bandX1 != null && bandX1 - bandX0 >= 0) {
      const x0 = Math.max(0, bandX0);
      const x1 = Math.min(w, bandX1);
      if (x1 > 0 && x0 < w) {
        ctx.fillStyle = "rgba(56,189,248,0.16)";
        ctx.fillRect(x0, 0, x1 - x0, h - 15);
        ctx.strokeStyle = "rgba(56,189,248,0.7)";
        ctx.lineWidth = 1.5;
        for (const ex of [bandX0, bandX1]) {
          if (ex >= 0 && ex <= w) {
            ctx.beginPath();
            ctx.moveTo(ex, 0);
            ctx.lineTo(ex, h - 15);
            ctx.stroke();
          }
        }
      }
    }

    // cursor line
    if (cursorYear != null && bandX0 == null) {
      const cx = tToX(yearToT(cursorYear));
      if (cx >= 0 && cx <= w) {
        ctx.strokeStyle = "rgba(56,189,248,0.8)";
        ctx.lineWidth = 1.5;
        ctx.setLineDash([3, 3]);
        ctx.beginPath();
        ctx.moveTo(cx, 0);
        ctx.lineTo(cx, h - 15);
        ctx.stroke();
        ctx.setLineDash([]);
      }
    }

    // hover year label
    if (mouseX.current != null) {
      const mx = mouseX.current;
      ctx.strokeStyle = "rgba(148,163,184,0.3)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(mx, 0);
      ctx.lineTo(mx, h - 15);
      ctx.stroke();
      const label = formatYear(tToYear(xToT(mx)));
      ctx.font = "600 10px ui-sans-serif, system-ui, sans-serif";
      const tw = ctx.measureText(label).width + 10;
      ctx.fillStyle = "rgba(15,23,42,0.92)";
      ctx.fillRect(Math.min(Math.max(mx - tw / 2, 0), w - tw), 1, tw, 15);
      ctx.fillStyle = "#7dd3fc";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(label, Math.min(Math.max(mx, tw / 2), w - tw / 2), 9);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [events, visibleCategories, cursorYear, range]);

  const requestDraw = useCallback(() => {
    if (rafRef.current != null) return;
    rafRef.current = requestAnimationFrame(() => {
      rafRef.current = null;
      draw();
    });
  }, [draw]);

  useEffect(() => {
    requestDraw();
  }, [requestDraw, viewport]);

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
  }, [requestDraw]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const rect = canvas.getBoundingClientRect();
      const mx = e.clientX - rect.left;
      const { t0, t1 } = vpRef.current;
      const w = t1 - t0;
      if (e.ctrlKey) {
        // pinch-to-zoom (trackpad pinch arrives as ctrl+wheel)
        const factor = Math.exp(e.deltaY * 0.003);
        const anchor = xToT(mx);
        onViewportChange(
          clamp(anchor - (anchor - t0) * factor, anchor + (t1 - anchor) * factor),
        );
      } else {
        // plain scroll pans through time (use whichever axis dominates)
        const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
        const panT = (delta / plotW()) * w;
        onViewportChange(clamp(t0 + panT, t1 + panT));
      }
    };
    canvas.addEventListener("wheel", onWheel, { passive: false });
    return () => canvas.removeEventListener("wheel", onWheel);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [onViewportChange]);

  const onPointerDown = (e: React.PointerEvent) => {
    const rect = canvasRef.current!.getBoundingClientRect();
    const x = e.clientX - rect.left;
    (e.target as Element).setPointerCapture(e.pointerId);
    // drag = scrub the playhead; a plain tap (no move) just jumps there
    brush.current = { active: true, x0: x, x1: x, moved: false };
    onCursorYear(tToYear(xToT(x)));
  };
  const onPointerMove = (e: React.PointerEvent) => {
    const rect = canvasRef.current!.getBoundingClientRect();
    const x = e.clientX - rect.left;
    mouseX.current = x;
    if (brush.current.active) {
      if (!brush.current.moved && Math.abs(x - brush.current.x0) > 3) {
        brush.current.moved = true;
        onScrubbing?.(true); // decisive drag → animate the map's causal threads
      }
      if (brush.current.moved) onCursorYear(tToYear(xToT(x))); // scrub continuously
    }
    requestDraw();
  };
  const onPointerUp = () => {
    if (brush.current.moved) onScrubbing?.(false);
    brush.current = { active: false, x0: 0, x1: 0, moved: false };
    requestDraw();
  };

  return (
    <div ref={wrapRef} className="relative h-16 w-full shrink-0 border-t border-white/10 bg-slate-950/70 touch-none">
      <canvas
        ref={canvasRef}
        className="h-full w-full"
        style={{ cursor: "ew-resize" }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={() => {
          if (brush.current.moved) onScrubbing?.(false);
          brush.current = { active: false, x0: 0, x1: 0, moved: false };
        }}
        onPointerLeave={() => {
          mouseX.current = null;
          requestDraw();
        }}
      />
    </div>
  );
}
