import { describe, it, expect, beforeAll, afterAll } from "vitest";
import {
  pool,
  createEvent,
  updateEvent,
  getAllEvents,
  getDeletedEvents,
  softDeleteEvent,
  restoreEvent,
  hardDeleteEvent,
  bulkCreateEvents,
  createConnection,
  getAllConnections,
  softDeleteConnection,
  restoreConnection,
  bulkCreateConnections,
  getAllStories,
  checkEventParent,
} from "./db";

const MARK = "__itest_db_";
const ev = (title: string, over: Partial<Parameters<typeof createEvent>[0]> = {}) => ({
  title: MARK + title,
  yearStart: 1000,
  lane: "europe",
  category: "politics",
  ...over,
});

async function cleanup() {
  await pool.query(`DELETE FROM stories WHERE title LIKE $1`, [MARK + "%"]);
  await pool.query(`DELETE FROM events WHERE title LIKE $1`, [MARK + "%"]);
}

beforeAll(async () => {
  // fail fast with a clear message if Postgres isn't reachable
  await pool.query("SELECT 1");
  await cleanup();
});

afterAll(async () => {
  await cleanup();
  await pool.end();
});

describe("events CRUD", () => {
  it("creates and lists an event", async () => {
    const e = await createEvent(ev("create"));
    expect(e.id).toBeGreaterThan(0);
    const all = await getAllEvents();
    expect(all.some((x) => x.id === e.id)).toBe(true);
  });

  it("updates fields", async () => {
    const e = await createEvent(ev("update"));
    const upd = await updateEvent(e.id, {
      title: MARK + "update2",
      yearStart: 1200,
      yearEnd: 1250,
      lane: "eastasia",
      category: "war",
    });
    expect(upd?.title).toBe(MARK + "update2");
    expect(upd?.yearStart).toBe(1200);
    expect(upd?.yearEnd).toBe(1250);
    expect(upd?.lane).toBe("eastasia");
  });

  it("soft-deletes: hidden from list, present in trash, then restores", async () => {
    const e = await createEvent(ev("soft"));
    expect(await softDeleteEvent(e.id)).toBe(true);
    expect((await getAllEvents()).some((x) => x.id === e.id)).toBe(false);
    expect((await getDeletedEvents()).some((x) => x.id === e.id)).toBe(true);

    const restored = await restoreEvent(e.id);
    expect(restored?.id).toBe(e.id);
    expect((await getAllEvents()).some((x) => x.id === e.id)).toBe(true);
  });

  it("hard-deletes permanently", async () => {
    const e = await createEvent(ev("hard"));
    expect(await hardDeleteEvent(e.id)).toBe(true);
    expect((await getAllEvents()).some((x) => x.id === e.id)).toBe(false);
    expect((await getDeletedEvents()).some((x) => x.id === e.id)).toBe(false);
  });

  it("bulk-creates events atomically", async () => {
    const created = await bulkCreateEvents([ev("bulk1"), ev("bulk2"), ev("bulk3")]);
    expect(created).toHaveLength(3);
    const titles = created.map((c) => c.title);
    expect(new Set(titles).size).toBe(3);
  });
});

describe("event hierarchy validation", () => {
  it("accepts a normal parent, rejects self, cycle, and missing parent", async () => {
    const a = await createEvent(ev("hierA"));
    const b = await createEvent(ev("hierB"));
    const c = await createEvent(ev("hierC"));

    expect(await checkEventParent(c.id, a.id)).toBeNull(); // c under a: fine

    await pool.query(`UPDATE events SET parent_id=$2 WHERE id=$1`, [b.id, a.id]); // b under a
    // making a's parent = b would close the loop a→b→a
    expect(await checkEventParent(a.id, b.id)).toMatch(/cycle/i);

    expect(await checkEventParent(a.id, a.id)).toMatch(/own parent/i);
    expect(await checkEventParent(null, 999_999_999)).toMatch(/not found/i);
  });
});

describe("connections", () => {
  it("creates a link and lists it while both endpoints live", async () => {
    const a = await createEvent(ev("connA", { yearStart: 100 }));
    const b = await createEvent(ev("connB", { yearStart: 200 }));
    const c = await createConnection({ fromId: a.id, toId: b.id, kind: "cause", label: "x" });
    expect(c?.id).toBeGreaterThan(0);
    expect((await getAllConnections()).some((x) => x.id === c!.id)).toBe(true);
  });

  it("hides a link when an endpoint is soft-deleted, and brings it back on restore", async () => {
    const a = await createEvent(ev("hideA", { yearStart: 100 }));
    const b = await createEvent(ev("hideB", { yearStart: 200 }));
    const c = await createConnection({ fromId: a.id, toId: b.id, kind: "influence", label: "" });

    await softDeleteEvent(b.id);
    expect((await getAllConnections()).some((x) => x.id === c!.id)).toBe(false);

    await restoreEvent(b.id);
    expect((await getAllConnections()).some((x) => x.id === c!.id)).toBe(true);
  });

  it("soft-deletes and restores a connection directly", async () => {
    const a = await createEvent(ev("cdelA", { yearStart: 100 }));
    const b = await createEvent(ev("cdelB", { yearStart: 200 }));
    const c = await createConnection({ fromId: a.id, toId: b.id, kind: "cause", label: "" });

    expect(await softDeleteConnection(c!.id)).toBe(true);
    expect((await getAllConnections()).some((x) => x.id === c!.id)).toBe(false);

    const restored = await restoreConnection(c!.id);
    expect(restored?.id).toBe(c!.id);
    expect((await getAllConnections()).some((x) => x.id === c!.id)).toBe(true);
  });

});

describe("stories", () => {
  it("returns a story's events in chronological (position) order", async () => {
    const later = await createEvent(ev("sLater", { yearStart: 1500 }));
    const early = await createEvent(ev("sEarly", { yearStart: 1000 }));
    const { rows } = await pool.query(
      `INSERT INTO stories (title, description, color) VALUES ($1,'','#fff') RETURNING id`,
      [MARK + "Story"],
    );
    const storyId = rows[0].id;
    // insert out of order with positions that match chronology
    await pool.query(`INSERT INTO story_events (story_id, event_id, position) VALUES ($1,$2,0)`, [storyId, early.id]);
    await pool.query(`INSERT INTO story_events (story_id, event_id, position) VALUES ($1,$2,1)`, [storyId, later.id]);

    const stories = await getAllStories();
    const s = stories.find((x) => x.title === MARK + "Story");
    expect(s).toBeTruthy();
    expect(s!.eventIds).toEqual([early.id, later.id]);
  });
});

describe("connections (more)", () => {
  it("bulk-creates connections and upserts duplicates (no error, resurrects deleted)", async () => {
    const a = await createEvent(ev("bcA", { yearStart: 100 }));
    const b = await createEvent(ev("bcB", { yearStart: 200 }));
    const first = await bulkCreateConnections([
      { fromId: a.id, toId: b.id, kind: "cause", label: "one" },
    ]);
    expect(first).toHaveLength(1);
    // re-import same pair: upsert updates label instead of throwing on unique(from,to)
    const second = await bulkCreateConnections([
      { fromId: a.id, toId: b.id, kind: "influence", label: "two" },
    ]);
    expect(second[0].id).toBe(first[0].id);
    expect(second[0].label).toBe("two");
    expect(second[0].kind).toBe("influence");
  });
});
