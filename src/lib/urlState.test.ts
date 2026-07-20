import { describe, it, expect } from "vitest";
import { encodeState, decodeState, type UrlState } from "./urlState";
import { CATEGORIES } from "./taxonomy";

const ALL = CATEGORIES.map((c) => c.key);

const full: UrlState = {
  t0: 1.2345,
  t1: 8.6789,
  cursorYear: 1500,
  view: "map",
  categories: ALL,
  showConnections: false,
  selectedId: 42,
  storyId: 7,
};

describe("urlState", () => {
  it("round-trips a full state", () => {
    const decoded = decodeState("#" + encodeState(full));
    expect(decoded.t0).toBeCloseTo(1.2345, 4);
    expect(decoded.t1).toBeCloseTo(8.6789, 4);
    expect(decoded.cursorYear).toBe(1500);
    expect(decoded.view).toBe("map");
    expect(decoded.showConnections).toBe(false);
    expect(decoded.selectedId).toBe(42);
    expect(decoded.storyId).toBe(7);
  });

  it("encodes and restores an active story", () => {
    expect(encodeState(full)).toContain("st=7");
    expect(decodeState("#st=3").storyId).toBe(3);
    expect(decodeState("#t0=0&t1=5").storyId).toBeUndefined();
  });

  it("omits categories when all are visible (keeps URLs short)", () => {
    const hash = encodeState(full);
    expect(hash).not.toContain("cats=");
    // decode leaves categories undefined → caller keeps its default (all)
    expect(decodeState("#" + hash).categories).toBeUndefined();
  });

  it("records and restores a category subset", () => {
    const hash = encodeState({ ...full, categories: ["war", "science"] });
    expect(hash).toContain("cats=war%2Cscience");
    expect(decodeState("#" + hash).categories).toEqual(["war", "science"]);
  });

  it("drops unknown category keys on decode", () => {
    const decoded = decodeState("#cats=war,notreal,science");
    expect(decoded.categories).toEqual(["war", "science"]);
  });

  it("ignores a malformed viewport", () => {
    const decoded = decodeState("#t0=abc&t1=5");
    expect(decoded.t0).toBeUndefined();
    expect(decoded.t1).toBeUndefined();
  });

  it("ignores an inverted viewport (t1 <= t0)", () => {
    expect(decodeState("#t0=9&t1=1").t0).toBeUndefined();
  });

  it("returns an empty object for an empty hash", () => {
    expect(decodeState("")).toEqual({});
    expect(decodeState("#")).toEqual({});
  });

  it("omits optional fields at their defaults", () => {
    const hash = encodeState({
      t0: 0,
      t1: 5,
      cursorYear: null,
      view: "timeline",
      categories: ALL,
      showConnections: true,
      selectedId: null,
      storyId: null,
    });
    expect(hash).not.toContain("c=");
    expect(hash).not.toContain("v=");
    expect(hash).not.toContain("th=");
    expect(hash).not.toContain("sel=");
    expect(hash).not.toContain("st=");
    const d = decodeState("#" + hash);
    expect(d.cursorYear).toBeUndefined();
    expect(d.view).toBeUndefined();
    expect(d.selectedId).toBeUndefined();
    expect(d.showConnections).toBeUndefined();
  });

  it("preserves a cursorYear of 0 (BCE/CE boundary)", () => {
    const hash = encodeState({ ...full, cursorYear: 0 });
    expect(decodeState("#" + hash).cursorYear).toBe(0);
  });

  it("rounds world coordinates to four decimals", () => {
    const hash = encodeState({ ...full, t0: 1.234567, t1: 8.111111 });
    expect(hash).toContain("t0=1.2346");
    expect(hash).toContain("t1=8.1111");
  });

  it("ignores an empty category list on encode edge (all hidden still records)", () => {
    const hash = encodeState({ ...full, categories: [] });
    expect(hash).toContain("cats=");
    expect(decodeState("#" + hash).categories).toEqual([]);
  });
});
