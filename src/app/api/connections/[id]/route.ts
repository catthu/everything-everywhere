import { NextResponse } from "next/server";
import { softDeleteConnection, restoreConnection } from "@/lib/db";
import { requireAdmin } from "@/lib/adminAuth";

export const dynamic = "force-dynamic";

function parseId(idStr: string): number | null {
  const id = Number(idStr);
  return Number.isInteger(id) && id > 0 ? id : null;
}

// PATCH {restore:true} — un-delete a connection.
export async function PATCH(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const denied = requireAdmin(req);
  if (denied) return denied;
  const { id: idStr } = await ctx.params;
  const id = parseId(idStr);
  if (id == null) return NextResponse.json({ error: "Invalid id" }, { status: 400 });

  let body: Record<string, unknown> = {};
  try {
    body = await req.json();
  } catch {
    /* empty body is fine */
  }
  if (body.restore !== true)
    return NextResponse.json({ error: "Nothing to update" }, { status: 400 });

  try {
    const connection = await restoreConnection(id);
    if (!connection) return NextResponse.json({ error: "Not found" }, { status: 404 });
    return NextResponse.json({ connection });
  } catch (err) {
    console.error("PATCH /api/connections/[id] failed:", err);
    return NextResponse.json({ error: "Failed to restore connection" }, { status: 500 });
  }
}

export async function DELETE(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const denied = requireAdmin(req);
  if (denied) return denied;
  const { id: idStr } = await ctx.params;
  const id = parseId(idStr);
  if (id == null) return NextResponse.json({ error: "Invalid id" }, { status: 400 });
  try {
    const ok = await softDeleteConnection(id);
    if (!ok) return NextResponse.json({ error: "Not found" }, { status: 404 });
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("DELETE /api/connections/[id] failed:", err);
    return NextResponse.json({ error: "Failed to delete connection" }, { status: 500 });
  }
}
