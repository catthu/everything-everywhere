import { describe, it, expect } from "vitest";
import {
  LANES,
  LANE_MAP,
  CATEGORIES,
  CATEGORY_MAP,
  CONNECTION_KINDS,
  CONNECTION_KIND_MAP,
} from "./taxonomy";

const isHex = (s: string) => /^#[0-9a-fA-F]{6}$/.test(s);

describe("taxonomy invariants", () => {
  it("has unique lane keys, each resolvable via LANE_MAP", () => {
    const keys = LANES.map((l) => l.key);
    expect(new Set(keys).size).toBe(keys.length);
    for (const l of LANES) {
      expect(LANE_MAP[l.key]).toBe(l);
      expect(l.label.length).toBeGreaterThan(0);
    }
  });

  it("has unique category keys with hex colors, resolvable via CATEGORY_MAP", () => {
    const keys = CATEGORIES.map((c) => c.key);
    expect(new Set(keys).size).toBe(keys.length);
    for (const c of CATEGORIES) {
      expect(CATEGORY_MAP[c.key]).toBe(c);
      expect(isHex(c.color)).toBe(true);
    }
  });

  it("has unique connection kinds with hex colors, resolvable via CONNECTION_KIND_MAP", () => {
    const keys = CONNECTION_KINDS.map((k) => k.key);
    expect(new Set(keys).size).toBe(keys.length);
    for (const k of CONNECTION_KINDS) {
      expect(CONNECTION_KIND_MAP[k.key]).toBe(k);
      expect(isHex(k.color)).toBe(true);
    }
  });
});
