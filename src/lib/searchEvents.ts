import type { HistoryEvent } from "./taxonomy";

/**
 * Match events against a search query, case-insensitively.
 *
 * Returns the ids of matching events, or `null` when the query is too short to
 * mean anything (under 2 characters) — callers treat null as "no search active".
 * `includeDescription` widens the match from the title to title + description.
 */
export function searchEventIds(
  events: HistoryEvent[],
  query: string,
  includeDescription: boolean,
): Set<number> | null {
  const q = query.trim().toLowerCase();
  if (q.length < 2) return null;
  const out = new Set<number>();
  for (const e of events) {
    if (
      e.title.toLowerCase().includes(q) ||
      (includeDescription && e.description.toLowerCase().includes(q))
    ) {
      out.add(e.id);
    }
  }
  return out;
}

/**
 * Roll matches up the containment tree: a hit on a hidden child (D-Day inside a
 * collapsed WWII) also lights its ancestor composites, so you can tell a parent
 * contains matches before zooming in. Depth-capped to match the app's shallow tree.
 */
export function expandWithParents(ids: Set<number>, events: HistoryEvent[]): Set<number> {
  const byId = new Map(events.map((e) => [e.id, e]));
  const out = new Set(ids);
  for (const id of ids) {
    let cur = byId.get(id)?.parentId ?? null;
    let depth = 0;
    while (cur != null && depth++ < 4) {
      out.add(cur);
      cur = byId.get(cur)?.parentId ?? null;
    }
  }
  return out;
}
