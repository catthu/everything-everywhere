import { describe, it, expect, beforeAll, afterAll } from "vitest";

// the admin gate reads this at request time — set it before any handler runs
process.env.ADMIN_PASSWORD = "itest-admin";

import { pool, createEvent } from "@/lib/db";
import { GET as eventsGet, POST as eventsPost } from "./events/route";
import { PATCH as eventPatch, DELETE as eventDelete } from "./events/[id]/route";
import { POST as eventsBulk } from "./events/bulk/route";
import { POST as connBulk } from "./connections/bulk/route";
import { GET as enrichGet } from "./enrich/route";
import { POST as suggestPost, GET as suggestGet } from "./suggestions/route";
import { POST as suggestReview } from "./suggestions/[id]/route";

const MARK = "__itest_api_";

function jsonReq(body: unknown, method = "POST", authed = true) {
  return new Request("http://localhost/api", {
    method,
    headers: {
      "Content-Type": "application/json",
      ...(authed ? { "x-admin-key": "itest-admin" } : {}),
    },
    body: JSON.stringify(body),
  });
}
const ctx = (id: number | string) => ({ params: Promise.resolve({ id: String(id) }) });

async function cleanup() {
  await pool.query(`DELETE FROM events WHERE title LIKE $1`, [MARK + "%"]);
  await pool.query(`DELETE FROM suggestions WHERE payload->>'title' LIKE $1`, [MARK + "%"]);
}

beforeAll(async () => {
  await pool.query("SELECT 1");
  await cleanup();
});
afterAll(async () => {
  await cleanup();
  await pool.end();
});

describe("POST /api/events", () => {
  it("creates a valid event (201)", async () => {
    const res = await eventsPost(
      jsonReq({ title: MARK + "ok", yearStart: 1000, lane: "europe", category: "politics" }),
    );
    expect(res.status).toBe(201);
    const data = await res.json();
    expect(data.event.title).toBe(MARK + "ok");
  });

  it("rejects a missing title (400)", async () => {
    const res = await eventsPost(jsonReq({ yearStart: 1000, lane: "europe", category: "politics" }));
    expect(res.status).toBe(400);
    expect((await res.json()).error).toMatch(/title/i);
  });

  it("rejects an unknown lane (400)", async () => {
    const res = await eventsPost(
      jsonReq({ title: MARK + "bad", yearStart: 1, lane: "atlantis", category: "politics" }),
    );
    expect(res.status).toBe(400);
  });

  it("rejects invalid JSON (400)", async () => {
    const res = await eventsPost(
      new Request("http://localhost/api", { method: "POST", headers: { "x-admin-key": "itest-admin" }, body: "{not json" }),
    );
    expect(res.status).toBe(400);
  });
});

describe("GET /api/events", () => {
  it("returns the events array", async () => {
    const res = await eventsGet();
    expect(res.status).toBe(200);
    expect(Array.isArray((await res.json()).events)).toBe(true);
  });
});

describe("PATCH & DELETE /api/events/[id]", () => {
  it("edits, soft-deletes, restores, then hard-deletes", async () => {
    const e = await createEvent({ title: MARK + "lifecycle", yearStart: 1, lane: "global", category: "science" });

    const patched = await eventPatch(
      jsonReq({ title: MARK + "edited", yearStart: 2, lane: "global", category: "science" }, "PATCH"),
      ctx(e.id),
    );
    expect(patched.status).toBe(200);
    expect((await patched.json()).event.title).toBe(MARK + "edited");

    const del = await eventDelete(new Request("http://localhost/api", { method: "DELETE", headers: { "x-admin-key": "itest-admin" } }), ctx(e.id));
    expect(del.status).toBe(200);

    const restore = await eventPatch(jsonReq({ restore: true }, "PATCH"), ctx(e.id));
    expect(restore.status).toBe(200);

    const hard = await eventDelete(
      new Request("http://localhost/api?hard=true", { method: "DELETE", headers: { "x-admin-key": "itest-admin" } }),
      ctx(e.id),
    );
    expect(hard.status).toBe(200);
  });

  it("404s on a missing id", async () => {
    const res = await eventDelete(new Request("http://localhost/api", { method: "DELETE", headers: { "x-admin-key": "itest-admin" } }), ctx(999_999_999));
    expect(res.status).toBe(404);
  });

  it("400s on an invalid id", async () => {
    const res = await eventPatch(jsonReq({ restore: true }, "PATCH"), ctx("abc"));
    expect(res.status).toBe(400);
  });
});

