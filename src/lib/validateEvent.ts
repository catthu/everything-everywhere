import { LANE_MAP, CATEGORY_MAP, type LaneKey, type CategoryKey } from "./taxonomy";
import type { EventInput } from "./db";

export type ValidateResult =
  | { ok: true; value: EventInput }
  | { ok: false; error: string };

/** Validate a raw object (from JSON or a CSV row) into an EventInput. */
export function validateEventInput(body: Record<string, unknown>): ValidateResult {
  const title = String(body.title ?? "").trim();
  if (!title) return { ok: false, error: "Title is required" };

  const yearStart = Number(body.yearStart);
  if (!Number.isFinite(yearStart))
    return { ok: false, error: "A valid start year is required" };

  const lane = String(body.lane ?? "");
  if (!(lane in LANE_MAP)) return { ok: false, error: `Unknown lane "${lane}"` };

  const category = String(body.category ?? "");
  if (!(category in CATEGORY_MAP))
    return { ok: false, error: `Unknown category "${category}"` };

  const yearEnd =
    body.yearEnd === null || body.yearEnd === undefined || body.yearEnd === ""
      ? null
      : Number(body.yearEnd);
  if (yearEnd !== null && !Number.isFinite(yearEnd))
    return { ok: false, error: "Invalid end year" };

  const num = (v: unknown): number | null =>
    v === null || v === undefined || v === "" ? null : Number(v);

  const lat = num(body.lat);
  const lng = num(body.lng);
  if ((lat !== null && !Number.isFinite(lat)) || (lng !== null && !Number.isFinite(lng)))
    return { ok: false, error: "Invalid latitude/longitude" };

  const polityRaw = num(body.polityId);
  const polityId = polityRaw !== null && Number.isInteger(polityRaw) ? polityRaw : null;

  const parentRaw = num(body.parentId);
  const parentId = parentRaw !== null && Number.isInteger(parentRaw) ? parentRaw : null;

  // sources: keep well-formed { title, url } entries (url required)
  const sources = Array.isArray(body.sources)
    ? (body.sources as unknown[])
        .map((s) => {
          const o = (s ?? {}) as Record<string, unknown>;
          const url = String(o.url ?? "").trim();
          const title = String(o.title ?? "").trim();
          return { title: title || url, url };
        })
        .filter((s) => s.url !== "")
        .slice(0, 20)
    : [];

  return {
    ok: true,
    value: {
      title,
      description: body.description ? String(body.description) : "",
      yearStart,
      yearEnd,
      lane: lane as LaneKey,
      category: category as CategoryKey,
      lat,
      lng,
      importance: body.importance
        ? Math.max(1, Math.min(5, Math.round(Number(body.importance))))
        : 3,
      imageUrl: body.imageUrl ? String(body.imageUrl) : null,
      sourceUrl: body.sourceUrl ? String(body.sourceUrl) : null,
      polityId,
      sources,
      parentId,
    },
  };
}
