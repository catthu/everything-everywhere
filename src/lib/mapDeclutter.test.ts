import { describe, it, expect } from "vitest";
import { declutterMarks } from "./mapDeclutter";

describe("declutterMarks", () => {
  it("keeps everything when marks are far apart", () => {
    const out = declutterMarks([
      { id: 1, x: 0, y: 0, priority: 3 },
      { id: 2, x: 100, y: 100, priority: 3 },
    ]);
    expect(out.get(1)).toBe(1);
    expect(out.get(2)).toBe(1);
  });

  it("the higher-priority mark wins a crowded spot", () => {
    const out = declutterMarks(
      [
        { id: 1, x: 100, y: 100, priority: 5 },
        { id: 2, x: 103, y: 100, priority: 3 }, // within minGap*0.6
      ],
      15,
    );
    expect(out.get(1)).toBe(1);
    expect(out.get(2)).toBe(0);
  });

  it("fades smoothly in the transition band", () => {
    const out = declutterMarks(
      [
        { id: 1, x: 100, y: 100, priority: 5 },
        { id: 2, x: 112, y: 100, priority: 3 }, // gap 12, between 9 (0.6*15) and 15
      ],
      15,
    );
    const a = out.get(2)!;
    expect(a).toBeGreaterThan(0);
    expect(a).toBeLessThan(1);
  });

  it("reveals a crowded mark once zoom spreads it out", () => {
    const tight = declutterMarks(
      [
        { id: 1, x: 100, y: 100, priority: 5 },
        { id: 2, x: 104, y: 100, priority: 3 },
      ],
      15,
    );
    expect(tight.get(2)).toBe(0);
    // simulate 4x zoom: same pair now 16px apart → clears the gap
    const zoomed = declutterMarks(
      [
        { id: 1, x: 400, y: 400, priority: 5 },
        { id: 2, x: 416, y: 400, priority: 3 },
      ],
      15,
    );
    expect(zoomed.get(2)).toBe(1);
  });

  it("forced marks are always visible and claim space", () => {
    const out = declutterMarks([
      { id: 1, x: 100, y: 100, priority: 5 },
      { id: 2, x: 101, y: 100, priority: 1, forced: true },
    ]);
    expect(out.get(2)).toBe(1);
  });

  it("hidden marks don't block others", () => {
    const out = declutterMarks(
      [
        { id: 1, x: 100, y: 100, priority: 5 },
        { id: 2, x: 104, y: 100, priority: 2 }, // crowded out by 1
        { id: 3, x: 130, y: 100, priority: 2 }, // near 2 but far from 1 → stays
      ],
      15,
    );
    expect(out.get(2)).toBe(0);
    expect(out.get(3)).toBe(1);
  });
});
