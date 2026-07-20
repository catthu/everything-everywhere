import { describe, it, expect } from "vitest";
import { dot, rankBySimilarity } from "./similarity";

describe("dot", () => {
  it("computes the dot product", () => {
    expect(dot([1, 0], [0.5, 0.5])).toBeCloseTo(0.5);
    expect(dot([0, 1], [1, 0])).toBe(0);
  });
});

describe("rankBySimilarity", () => {
  const entries = [
    { title: "close", vec: [0.99, 0.14] },
    { title: "closer", vec: [1, 0] },
    { title: "orthogonal", vec: [0, 1] },
    { title: "borderline", vec: [0.41, 0.91] },
  ];

  it("filters below the threshold and sorts best-first", () => {
    const out = rankBySimilarity([1, 0], entries, { threshold: 0.4, topK: 10 });
    expect(out.map((s) => s.title)).toEqual(["closer", "close", "borderline"]);
  });

  it("caps at topK", () => {
    const out = rankBySimilarity([1, 0], entries, { threshold: 0, topK: 2 });
    expect(out).toHaveLength(2);
    expect(out[0].title).toBe("closer");
  });
});
