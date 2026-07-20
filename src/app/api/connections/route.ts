import { NextResponse } from "next/server";
import { getAllConnections, createConnection } from "@/lib/db";
import { CONNECTION_KIND_MAP } from "@/lib/taxonomy";
import { requireAdmin } from "@/lib/adminAuth";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const connections = await getAllConnections();
    return NextResponse.json({ connections });
  } catch (err) {
    console.error("GET /api/connections failed:", err);
    return NextResponse.json({ error: "Failed to load connections" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  const denied = requireAdmin(req);
  if (denied) return denied;
  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const fromId = Number(body.fromId);
  const toId = Number(body.toId);
  const kind = String(body.kind ?? "influence");

  if (!Number.isInteger(fromId) || !Number.isInteger(toId))
    return NextResponse.json({ error: "fromId and toId are required" }, { status: 400 });
  if (fromId === toId)
    return NextResponse.json({ error: "An event can't link to itself" }, { status: 400 });
  if (!(kind in CONNECTION_KIND_MAP))
    return NextResponse.json({ error: "Unknown connection kind" }, { status: 400 });

  try {
    const connection = await createConnection({
      fromId,
      toId,
      kind,
      label: body.label ? String(body.label) : "",
    });
    return NextResponse.json({ connection }, { status: 201 });
  } catch (err) {
    console.error("POST /api/connections failed:", err);
    return NextResponse.json({ error: "Failed to create connection" }, { status: 500 });
  }
}
