import { describe, it, expect } from "vitest";
import {
  paperLookback,
  selectPaperEvents,
  buildPaperPrompt,
  validateIssue,
  composeFallbackIssue,
} from "./paper";
import type { HistoryEvent, Connection } from "./taxonomy";

const ev = (o: Partial<HistoryEvent> & { id: number; yearStart: number }): HistoryEvent => ({
  title: `Event ${o.id}`,
  description: "Something happened.",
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
  ...o,
});

const conn = (id: number, fromId: number, toId: number): Connection => ({
  id,
  fromId,
  toId,
  kind: "cause",
  label: "led to",
});

describe("paperLookback", () => {
  it("is era-appropriate: small near the present, huge in deep time", () => {
    expect(paperLookback(2000)).toBeLessThan(paperLookback(1000));
    expect(paperLookback(1000)).toBeLessThan(paperLookback(-66000000));
  });
});

describe("selectPaperEvents", () => {
  it("never includes the future", () => {
    const events = [ev({ id: 1, yearStart: 1490 }), ev({ id: 2, yearStart: 1505 })];
    const ctx = selectPaperEvents(events, [], 1500);
    expect(ctx.events.map((e) => e.id)).toEqual([1]);
  });

  it("keeps long spans that are still ongoing at the issue date", () => {
    const events = [ev({ id: 1, yearStart: 1337, yearEnd: 1453 })]; // Hundred Years' War
    const ctx = selectPaperEvents(events, [], 1400);
    expect(ctx.events.map((e) => e.id)).toEqual([1]);
  });

  it("drops events far outside the era lookback", () => {
    const events = [ev({ id: 1, yearStart: 800 }), ev({ id: 2, yearStart: 1495 })];
    const ctx = selectPaperEvents(events, [], 1500);
    expect(ctx.events.map((e) => e.id)).toEqual([2]);
  });

  it("ranks recent+important above old+important and caps the list", () => {
    const events = Array.from({ length: 20 }, (_, i) =>
      ev({ id: i + 1, yearStart: 1500 - i * 3, importance: i === 0 ? 2 : 3 }),
    );
    const ctx = selectPaperEvents(events, [], 1500, 5);
    expect(ctx.events.length).toBe(5);
  });

  it("keeps only connections among selected events", () => {
    const events = [ev({ id: 1, yearStart: 1495 }), ev({ id: 2, yearStart: 1498 })];
    const cs = [conn(1, 1, 2), conn(2, 1, 999)];
    const ctx = selectPaperEvents(events, cs, 1500);
    expect(ctx.connections.map((c) => c.id)).toEqual([1]);
  });
});

describe("buildPaperPrompt", () => {
  it("includes the issue date, events, and the knowledge-cutoff rule", () => {
    const ctx = selectPaperEvents([ev({ id: 1, yearStart: 1495 })], [], 1500);
    const [system, user] = buildPaperPrompt(ctx);
    expect(system).toMatch(/knowledge cutoff is the issue date/i);
    expect(user).toContain("1,500 CE");
    expect(user).toContain("Event 1");
  });
});

describe("validateIssue", () => {
  it("accepts a well-formed issue and fills defaults", () => {
    const issue = validateIssue({
      lead: { title: "Big News", body: ["It happened."] },
      whatsNews: { business: ["Trade up."], world: ["War down."] },
    });
    expect(issue).not.toBeNull();
    expect(issue!.masthead).toBe("The World Street Journal.");
    expect(issue!.lead.title).toBe("Big News");
  });

  it("rejects an issue without a lead", () => {
    expect(validateIssue({ whatsNews: { business: [], world: [] } })).toBeNull();
    expect(validateIssue(null)).toBeNull();
    expect(validateIssue("nope")).toBeNull();
  });

  it("drops non-string briefs instead of failing", () => {
    const issue = validateIssue({
      lead: { title: "T", body: ["b"] },
      whatsNews: { business: ["ok", 42, null], world: [] },
    });
    expect(issue!.whatsNews.business).toEqual(["ok"]);
  });
});

describe("composeFallbackIssue", () => {
  it("builds a printable issue with the top event as the lead", () => {
    const events = [
      ev({ id: 1, yearStart: 1497, importance: 5, title: "Huge Thing" }),
      ev({ id: 2, yearStart: 1498, importance: 2, category: "economy" }),
    ];
    const ctx = selectPaperEvents(events, [conn(1, 1, 2)], 1500);
    const issue = composeFallbackIssue(ctx);
    expect(issue.lead.title).toBe("Huge Thing");
    expect(issue.whatsNews.business.length).toBeGreaterThan(0);
    expect(issue.outlook).toBeDefined();
    expect(issue.price).toBeTruthy();
  });
});
