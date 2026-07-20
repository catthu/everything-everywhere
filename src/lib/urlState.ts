import { CATEGORIES, type CategoryKey } from "./taxonomy";

// Serializable slice of explorer state that a permalink captures.
export interface UrlState {
  t0: number; // viewport left (world coord)
  t1: number; // viewport right
  cursorYear: number | null;
  view: "timeline" | "map";
  categories: CategoryKey[]; // visible categories
  showConnections: boolean;
  selectedId: number | null;
  storyId: number | null;
}

const ALL_CATEGORY_KEYS = CATEGORIES.map((c) => c.key);
const CATEGORY_SET = new Set<string>(ALL_CATEGORY_KEYS);

// Round world coords to keep URLs short but precise enough to restore the view.
const round = (n: number) => Math.round(n * 1e4) / 1e4;

/** Encode state into a compact URL hash string (without the leading '#'). */
export function encodeState(s: UrlState): string {
  const p = new URLSearchParams();
  p.set("t0", String(round(s.t0)));
  p.set("t1", String(round(s.t1)));
  if (s.cursorYear != null) p.set("c", String(Math.round(s.cursorYear)));
  if (s.view === "map") p.set("v", "map");
  if (!s.showConnections) p.set("th", "0");
  // Only record categories when a subset is active (keeps the common case short).
  if (s.categories.length !== ALL_CATEGORY_KEYS.length)
    p.set("cats", s.categories.join(","));
  if (s.selectedId != null) p.set("sel", String(s.selectedId));
  if (s.storyId != null) p.set("st", String(s.storyId));
  return p.toString();
}

/** Parse a URL hash string into a partial state (only well-formed fields). */
export function decodeState(hash: string): Partial<UrlState> {
  const clean = hash.replace(/^#/, "");
  if (!clean) return {};
  const p = new URLSearchParams(clean);
  const out: Partial<UrlState> = {};

  const t0 = Number(p.get("t0"));
  const t1 = Number(p.get("t1"));
  if (Number.isFinite(t0) && Number.isFinite(t1) && t1 > t0) {
    out.t0 = t0;
    out.t1 = t1;
  }

  if (p.has("c")) {
    const c = Number(p.get("c"));
    if (Number.isFinite(c)) out.cursorYear = c;
  }

  if (p.get("v") === "map") out.view = "map";
  else if (p.get("v") === "timeline") out.view = "timeline";

  if (p.get("th") === "0") out.showConnections = false;

  if (p.has("cats")) {
    const cats = p
      .get("cats")!
      .split(",")
      .map((x) => x.trim())
      .filter((x) => CATEGORY_SET.has(x)) as CategoryKey[];
    out.categories = cats;
  }

  if (p.has("sel")) {
    const id = Number(p.get("sel"));
    if (Number.isInteger(id) && id > 0) out.selectedId = id;
  }

  if (p.has("st")) {
    const id = Number(p.get("st"));
    if (Number.isInteger(id) && id > 0) out.storyId = id;
  }

  return out;
}
