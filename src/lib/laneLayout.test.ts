import { describe, it, expect } from "vitest";
import { buildRows, rowKeyForEvent, polityInWindow } from "./laneLayout";
import { LANES, type Polity, type HistoryEvent, type LaneKey } from "./taxonomy";

const pol = (over: Partial<Polity> & { id: number }): Polity => ({
  name: `P${over.id}`,
  lane: "europe",
  startYear: 0,
  endYear: null,
  parentId: null,
  successorId: null,
  ...over,
});

const ev = (over: Partial<HistoryEvent> & { id: number }): HistoryEvent => ({
  title: `E${over.id}`,
  description: "",
  yearStart: 1000,
  yearEnd: null,
  lane: "europe",
  category: "politics",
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

describe("polityInWindow", () => {
  it("includes overlapping lifespans and excludes disjoint ones", () => {
    const rome = pol({ id: 1, startYear: -509, endYear: 476 });
    expect(polityInWindow(rome, 0, 100)).toBe(true); // window inside lifespan
    expect(polityInWindow(rome, 1000, 1500)).toBe(false); // after it ended
    expect(polityInWindow(rome, -1000, -600)).toBe(false); // before it started
  });
  it("treats a null endYear as still ongoing", () => {
    const france = pol({ id: 2, startYear: 1792, endYear: null });
    expect(polityInWindow(france, 2000, 2026)).toBe(true);
  });
});

describe("buildRows", () => {
  it("returns one continent row per lane when nothing is expanded", () => {
    const rows = buildRows(new Set(), [], [], -5000, 2026);
    expect(rows).toHaveLength(LANES.length);
    expect(rows.every((r) => r.kind === "continent")).toBe(true);
  });

  it("marks lanes with polities as expandable", () => {
    const rows = buildRows(new Set(), [pol({ id: 1, lane: "europe" })], [], -5000, 2026);
    const europe = rows.find((r) => r.lane === "europe");
    const africa = rows.find((r) => r.lane === "africa");
    expect(europe?.kind === "continent" && europe.expandable).toBe(true);
    expect(africa?.kind === "continent" && africa.expandable).toBe(false);
  });

  it("expands a lane into its in-window polity sub-rows", () => {
    const polities = [
      pol({ id: 1, lane: "europe", startYear: -509, endYear: 476 }), // Rome (out of window)
      pol({ id: 2, lane: "europe", startYear: 843, endYear: null }), // France (in window)
    ];
    const rows = buildRows(new Set<LaneKey>(["europe"]), polities, [], 1000, 1600);
    const europeIdx = rows.findIndex((r) => r.lane === "europe" && r.kind === "continent");
    const sub = rows.filter((r) => r.kind === "polity");
    expect(rows[europeIdx].kind === "continent" && rows[europeIdx].expanded).toBe(true);
    expect(sub).toHaveLength(1); // only France is active in 1000-1600
    expect(sub[0].kind === "polity" && sub[0].polity.id).toBe(2);
  });

  it("hides a lane once the window has scrolled past all its events (Cosmos exempt)", () => {
    const events = [
      ev({ id: 1, lane: "earth", yearStart: -3_000_000 }), // deep-time only
      ev({ id: 2, lane: "cosmos", yearStart: 2000 }),
      ev({ id: 3, lane: "europe", yearStart: 1500 }),
    ];
    const rows = buildRows(new Set(), [], events, 0, 2026); // recorded-history window
    const laneKeys = rows.map((r) => r.lane);
    expect(laneKeys).not.toContain("earth"); // scrolled past Earth & Life
    expect(laneKeys).toContain("cosmos"); // sky keeps happening → kept
    expect(laneKeys).toContain("europe"); // overlaps the window
  });

  it("hides recent-only lanes when viewing deep time", () => {
    const events = [
      ev({ id: 1, lane: "earth", yearStart: -3_000_000 }),
      ev({ id: 2, lane: "americas", yearStart: 1500 }),
    ];
    const rows = buildRows(new Set(), [], events, -10_000_000, -1_000_000);
    const laneKeys = rows.map((r) => r.lane);
    expect(laneKeys).toContain("earth"); // in range
    expect(laneKeys).not.toContain("americas"); // all its events are in the future
  });

  it("keeps lanes that have no events at all (nothing to scroll past)", () => {
    const rows = buildRows(new Set(), [], [], 0, 2026);
    expect(rows).toHaveLength(LANES.length);
  });

  it("adds an 'other' row when a lane has events with no shown polity", () => {
    const polities = [pol({ id: 1, lane: "europe", startYear: 843, endYear: null })];
    const events = [
      ev({ id: 10, lane: "europe", polityId: 1 }),
      ev({ id: 11, lane: "europe", polityId: null }), // unattributed → 'other'
    ];
    const rows = buildRows(new Set<LaneKey>(["europe"]), polities, events, 800, 1600);
    expect(rows.some((r) => r.kind === "other" && r.lane === "europe")).toBe(true);
  });

  it("does not add an 'other' row when every event maps to a shown polity", () => {
    const polities = [pol({ id: 1, lane: "europe", startYear: 843, endYear: null })];
    const events = [ev({ id: 10, lane: "europe", polityId: 1 })];
    const rows = buildRows(new Set<LaneKey>(["europe"]), polities, events, 800, 1600);
    expect(rows.some((r) => r.kind === "other")).toBe(false);
  });
});

describe("rowKeyForEvent", () => {
  const polities = [pol({ id: 1, lane: "europe", startYear: 843, endYear: null })];

  it("routes an event to its continent row when the lane is collapsed", () => {
    const rows = buildRows(new Set(), polities, [], 800, 1600);
    const key = rowKeyForEvent(ev({ id: 10, lane: "europe", polityId: 1 }), rows);
    expect(key).toBe("lane:europe");
  });

  it("routes an event to its polity sub-row when the lane is expanded", () => {
    const events = [ev({ id: 10, lane: "europe", polityId: 1 })];
    const rows = buildRows(new Set<LaneKey>(["europe"]), polities, events, 800, 1600);
    const key = rowKeyForEvent(events[0], rows);
    expect(key).toBe("pol:1");
  });

  it("routes an unattributed event to the 'other' row in an expanded lane", () => {
    const events = [
      ev({ id: 10, lane: "europe", polityId: 1 }),
      ev({ id: 11, lane: "europe", polityId: null }),
    ];
    const rows = buildRows(new Set<LaneKey>(["europe"]), polities, events, 800, 1600);
    expect(rowKeyForEvent(events[1], rows)).toBe("other:europe");
  });
});
