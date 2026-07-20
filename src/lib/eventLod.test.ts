import { describe, it, expect } from "vitest";
import { computeLod, openness, tierAlpha, declutter, OPEN_START_PX, OPEN_FULL_PX } from "./eventLod";
import type { HistoryEvent } from "./taxonomy";

const ev = (over: Partial<HistoryEvent> & { id: number }): HistoryEvent => ({
  title: `E${over.id}`,
  description: "",
  yearStart: 1900,
  yearEnd: null,
  lane: "europe",
  category: "war",
  lat: null,
  lng: null,
  importance: 3,
  imageUrl: null,
  sourceUrl: null,
  polityId: null,
  sources: [],
  parentId: null,
  regions: [],
  ...over,
});

describe("openness", () => {
  it("is 0 below the start width and 1 above the full width", () => {
    expect(openness(OPEN_START_PX - 10)).toBe(0);
    expect(openness(OPEN_FULL_PX + 50)).toBe(1);
  });
  it("rises monotonically in between", () => {
    const mid = openness((OPEN_START_PX + OPEN_FULL_PX) / 2);
    expect(mid).toBeGreaterThan(0);
    expect(mid).toBeLessThan(1);
  });
});

describe("computeLod", () => {
  const parent = ev({ id: 1, title: "WWII" });
  const kids = [ev({ id: 2, parentId: 1 }), ev({ id: 3, parentId: 1 })];
  const leaf = ev({ id: 9 });
  const events = [parent, ...kids, leaf];

  it("hides children while the parent is closed (narrow)", () => {
    const { alpha, childCount } = computeLod({ events, pxSpan: () => 10 });
    expect(childCount.get(1)).toBe(2);
    expect(alpha.get(1)).toBe(1); // composite always visible
    expect(alpha.has(2)).toBe(false); // child hidden
    expect(alpha.has(3)).toBe(false);
    expect(alpha.get(9)).toBe(1); // ordinary leaf unaffected
  });

  it("reveals children (fully) once the parent is wide", () => {
    const { alpha, open } = computeLod({ events, pxSpan: () => OPEN_FULL_PX + 20 });
    expect(open.get(1)).toBe(1);
    expect(alpha.get(2)).toBe(1);
    expect(alpha.get(3)).toBe(1);
  });

  it("fades children in partially at intermediate zoom", () => {
    const mid = (OPEN_START_PX + OPEN_FULL_PX) / 2;
    const { alpha } = computeLod({ events, pxSpan: () => mid });
    const a = alpha.get(2)!;
    expect(a).toBeGreaterThan(0);
    expect(a).toBeLessThan(1);
  });

  it("always shows force-visible events even when closed", () => {
    const { alpha } = computeLod({
      events,
      pxSpan: () => 5,
      forceVisible: new Set([2]),
    });
    expect(alpha.get(2)).toBe(1); // child forced on (e.g. selected / in a story)
  });

  it("treats a child of a missing parent as a top-level leaf", () => {
    const orphan = ev({ id: 5, parentId: 999 });
    const { alpha } = computeLod({ events: [orphan], pxSpan: () => 5 });
    expect(alpha.get(5)).toBe(1);
  });
});

describe("tierAlpha (generality tiers)", () => {
  it("keeps tier-5 events fully visible at every zoom", () => {
    expect(tierAlpha(5, 1)).toBe(1); // Everything view
    expect(tierAlpha(5, 20)).toBe(1);
  });
  it("hides lower tiers at the fully-zoomed-out view", () => {
    expect(tierAlpha(4, 1)).toBe(0);
    expect(tierAlpha(3, 1)).toBe(0);
  });
  it("reveals tier 4 before tier 3 as you zoom in", () => {
    const z = 2; // a modest zoom-in
    expect(tierAlpha(4, z)).toBeGreaterThan(tierAlpha(3, z));
  });
  it("reveals every tier once sufficiently zoomed in", () => {
    expect(tierAlpha(4, 8)).toBe(1);
    expect(tierAlpha(3, 8)).toBe(1);
  });
});

describe("computeLod with generality tiers", () => {
  it("shows only the top tier at the Everything view, more as you zoom", () => {
    const big = ev({ id: 1, importance: 5 });
    const mid = ev({ id: 2, importance: 4 });
    const small = ev({ id: 3, importance: 3 });
    const events = [big, mid, small];

    const out = computeLod({ events, pxSpan: () => 0, zoom: 1 });
    expect(out.alpha.get(1)).toBe(1); // marquee event stays
    expect(out.alpha.has(2)).toBe(false); // tier-4 hidden when zoomed out
    expect(out.alpha.has(3)).toBe(false); // tier-3 hidden too

    const zoomed = computeLod({ events, pxSpan: () => 0, zoom: 8 });
    expect(zoomed.alpha.get(2)).toBe(1); // all revealed once zoomed in
    expect(zoomed.alpha.get(3)).toBe(1);
  });

  it("keeps a force-visible low-tier event on even when zoomed out", () => {
    const small = ev({ id: 3, importance: 3 });
    const { alpha } = computeLod({
      events: [small],
      pxSpan: () => 0,
      zoom: 1,
      forceVisible: new Set([3]),
    });
    expect(alpha.get(3)).toBe(1);
  });
});

describe("declutter (density LOD)", () => {
  it("keeps everything when there's room", () => {
    const out = declutter([
      { id: 1, x: 0, importance: 3 },
      { id: 2, x: 100, importance: 3 },
    ]);
    expect(out.get(1)).toBe(1);
    expect(out.get(2)).toBe(1);
  });

  it("the higher-importance event wins a crowded spot", () => {
    const out = declutter([
      { id: 1, x: 100, importance: 5 },
      { id: 2, x: 103, importance: 3 },
    ]);
    expect(out.get(1)).toBe(1);
    expect(out.get(2)).toBe(0); // within minGap/2 of a visible blocker
  });

  it("fades smoothly as the gap closes", () => {
    const out = declutter(
      [
        { id: 1, x: 100, importance: 5 },
        { id: 2, x: 111, importance: 3 }, // between minGap/2 (7.5) and minGap (15)
      ],
      15,
    );
    const a = out.get(2)!;
    expect(a).toBeGreaterThan(0);
    expect(a).toBeLessThan(1);
  });

  it("forced events are always fully visible and claim their space", () => {
    const out = declutter([
      { id: 1, x: 100, importance: 5 },
      { id: 2, x: 101, importance: 1, force: true },
    ]);
    expect(out.get(2)).toBe(1);
  });

  it("hidden events don't block others", () => {
    // 2 is crowded out by 1; 3 sits near 2 but far from 1 → 3 stays visible
    const out = declutter([
      { id: 1, x: 100, importance: 5 },
      { id: 2, x: 104, importance: 2 },
      { id: 3, x: 120, importance: 2 },
    ]);
    expect(out.get(2)).toBe(0);
    expect(out.get(3)).toBe(1);
  });
});
