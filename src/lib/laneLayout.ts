import { LANES, type LaneKey, type Polity, type HistoryEvent } from "./taxonomy";

// A visual row in the timeline. Continents are always present; when a lane is
// expanded it is replaced by its polity sub-rows (those whose lifespan overlaps
// the visible window) plus, if needed, an "other" row for its unassigned events.
export type Row =
  | { key: string; kind: "continent"; lane: LaneKey; label: string; expanded: boolean; expandable: boolean }
  | { key: string; kind: "polity"; lane: LaneKey; label: string; polity: Polity }
  | { key: string; kind: "other"; lane: LaneKey; label: string };

/** True when a polity's lifespan overlaps the visible [yearLeft, yearRight] window. */
export function polityInWindow(p: Polity, yearLeft: number, yearRight: number): boolean {
  const end = p.endYear ?? Number.POSITIVE_INFINITY;
  return p.startYear <= yearRight && end >= yearLeft;
}

/**
 * Build the ordered list of visual rows given which lanes are expanded and the
 * visible year window. Pure and deterministic → unit-testable.
 */
export function buildRows(
  expanded: Set<LaneKey>,
  polities: Polity[],
  events: HistoryEvent[],
  yearLeft: number,
  yearRight: number,
): Row[] {
  // group polities by lane once
  const polByLane = new Map<LaneKey, Polity[]>();
  for (const p of polities) {
    const arr = polByLane.get(p.lane);
    if (arr) arr.push(p);
    else polByLane.set(p.lane, [p]);
  }
  // which lanes actually have any polities (only those are expandable)
  const laneHasPolities = new Set<LaneKey>(polByLane.keys());

  // each lane's event span, so we can hide lanes the view has moved past
  const laneSpan = new Map<LaneKey, { min: number; max: number }>();
  for (const e of events) {
    const s = laneSpan.get(e.lane);
    const end = e.yearEnd ?? e.yearStart;
    if (s) {
      s.min = Math.min(s.min, e.yearStart);
      s.max = Math.max(s.max, end);
    } else laneSpan.set(e.lane, { min: e.yearStart, max: end });
  }

  const rows: Row[] = [];
  for (const lane of LANES) {
    // Hide a lane when the visible window falls entirely outside its events —
    // e.g. "Earth & Life" once we've scrolled into recorded history. Cosmos is
    // always kept (the sky keeps happening), and lanes with no events yet stay.
    if (lane.key !== "cosmos") {
      const span = laneSpan.get(lane.key);
      if (span && (yearLeft > span.max || yearRight < span.min)) continue;
    }

    const isExpanded = expanded.has(lane.key) && laneHasPolities.has(lane.key);
    rows.push({
      key: `lane:${lane.key}`,
      kind: "continent",
      lane: lane.key,
      label: lane.label,
      expanded: isExpanded,
      expandable: laneHasPolities.has(lane.key),
    });
    if (!isExpanded) continue;

    const active = (polByLane.get(lane.key) ?? [])
      .filter((p) => polityInWindow(p, yearLeft, yearRight))
      .sort((a, b) => a.startYear - b.startYear);
    const shownPolityIds = new Set(active.map((p) => p.id));
    for (const p of active) {
      rows.push({ key: `pol:${p.id}`, kind: "polity", lane: lane.key, label: p.name, polity: p });
    }
    // an "other" row if there are lane events with no shown polity
    const hasOther = events.some(
      (e) => e.lane === lane.key && (e.polityId == null || !shownPolityIds.has(e.polityId)),
    );
    if (hasOther) {
      rows.push({ key: `other:${lane.key}`, kind: "other", lane: lane.key, label: "Other / unattributed" });
    }
  }
  return rows;
}

/** Precomputed lookups so per-event routing is O(1) (built once per frame). */
export interface RowIndex {
  continentByLane: Map<LaneKey, Extract<Row, { kind: "continent" }>>;
  polityRowKeyById: Map<number, string>;
  otherKeyByLane: Map<LaneKey, string>;
}

export function buildRowIndex(rows: Row[]): RowIndex {
  const continentByLane = new Map<LaneKey, Extract<Row, { kind: "continent" }>>();
  const polityRowKeyById = new Map<number, string>();
  const otherKeyByLane = new Map<LaneKey, string>();
  for (const r of rows) {
    if (r.kind === "continent") continentByLane.set(r.lane, r);
    else if (r.kind === "polity") polityRowKeyById.set(r.polity.id, r.key);
    else otherKeyByLane.set(r.lane, r.key);
  }
  return { continentByLane, polityRowKeyById, otherKeyByLane };
}

/** Which visual row an event belongs to, using a prebuilt index. */
export function rowKeyForEventIndexed(e: HistoryEvent, idx: RowIndex): string | null {
  const cont = idx.continentByLane.get(e.lane);

  // collapsed lane → everything sits on the continent row
  if (cont && !cont.expanded) return cont.key;

  // expanded lane: prefer the event's own polity sub-row (if it's shown)
  if (e.polityId != null) {
    const pk = idx.polityRowKeyById.get(e.polityId);
    if (pk) return pk;
  }
  // else the lane's "other" row, if present
  const other = idx.otherKeyByLane.get(e.lane);
  if (other) return other;
  // fallback: the continent header row
  return cont ? cont.key : null;
}

/** Which visual row an event belongs to, by row key (or null if not placeable). */
export function rowKeyForEvent(e: HistoryEvent, rows: Row[]): string | null {
  return rowKeyForEventIndexed(e, buildRowIndex(rows));
}
