import { describe, it, expect } from "vitest";
import { searchEventIds, expandWithParents } from "./searchEvents";
import { makeEvent } from "@/test/fixtures";

const events = [
  makeEvent({ id: 1, title: "Fall of Rome", description: "The Western empire ends." }),
  makeEvent({ id: 2, title: "Printing Press", description: "Movable type in Mainz." }),
  makeEvent({ id: 3, title: "Roman Republic", description: "Res publica romana." }),
];

describe("searchEventIds", () => {
  it("returns null for queries under 2 characters (no search active)", () => {
    expect(searchEventIds(events, "", false)).toBeNull();
    expect(searchEventIds(events, "r", false)).toBeNull();
    expect(searchEventIds(events, "  ", false)).toBeNull();
  });

  it("matches titles case-insensitively", () => {
    expect(searchEventIds(events, "ROME", false)).toEqual(new Set([1]));
    expect(searchEventIds(events, "rom", false)).toEqual(new Set([1, 3]));
  });

  it("only searches descriptions when asked", () => {
    expect(searchEventIds(events, "mainz", false)).toEqual(new Set());
    expect(searchEventIds(events, "mainz", true)).toEqual(new Set([2]));
  });

  it("returns an empty set (not null) when nothing matches", () => {
    expect(searchEventIds(events, "atlantis", true)).toEqual(new Set());
  });
});

describe("expandWithParents", () => {
  const tree = [
    makeEvent({ id: 10, title: "WWII" }),
    makeEvent({ id: 11, title: "D-Day", parentId: 10 }),
    makeEvent({ id: 12, title: "Omaha Beach", parentId: 11 }),
    makeEvent({ id: 20, title: "Unrelated" }),
  ];

  it("adds every ancestor of a matched child", () => {
    expect(expandWithParents(new Set([12]), tree)).toEqual(new Set([12, 11, 10]));
  });

  it("leaves parentless matches untouched", () => {
    expect(expandWithParents(new Set([20]), tree)).toEqual(new Set([20]));
  });

  it("tolerates a dangling parentId", () => {
    const orphan = makeEvent({ id: 30, parentId: 999 });
    expect(expandWithParents(new Set([30]), [orphan])).toEqual(new Set([30, 999]));
  });
});
