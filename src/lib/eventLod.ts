import type { HistoryEvent } from "./taxonomy";

// Level-of-detail (semantic zoom): a composite event's children reveal as its
// span grows wide enough on screen, like clusters opening in a map.

// Pixel width of a parent's span at which its children start / finish appearing.
export const OPEN_START_PX = 90; // below this: closed (just the composite)
export const OPEN_FULL_PX = 170; // above this: fully open (children solid)

function smoothstep(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return c * c * (3 - 2 * c);
}

/** Smoothstep 0→1 as parent pixel-width goes OPEN_START_PX → OPEN_FULL_PX. */
export function openness(spanPx: number): number {
  return smoothstep((spanPx - OPEN_START_PX) / (OPEN_FULL_PX - OPEN_START_PX));
}

// Generality tiers (Google-Maps-style label density): every leaf event carries an
// importance 1–5, and the less general it is the more you must zoom in before it
// appears. `zoom` is how many times narrower the visible window is than the full
// deep-time span (1 = fully zoomed out / "Everything", 2 = half the span, …), so
// it's independent of monitor width. Each tier fades in over a [start, full] range.
export const TIER_REVEAL_ZOOM: Record<4 | 3, [number, number]> = {
  4: [1.3, 2.5], // importance-4 events fade in just off the Everything view
  3: [2.5, 5.0], // importance ≤3 (incl. the default) reveal within ~2 more steps
};

/** Alpha in [0,1] for a leaf of the given importance at the current zoom. */
export function tierAlpha(importance: number, zoom: number): number {
  if (importance >= 5) return 1; // tier 5 is always on — the big picture
  const [start, full] = importance >= 4 ? TIER_REVEAL_ZOOM[4] : TIER_REVEAL_ZOOM[3];
  return smoothstep((zoom - start) / (full - start));
}

// ── density-based decluttering (continuous zoom levels) ──
// Within one lane row, events compete for horizontal space: higher-importance
// events claim their spot first, and everything else fades in only when the
// zoom has opened enough room. Like map labels, this adapts to LOCAL density —
// a packed 19th-century Europe thins out while a sparse lane shows everything.

export interface DeclutterItem {
  id: number;
  x: number; // pixel position of the event's dot in the row
  importance: number; // higher wins space first (fractional boosts allowed)
  force?: boolean; // selected/hovered/story/search — always fully visible
}

/**
 * Alpha per event id in [0,1]: 1 when the event has ≥ minGap px to every
 * higher-priority visible neighbour, fading to 0 as the gap closes to minGap/2.
 * Forced items are always 1 and always claim their space.
 */
export function declutter(items: DeclutterItem[], minGap = 15): Map<number, number> {
  const out = new Map<number, number>();
  const blockers: number[] = [];
  const order = [...items].sort(
    (a, b) =>
      Number(b.force ?? false) - Number(a.force ?? false) ||
      b.importance - a.importance ||
      a.x - b.x,
  );
  for (const it of order) {
    let d = Infinity;
    for (const bx of blockers) d = Math.min(d, Math.abs(it.x - bx));
    const a = it.force ? 1 : smoothstep((d - minGap * 0.5) / (minGap * 0.5));
    out.set(it.id, a);
    if (a > 0.6) blockers.push(it.x); // only solidly-visible events block others
  }
  return out;
}

export interface LodInput {
  events: HistoryEvent[];
  /** pixel span of an event given its start/end years (end falls back to start). */
  pxSpan: (e: HistoryEvent) => number;
  /**
   * How many times narrower the visible window is than the full deep-time span
   * (1 = fully zoomed out). Drives generality tiers. Omitted → treat as fully
   * zoomed in (every tier visible), which keeps callers/tests that don't zoom simple.
   */
  zoom?: number;
  /** events that must always render regardless of LOD (selected/hovered/story). */
  forceVisible?: Set<number>;
}

export interface LodResult {
  /** event id → render alpha in [0,1]; absent means "don't draw". */
  alpha: Map<number, number>;
  /** composite id → how open it is (0 closed … 1 fully open). */
  open: Map<number, number>;
  /** composite id → number of direct children (for the ⊕ badge). */
  childCount: Map<number, number>;
}

/**
 * Decide which events draw and at what opacity for the current zoom.
 *
 * Rules:
 *  - A composite (has children) draws at full alpha when closed; as it opens it
 *    stays visible (it becomes a band) — openness is reported separately. It's the
 *    "general" umbrella, so it ignores generality tiers.
 *  - A child draws with alpha = its parent's openness (fades in as parent opens);
 *    if its parent is fully closed the child is hidden. A child whose parent is
 *    itself hidden/absent is treated as a top-level leaf.
 *  - An ordinary leaf draws with alpha = its generality tier for the current zoom:
 *    tier-5 always, lower tiers fade in as you zoom (see tierAlpha). Below ~0.02
 *    it's dropped entirely so it frees up label room.
 *  - forceVisible ids always draw at full alpha.
 */
export function computeLod({ events, pxSpan, zoom, forceVisible }: LodInput): LodResult {
  const byId = new Map(events.map((e) => [e.id, e]));
  const childCount = new Map<number, number>();
  for (const e of events) {
    if (e.parentId != null && byId.has(e.parentId)) {
      childCount.set(e.parentId, (childCount.get(e.parentId) ?? 0) + 1);
    }
  }

  // openness per composite, from its on-screen span
  const open = new Map<number, number>();
  for (const [pid] of childCount) {
    const p = byId.get(pid)!;
    open.set(pid, openness(pxSpan(p)));
  }

  const alpha = new Map<number, number>();
  for (const e of events) {
    if (forceVisible?.has(e.id)) {
      alpha.set(e.id, 1);
      continue;
    }
    const isComposite = childCount.has(e.id);
    const parent = e.parentId != null ? byId.get(e.parentId) : undefined;
    const parentIsComposite = parent && childCount.has(parent.id);

    if (isComposite) {
      alpha.set(e.id, 1); // composite always draws (dot when closed, band when open)
    } else if (parentIsComposite) {
      const o = open.get(parent!.id) ?? 0;
      if (o > 0.02) alpha.set(e.id, o); // child fades in with the parent
    } else {
      // ordinary leaf (or child of a missing parent): reveal by generality tier
      const a = zoom == null ? 1 : tierAlpha(e.importance, zoom);
      if (a > 0.02) alpha.set(e.id, a);
    }
  }

  return { alpha, open, childCount };
}
