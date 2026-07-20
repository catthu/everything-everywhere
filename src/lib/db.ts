import { Pool } from "pg";
import type {
  HistoryEvent,
  LaneKey,
  CategoryKey,
  Connection,
  ConnectionKind,
  Polity,
  Source,
  Story,
} from "./taxonomy";
import { STORY_COLORS } from "./taxonomy";

// Single pooled connection reused across hot reloads in dev.
const globalForPool = globalThis as unknown as { _pgPool?: Pool };

export const pool =
  globalForPool._pgPool ??
  new Pool({ connectionString: process.env.DATABASE_URL });

if (process.env.NODE_ENV !== "production") globalForPool._pgPool = pool;

interface Row {
  id: string;
  title: string;
  description: string;
  year_start: number;
  year_end: number | null;
  lane: string;
  category: string;
  lat: number | null;
  lng: number | null;
  importance: number;
  image_url: string | null;
  source_url: string | null;
  polity_id: string | null;
  sources: Source[] | null;
  parent_id: string | null;
  regions: string[] | null;
}

function rowToEvent(r: Row): HistoryEvent {
  return {
    id: Number(r.id),
    title: r.title,
    description: r.description,
    yearStart: Number(r.year_start),
    yearEnd: r.year_end == null ? null : Number(r.year_end),
    lane: r.lane as LaneKey,
    category: r.category as CategoryKey,
    lat: r.lat == null ? null : Number(r.lat),
    lng: r.lng == null ? null : Number(r.lng),
    importance: Number(r.importance),
    imageUrl: r.image_url,
    sourceUrl: r.source_url,
    polityId: r.polity_id == null ? null : Number(r.polity_id),
    sources: Array.isArray(r.sources) ? r.sources : [],
    parentId: r.parent_id == null ? null : Number(r.parent_id),
    regions: Array.isArray(r.regions) ? (r.regions as LaneKey[]) : [],
  };
}

interface PolityRow {
  id: string;
  name: string;
  lane: string;
  start_year: number;
  end_year: number | null;
  parent_id: string | null;
  successor_id: string | null;
}

export async function getAllStories(): Promise<Story[]> {
  // Each story's events, ordered by explicit position then chronologically.
  const { rows } = await pool.query<{
    id: string;
    title: string;
    description: string;
    color: string | null;
    event_ids: string[] | null;
  }>(
    `SELECT s.id, s.title, s.description, s.color,
            array_agg(e.id ORDER BY se.position NULLS LAST, e.year_start)
              FILTER (WHERE e.id IS NOT NULL) AS event_ids
       FROM stories s
       LEFT JOIN story_events se ON se.story_id = s.id
       LEFT JOIN events e ON e.id = se.event_id AND e.deleted_at IS NULL
      WHERE s.deleted_at IS NULL
      GROUP BY s.id
      ORDER BY s.id`,
  );
  return rows.map((r, i) => ({
    id: Number(r.id),
    title: r.title,
    description: r.description,
    color: r.color ?? STORY_COLORS[i % STORY_COLORS.length],
    eventIds: (r.event_ids ?? []).filter((x) => x != null).map((x) => Number(x)),
  }));
}

export async function getAllPolities(): Promise<Polity[]> {
  const { rows } = await pool.query<PolityRow>(
    `SELECT * FROM polities ORDER BY start_year ASC`,
  );
  return rows.map((r) => ({
    id: Number(r.id),
    name: r.name,
    lane: r.lane as LaneKey,
    startYear: Number(r.start_year),
    endYear: r.end_year == null ? null : Number(r.end_year),
    parentId: r.parent_id == null ? null : Number(r.parent_id),
    successorId: r.successor_id == null ? null : Number(r.successor_id),
  }));
}

/**
 * Validate a proposed parent for an event: parent must exist, not be self, not
 * create a cycle, and keep the tree ≤3 levels. Returns an error string or null.
 */
export async function checkEventParent(
  childId: number | null,
  parentId: number,
): Promise<string | null> {
  if (childId != null && parentId === childId) return "An event can't be its own parent";
  const seen = new Set<number>();
  let cur: number | null = parentId;
  let depth = 0;
  while (cur != null) {
    if (childId != null && cur === childId) return "That would create a cycle";
    if (seen.has(cur)) return "That would create a cycle";
    seen.add(cur);
    if (++depth > 3) return "Hierarchy is limited to 3 levels";
    const r: { rows: { parent_id: string | null; deleted_at: string | null }[] } =
      await pool.query(`SELECT parent_id, deleted_at FROM events WHERE id=$1`, [cur]);
    if (!r.rows[0]) return depth === 1 ? "Parent event not found" : null;
    if (depth === 1 && r.rows[0].deleted_at) return "Parent event not found";
    cur = r.rows[0].parent_id == null ? null : Number(r.rows[0].parent_id);
  }
  return null;
}

