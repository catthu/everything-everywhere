// Which basemap the world map should draw, given the visible time window.
// The modern coastlines are only meaningful for roughly the last few million years;
// before that the continents were arranged very differently, and before Earth
// formed there is no map at all.

export const EARTH_FORMS = -4_540_000_000; // no Earth before this
export const MODERN_COASTLINES = -5_000_000; // continents ~as today only recently

export type Basemap = "cosmos" | "deeptime" | "modern";

/** Choose a basemap from the newer (right) edge of the visible time window. */
export function basemapFor(timeWindow?: { yearLeft: number; yearRight: number }): Basemap {
  if (!timeWindow) return "modern";
  const y = timeWindow.yearRight;
  if (y <= EARTH_FORMS) return "cosmos";
  if (y < MODERN_COASTLINES) return "deeptime";
  return "modern";
}
