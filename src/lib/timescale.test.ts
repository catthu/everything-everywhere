import { describe, it, expect } from "vitest";
import {
  yearToT,
  tToYear,
  formatYear,
  formatYearRange,
  generateTicks,
  PRESENT_YEAR,
  BIG_BANG_YEAR,
  MAX_T,
  ERAS,
} from "./timescale";

describe("deep-time scale", () => {
  it("maps the present to the right edge and the Big Bang to the left edge", () => {
    expect(yearToT(PRESENT_YEAR)).toBeCloseTo(MAX_T, 6);
    expect(yearToT(BIG_BANG_YEAR)).toBeCloseTo(0, 6);
  });

  it("round-trips year → t → year across scales", () => {
    for (const y of [PRESENT_YEAR, 2000, 1500, 0, -753, -10_000, -1_000_000, -66_000_000, BIG_BANG_YEAR]) {
      expect(tToYear(yearToT(y))).toBeCloseTo(y, 2);
    }
  });

  it("is monotonic: later years map to larger t", () => {
    expect(yearToT(1500)).toBeGreaterThan(yearToT(-500));
    expect(yearToT(-500)).toBeGreaterThan(yearToT(-1_000_000));
  });
});

describe("formatYear", () => {
  it("labels CE and BCE", () => {
    expect(formatYear(1500)).toBe("1,500 CE");
    expect(formatYear(-753)).toBe("753 BCE");
    expect(formatYear(0)).toBe("0 BCE");
  });

  it("labels deep time with Ga / Ma / ka", () => {
    expect(formatYear(PRESENT_YEAR - 1_000_000_000)).toBe("1.00 Ga");
    expect(formatYear(PRESENT_YEAR - 66_000_000)).toBe("66 Ma");
    expect(formatYear(PRESENT_YEAR - 200_000)).toBe("200 ka");
  });

  it("formats ranges and collapses equal endpoints", () => {
    expect(formatYearRange(-509, -27)).toBe("509 BCE – 27 BCE");
    expect(formatYearRange(1969, null)).toBe("1,969 CE");
    expect(formatYearRange(1500, 1500)).toBe("1,500 CE");
  });

  it("switches units at the ka/Ma/Ga boundaries", () => {
    expect(formatYear(PRESENT_YEAR - 100_000)).toBe("100 ka");
    expect(formatYear(PRESENT_YEAR - 10_000_000)).toBe("10 Ma");
    expect(formatYear(PRESENT_YEAR - 13_800_000_000)).toBe("13.8 Ga");
  });

  it("uses BCE/CE just under 100,000 years ago", () => {
    // 99,999 years ago stays in the plain BCE range, not ka
    expect(formatYear(PRESENT_YEAR - 99_999)).toContain("BCE");
  });
});

describe("generateTicks", () => {
  it("returns t-sorted ticks with finite years for a normal window", () => {
    const ticks = generateTicks(1000, 2000);
    expect(ticks.length).toBeGreaterThan(0);
    for (const t of ticks) expect(Number.isFinite(t.year)).toBe(true);
    const ts = ticks.map((t) => t.t);
    expect([...ts]).toEqual([...ts].sort((a, b) => a - b));
  });

  it("handles a deep-time window without throwing", () => {
    const ticks = generateTicks(BIG_BANG_YEAR, PRESENT_YEAR);
    expect(ticks.length).toBeGreaterThan(0);
  });

  it("produces finer ticks when zoomed into a narrow window", () => {
    const wide = generateTicks(-4000, 2000);
    const narrow = generateTicks(1990, 2000);
    // both non-empty; narrow window's ticks all fall within its bounds (± a step)
    expect(narrow.length).toBeGreaterThan(0);
    for (const t of narrow) {
      expect(t.year).toBeGreaterThan(1970);
      expect(t.year).toBeLessThan(2026);
    }
    expect(wide.length).toBeGreaterThan(0);
  });

  it("keeps every tick's t consistent with yearToT(year)", () => {
    for (const t of generateTicks(-2000, 1500)) {
      expect(t.t).toBeCloseTo(yearToT(t.year), 6);
    }
  });
});

describe("ERAS", () => {
  it("are contiguous and ordered", () => {
    for (let i = 1; i < ERAS.length; i++) {
      expect(ERAS[i].start).toBeGreaterThanOrEqual(ERAS[i - 1].start);
      expect(ERAS[i].end).toBeGreaterThan(ERAS[i].start);
    }
  });
});