export async function getAllEvents(): Promise<HistoryEvent[]> {
  const { rows } = await pool.query<Row>(
    `SELECT * FROM events WHERE deleted_at IS NULL ORDER BY year_start ASC`,
  );
  return rows.map(rowToEvent);
}

export async function getDeletedEvents(): Promise<HistoryEvent[]> {
  const { rows } = await pool.query<Row>(
    `SELECT * FROM events WHERE deleted_at IS NOT NULL ORDER BY deleted_at DESC`,
  );
  return rows.map(rowToEvent);
}

export async function updateEvent(
  id: number,
  e: EventInput,
): Promise<HistoryEvent | null> {
  const { rows } = await pool.query<Row>(
    `UPDATE events SET
       title=$2, description=$3, year_start=$4, year_end=$5, lane=$6, category=$7,
       lat=$8, lng=$9, importance=$10, image_url=$11, source_url=$12, polity_id=$13,
       sources=$14, parent_id=$15, regions=$16, updated_at=now()
     WHERE id=$1 AND deleted_at IS NULL
     RETURNING *`,
    [
      id, e.title, e.description ?? "", e.yearStart, e.yearEnd ?? null, e.lane,
      e.category, e.lat ?? null, e.lng ?? null, e.importance ?? 3,
      e.imageUrl ?? null, e.sourceUrl ?? null, e.polityId ?? null,
      JSON.stringify(e.sources ?? []), e.parentId ?? null,
      JSON.stringify(e.regions ?? []),
    ],
  );
  return rows[0] ? rowToEvent(rows[0]) : null;
}

export async function softDeleteEvent(id: number): Promise<boolean> {
  const { rowCount } = await pool.query(
    `UPDATE events SET deleted_at=now() WHERE id=$1 AND deleted_at IS NULL`,
    [id],
  );
  return (rowCount ?? 0) > 0;
}

export async function restoreEvent(id: number): Promise<HistoryEvent | null> {
  const { rows } = await pool.query<Row>(
    `UPDATE events SET deleted_at=NULL WHERE id=$1 RETURNING *`,
    [id],
  );
  return rows[0] ? rowToEvent(rows[0]) : null;
}

export async function hardDeleteEvent(id: number): Promise<boolean> {
  const { rowCount } = await pool.query(`DELETE FROM events WHERE id=$1`, [id]);
  return (rowCount ?? 0) > 0;
}

export async function bulkCreateEvents(items: EventInput[]): Promise<HistoryEvent[]> {
  if (items.length === 0) return [];
  const created: HistoryEvent[] = [];
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    for (const e of items) {
      const { rows } = await client.query<Row>(
        `INSERT INTO events
           (title, description, year_start, year_end, lane, category, lat, lng, importance, image_url, source_url, polity_id, sources, parent_id, regions)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15) RETURNING *`,
        [
          e.title, e.description ?? "", e.yearStart, e.yearEnd ?? null, e.lane,
          e.category, e.lat ?? null, e.lng ?? null, e.importance ?? 3,
          e.imageUrl ?? null, e.sourceUrl ?? null, e.polityId ?? null,
          JSON.stringify(e.sources ?? []), e.parentId ?? null,
          JSON.stringify(e.regions ?? []),
        ],
      );
      created.push(rowToEvent(rows[0]));
    }
    await client.query("COMMIT");
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }
  return created;
}

interface ConnRow {
  id: string;
  from_id: string;
  to_id: string;
  kind: string;
  label: string;
}

export async function getAllConnections(): Promise<Connection[]> {
  // Only surface links whose endpoints both still exist (not soft-deleted).
  const { rows } = await pool.query<ConnRow>(
    `SELECT c.* FROM connections c
       JOIN events a ON a.id = c.from_id AND a.deleted_at IS NULL
       JOIN events b ON b.id = c.to_id   AND b.deleted_at IS NULL
     WHERE c.deleted_at IS NULL`,
  );
  return rows.map((r) => ({
    id: Number(r.id),
    fromId: Number(r.from_id),
    toId: Number(r.to_id),
    kind: r.kind as ConnectionKind,
    label: r.label,
  }));
}

export async function bulkCreateConnections(
  items: { fromId: number; toId: number; kind: string; label: string }[],
): Promise<Connection[]> {
  if (items.length === 0) return [];
  const created: Connection[] = [];
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    for (const c of items) {
      const { rows } = await client.query<ConnRow>(
        `INSERT INTO connections (from_id, to_id, kind, label)
         VALUES ($1,$2,$3,$4)
         ON CONFLICT (from_id, to_id)
           DO UPDATE SET kind = EXCLUDED.kind, label = EXCLUDED.label, deleted_at = NULL
         RETURNING *`,
        [c.fromId, c.toId, c.kind, c.label],
      );
      const r = rows[0];
      created.push({
        id: Number(r.id),
        fromId: Number(r.from_id),
        toId: Number(r.to_id),
        kind: r.kind as ConnectionKind,
        label: r.label,
      });
    }
    await client.query("COMMIT");
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }
  return created;
}