describe("POST /api/events/bulk", () => {
  it("rejects the batch if any row is invalid (400)", async () => {
    const res = await eventsBulk(
      jsonReq({
        events: [
          { title: MARK + "b1", yearStart: 1, lane: "africa", category: "politics" },
          { title: MARK + "b2", yearStart: 2, lane: "NOPE", category: "politics" },
        ],
      }),
    );
    expect(res.status).toBe(400);
    expect((await res.json()).details).toBeTruthy();
  });

  it("imports an all-valid batch (201)", async () => {
    const res = await eventsBulk(
      jsonReq({
        events: [
          { title: MARK + "g1", yearStart: 1, lane: "africa", category: "politics" },
          { title: MARK + "g2", yearStart: 2, lane: "europe", category: "war" },
        ],
      }),
    );
    expect(res.status).toBe(201);
    expect((await res.json()).count).toBe(2);
  });
});

describe("POST /api/connections/bulk", () => {
  it("resolves event titles and creates links (201)", async () => {
    await createEvent({ title: MARK + "cause", yearStart: 100, lane: "eastasia", category: "science" });
    await createEvent({ title: MARK + "effect", yearStart: 200, lane: "europe", category: "science" });

    const res = await connBulk(
      jsonReq({
        connections: [
          { fromTitle: MARK + "cause", toTitle: MARK + "effect", kind: "influence", label: "spread" },
        ],
      }),
    );
    expect(res.status).toBe(201);
    expect((await res.json()).count).toBe(1);
  });

  it("400s when a referenced title does not exist", async () => {
    const res = await connBulk(
      jsonReq({ connections: [{ fromTitle: MARK + "cause", toTitle: "No Such Event", kind: "cause" }] }),
    );
    expect(res.status).toBe(400);
    expect((await res.json()).details[0].error).toMatch(/no event/i);
  });
});

describe("GET /api/enrich", () => {
  it("400s without a title (no network)", async () => {
    const res = await enrichGet(new Request("http://localhost/api/enrich"));
    expect(res.status).toBe(400);
  });
});

describe("admin gate", () => {
  it("rejects mutations without the admin key (401)", async () => {
    const res = await eventsPost(
      jsonReq({ title: MARK + "nope", yearStart: 1, lane: "europe", category: "war" }, "POST", false),
    );
    expect(res.status).toBe(401);
  });

  it("rejects a wrong key (401)", async () => {
    const req = new Request("http://localhost/api", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-admin-key": "wrong" },
      body: JSON.stringify({ title: MARK + "nope2", yearStart: 1, lane: "europe", category: "war" }),
    });
    expect((await eventsPost(req)).status).toBe(401);
  });
});

describe("suggestions flow", () => {
  it("accepts a public suggestion, gates the queue, and approve creates the event", async () => {
    // public submit — NO key needed
    const submit = await suggestPost(
      jsonReq(
        { suggester: "itest", events: [{ title: MARK + "sugg", yearStart: 1200, lane: "europe", category: "war" }] },
        "POST",
        false,
      ),
    );
    expect(submit.status).toBe(201);
    expect((await submit.json()).submitted).toBe(1);

    // the queue requires the key
    const denied = await suggestGet(new Request("http://localhost/api/suggestions"));
    expect(denied.status).toBe(401);

    const listed = await suggestGet(
      new Request("http://localhost/api/suggestions?status=pending", {
        headers: { "x-admin-key": "itest-admin" },
      }),
    );
    expect(listed.status).toBe(200);
    const mine = (await listed.json()).suggestions.find(
      (s: { payload: { title: string } }) => s.payload.title === MARK + "sugg",
    );
    expect(mine).toBeTruthy();

    // approving creates the real event
    const approved = await suggestReview(jsonReq({ action: "approve" }), ctx(mine.id));
    expect(approved.status).toBe(200);
    const { event } = await approved.json();
    expect(event.title).toBe(MARK + "sugg");

    // a second review of the same suggestion 404s (already handled)
    const again = await suggestReview(jsonReq({ action: "reject" }), ctx(mine.id));
    expect(again.status).toBe(404);
  });

  it("rejects invalid suggestion payloads with a row pointer", async () => {
    const res = await suggestPost(
      jsonReq({ events: [{ title: MARK + "bad" }] }, "POST", false), // missing year/lane/category
    );
    expect(res.status).toBe(400);
    expect((await res.json()).error).toMatch(/Event 1/);
  });
});
