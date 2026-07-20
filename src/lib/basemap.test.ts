import { describe, it, expect } from "vitest";
import { basemapFor, EARTH_FORMS, MODERN_COASTLINES } from "./basemap";

const win = (yearRight: number) => ({ yearLeft: yearRight - 1000, yearRight });

describe("basemapFor", () => {
  it("defaults to modern with no window", () => {
    expect(basemapFor()).toBe("modern");
  });

  it("shows a starfield (cosmos) before Earth forms", () => {
    expect(basemapFor(win(-13_600_000_000))).toBe("cosmos"); // Big Bang era
    expect(basemapFor(win(EARTH_FORMS))).toBe("cosmos"); // exactly Earth formation
  });

  it("shows deep-time (ghost) coastlines after Earth but before modern continents", () => {
    expect(basemapFor(win(-150_000_000))).toBe("deeptime"); // dinosaurs
    expect(basemapFor(win(-400_000_000))).toBe("deeptime"); // Paleozoic
  });

  it("shows the modern map for the recent few million years onward", () => {
    expect(basemapFor(win(MODERN_COASTLINES))).toBe("modern");
    expect(basemapFor(win(-300_000))).toBe("modern"); // human origins
    expect(basemapFor(win(1500))).toBe("modern");
    expect(basemapFor(win(2026))).toBe("modern");
  });
});
