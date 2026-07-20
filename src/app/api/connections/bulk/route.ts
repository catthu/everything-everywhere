import { NextResponse } from "next/server";
import { getAllEvents, bulkCreateConnections } from "@/lib/db";
import { CONNECTION_KIND_MAP } from "@/lib/taxonomy";
import { requireAdmin } from "@/lib/adminAuth";

export const dynamic = "force-dynamic";

// POST { connections: [{ fromTitle, toTitle, kind, label }] }
// Titles are resolved against current (non-deleted) events.
export async function POST(req: Request) {
  const denied = requireAdmin(req);
  if (denied) return denied;
  let body: { connections?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  if (!Array.isArray(body.connections) || body.connections.length === 0)
    return NextResponse.json({ error: "Provide a non-empty connections array" }, { status: 400 });
  if (body.connections.length > 5000)
    return NextResponse.json({ error: "Too many rows (max 5000)" }, { status: 400 });

  const events = await getAllEvents();
  const idByTitle = new Map<string, number>();
  for (const e of events) {
    // first title wins if duplicates exist
    if (!idByTitle.has(e.title)) idByTitle.set(e.title, e.id);
  }

  const resolved: { fromId: number; toId: number; kind: string; label: string }[] = [];
  const errors: { row: number; error: string }[] = [];

  body.connections.forEach((raw, i) => {
    const r = raw as Record<string, unknown>;
    const fromTitle = String(r.fromTitle ?? "").trim();
    const toTitle = String(r.toTitle ?? "").trim();
    const kind = String(r.kind ?? "influence").trim() || "influence";
    const label = r.label ? String(r.label) : "";
    const fromId = idByTitle.get(fromTitle);
    const toId = idByTitle.get(toTitle);

    if (!fromTitle || !toTitle) errors.push({ row: i + 1, error: "fromTitle and toTitle are required" });
    else if (fromId == null) errors.push({ row: i + 1, error: `no event titled "${fromTitle}"` });
    else if (toId == null) errors.push({ row: i + 1, error: `no event titled "${toTitle}"` });
    else if (fromId === toId) errors.push({ row: i + 1, error: "an event can't link to itself" });
    else if (!(kind in CONNECTION_KIND_MAP)) errors.push({ row: i + 1, error: `unknown kind "${kind}"` });
    else resolved.push({ fromId, toId, kind, label });
  });

  if (errors.length > 0)
    return NextResponse.json(
      { error: `${errors.length} row(s) failed`, details: errors.slice(0, 20) },
      { status: 400 },
    );

  try {
    const connections = await bulkCreateConnections(resolved);
    return NextResponse.json({ connections, count: connections.length }, { status: 201 });
  } catch (err) {
    console.error("POST /api/connections/bulk failed:", err);
    return NextResponse.json({ error: "Failed to import connections" }, { status: 500 });
  }
}