export async function softDeleteConnection(id: number): Promise<boolean> {
  const { rowCount } = await pool.query(
    `UPDATE connections SET deleted_at=now() WHERE id=$1 AND deleted_at IS NULL`,
    [id],
  );
  return (rowCount ?? 0) > 0;
}

export async function restoreConnection(id: number): Promise<Connection | null> {
  const { rows } = await pool.query<ConnRow>(
    `UPDATE connections SET deleted_at=NULL WHERE id=$1 RETURNING *`,
    [id],
  );
  if (!rows[0]) return null;
  const r = rows[0];
  return {
    id: Number(r.id),
    fromId: Number(r.from_id),
    toId: Number(r.to_id),
    kind: r.kind as ConnectionKind,
    label: r.label,
  };
}

export interface ConnectionInput {
  fromId: number;
  toId: number;
  kind?: string;
  label?: string;
}

export async function createConnection(c: ConnectionInput): Promise<Connection | null> {
  const { rows } = await pool.query<ConnRow>(
    `INSERT INTO connections (from_id, to_id, kind, label)
     VALUES ($1,$2,$3,$4)
     ON CONFLICT (from_id, to_id) DO UPDATE SET kind = EXCLUDED.kind, label = EXCLUDED.label
     RETURNING *`,
    [c.fromId, c.toId, c.kind ?? "influence", c.label ?? ""],
  );
  if (!rows[0]) return null;
  const r = rows[0];
  return {
    id: Number(r.id),
    fromId: Number(r.from_id),
    toId: Number(r.to_id),
    kind: r.kind as ConnectionKind,
    label: r.label,
  };
}

export interface EventInput {
  title: string;
  description?: string;
  yearStart: number;
  yearEnd?: number | null;
  lane: string;
  category: string;
  lat?: number | null;
  lng?: number | null;
  importance?: number;
  imageUrl?: string | null;
  sourceUrl?: string | null;
  polityId?: number | null;
  sources?: Source[];
  parentId?: number | null;
  regions?: string[];
}

export async function createEvent(e: EventInput): Promise<HistoryEvent> {
  const { rows } = await pool.query<Row>(
    `INSERT INTO events
       (title, description, year_start, year_end, lane, category, lat, lng, importance, image_url, source_url, polity_id, sources, parent_id, regions)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15)
     RETURNING *`,
    [
      e.title,
      e.description ?? "",
      e.yearStart,
      e.yearEnd ?? null,
      e.lane,
      e.category,
      e.lat ?? null,
      e.lng ?? null,
      e.importance ?? 3,
      e.imageUrl ?? null,
      e.sourceUrl ?? null,
      e.polityId ?? null,
      JSON.stringify(e.sources ?? []),
      e.parentId ?? null,
      JSON.stringify(e.regions ?? []),
    ],
  );
  return rowToEvent(rows[0]);
}

// ── suggestions: visitor-proposed events, reviewed on the /review page ──

export interface Suggestion {
  id: number;
  payload: EventInput;
  suggester: string;
  status: "pending" | "approved" | "rejected";
  createdAt: string;
}

interface SuggestionRow {
  id: string;
  payload: EventInput;
  suggester: string;
  status: string;
  created_at: string;
}

export async function createSuggestions(
  items: { payload: EventInput; suggester?: string }[],
): Promise<number> {
  if (items.length === 0) return 0;
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    for (const s of items) {
      await client.query(`INSERT INTO suggestions (payload, suggester) VALUES ($1,$2)`, [
        JSON.stringify(s.payload),
        s.suggester ?? "",
      ]);
    }
    await client.query("COMMIT");
    return items.length;
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }
}

export async function listSuggestions(status = "pending"): Promise<Suggestion[]> {
  const { rows } = await pool.query<SuggestionRow>(
    `SELECT id, payload, suggester, status, created_at
       FROM suggestions WHERE status=$1 ORDER BY created_at ASC`,
    [status],
  );
  return rows.map((r) => ({
    id: Number(r.id),
    payload: r.payload,
    suggester: r.suggester,
    status: r.status as Suggestion["status"],
    createdAt: r.created_at,
  }));
}

/**
 * Approve (→ creates the real event) or reject a pending suggestion.
 * Returns the created event on approve, null on reject, and false when the
 * suggestion doesn't exist or was already reviewed.
 */
export async function resolveSuggestion(
  id: number,
  action: "approve" | "reject",
): Promise<HistoryEvent | null | false> {
  const { rows } = await pool.query<{ payload: EventInput }>(
    `UPDATE suggestions SET status=$2, reviewed_at=now()
      WHERE id=$1 AND status='pending' RETURNING payload`,
    [id, action === "approve" ? "approved" : "rejected"],
  );
  if (!rows[0]) return false;
  if (action === "reject") return null;
  return createEvent(rows[0].payload);
}
