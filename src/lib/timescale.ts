// Deep-time scale: maps a Gregorian year onto a world coordinate `t` using a
// logarithmic "years ago" transform, so 13.8 billion years and the last decade
// both get usable space on one axis. Present sits at the right (max t), the Big
// Bang at the left (t = 0).

export const PRESENT_YEAR = 2026;
export const BIG_BANG_YEAR = -13_800_000_000;

// Largest "years ago" value = the age of the universe. MAX_T is its log.
const YA_MAX = PRESENT_YEAR - BIG_BANG_YEAR;
export const MAX_T = Math.log10(YA_MAX + 1);
export const MIN_T = 0;

/**
 * The era-appropriate "around this moment" half-window: a fixed fraction of how
 * long ago the moment is (constant in the log-time scale, so it feels the same at
 * every zoom). Recent → a handful of years; ~1500 → a couple of decades; deep
 * prehistory → millennia. Shared by the year-slice list and the map so both show
 * the same set of events. Small floor keeps the modern era tight.
 */
export function proximityWindow(year: number): number {
  const ya = Math.abs(PRESENT_YEAR - year);
  return Math.max(5, ya * 0.05);
}

/** Gregorian year -> world coordinate t in [0, MAX_T]. */
export function yearToT(year: number): number {
  const ya = PRESENT_YEAR - year; // years ago (>= 0 for the past)
  return MAX_T - Math.log10(Math.max(ya, 0) + 1);
}

/** World coordinate t -> Gregorian year. */
export function tToYear(t: number): number {
  const ya = Math.pow(10, MAX_T - t) - 1;
  return PRESENT_YEAR - ya;
}

/** Human-readable year label. Handles deep time (Ga/Ma/ka) and BCE/CE. */
export function formatYear(year: number): string {
  const ya = PRESENT_YEAR - year;
  if (ya >= 1e9) return `${(ya / 1e9).toFixed(ya / 1e9 >= 10 ? 1 : 2)} Ga`;
  if (ya >= 1e6) return `${(ya / 1e6).toFixed(ya / 1e6 >= 10 ? 0 : 1)} Ma`;
  if (ya >= 100_000) return `${Math.round(ya / 1000)} ka`;
  const rounded = Math.round(year);
  if (rounded <= 0) return `${Math.abs(rounded).toLocaleString()} BCE`;
  return `${rounded.toLocaleString()} CE`;
}

/** Short label for a range, e.g. "1206–1368 CE" or "3.8 Ga". */
export function formatYearRange(start: number, end: number | null): string {
  if (end == null || Math.round(end) === Math.round(start)) return formatYear(start);
  return `${formatYear(start)} – ${formatYear(end)}`;
}

export interface Tick {
  year: number;
  t: number;
  label: string;
  major: boolean;
}

/**
 * Generate ticks for a visible year window. Works in log "years ago" space so
 * ticks stay dense where zoomed in and sparse across deep time. `targetCount`
 * is the rough number of major ticks desired across the viewport.
 */
export function generateTicks(
  yearLeft: number,
  yearRight: number,
  targetCount = 8,
): Tick[] {
  const yaHigh = Math.max(PRESENT_YEAR - yearLeft, 0); // older edge (larger)
  const yaLow = Math.max(PRESENT_YEAR - yearRight, 0); // newer edge (smaller)

  const ticks: Tick[] = [];
  const seen = new Set<number>();

  const push = (ya: number, major: boolean) => {
    const year = PRESENT_YEAR - ya;
    const key = Math.round(year * 1000);
    if (seen.has(key)) return;
    seen.add(key);
    ticks.push({ year, t: yearToT(year), label: formatYear(year), major });
  };

  // Always anchor "now".
  if (yaLow <= 5 && yaHigh >= 0) push(0, true);

  const logSpan = Math.log10(yaHigh + 1) - Math.log10(yaLow + 1);

  if (logSpan > 1.2) {
    // Wide view: one decade of "years ago" per band, 1/2/5 subdivisions.
    const decLow = Math.floor(Math.log10(Math.max(yaLow, 1)));
    const decHigh = Math.ceil(Math.log10(Math.max(yaHigh, 10)));
    for (let d = decLow; d <= decHigh; d++) {
      const base = Math.pow(10, d);
      for (const m of [1, 2, 5]) {
        const ya = m * base;
        if (ya >= yaLow * 0.5 && ya <= yaHigh * 1.5) push(ya, m === 1);
      }
    }
  } else {
    // Zoomed in: linear "nice" steps in round Gregorian years (e.g. 3200 BCE).
    const span = Math.abs(yearRight - yearLeft) || 1;
    const raw = span / targetCount;
    const mag = Math.pow(10, Math.floor(Math.log10(raw)));
    const norm = raw / mag;
    const step = (norm >= 5 ? 5 : norm >= 2 ? 2 : 1) * mag;
    const first = Math.floor(yearLeft / step) * step;
    for (let y = first; y <= yearRight + step; y += step) {
      const ya = PRESENT_YEAR - y;
      if (ya < 0) continue; // skip the future
      push(ya, true);
    }
  }

  return ticks.sort((a, b) => a.t - b.t);
}

/**
 * Named eras painted as faint background bands. Years are Gregorian
 * (negative = BCE / years-before-present).
 */
export interface Era {
  label: string;
  start: number;
  end: number;
  tint: string;
}

export const ERAS: Era[] = [
  { label: "Hadean", start: BIG_BANG_YEAR, end: -4_000_000_000, tint: "rgba(120,80,200,0.10)" },
  { label: "Archean", start: -4_000_000_000, end: -2_500_000_000, tint: "rgba(80,120,200,0.08)" },
  { label: "Proterozoic", start: -2_500_000_000, end: -541_000_000, tint: "rgba(60,150,180,0.08)" },
  { label: "Paleozoic", start: -541_000_000, end: -252_000_000, tint: "rgba(60,170,140,0.09)" },
  { label: "Mesozoic", start: -252_000_000, end: -66_000_000, tint: "rgba(90,180,90,0.09)" },
  { label: "Cenozoic", start: -66_000_000, end: -10_000, tint: "rgba(150,170,70,0.09)" },
  // Human history, finer-grained. These are a sliver at full zoom and reveal
  // themselves (label shown once wide enough) as you zoom toward recent times.
  { label: "Prehistory", start: -10_000, end: -3000, tint: "rgba(180,140,70,0.10)" },
  { label: "Ancient", start: -3000, end: -800, tint: "rgba(195,130,65,0.10)" },
  { label: "Classical Antiquity", start: -800, end: 500, tint: "rgba(200,120,70,0.10)" },
  { label: "Middle Ages", start: 500, end: 1400, tint: "rgba(150,100,90,0.10)" },
  { label: "Renaissance", start: 1400, end: 1600, tint: "rgba(160,110,120,0.11)" },
  { label: "Early Modern", start: 1600, end: 1800, tint: "rgba(120,110,150,0.10)" },
  { label: "Industrial Age", start: 1800, end: 1914, tint: "rgba(110,120,150,0.11)" },
  { label: "Modern", start: 1914, end: 2000, tint: "rgba(90,120,170,0.11)" },
  { label: "Digital Age", start: 2000, end: PRESENT_YEAR + 5, tint: "rgba(70,130,180,0.12)" },
];
