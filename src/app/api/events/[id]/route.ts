import { NextResponse } from "next/server";
import {
  updateEvent,
  softDeleteEvent,
  hardDeleteEvent,
  restoreEvent,
  checkEventParent,
} from "@/lib/db";
import { validateEventInput } from "@/lib/validateEvent";
import { requireAdmin } from "@/lib/adminAuth";

export const dynamic = "force-dynamic";

function parseId(idStr: string): number | null {
  const id = Number(idStr);
  return Number.isInteger(id) && id > 0 ? id : null;
}

// PATCH: edit fields, or {restore:true} to un-delete.
export async function PATCH(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const denied = requireAdmin(req);
  if (denied) return denied;
  const { id: idStr } = await ctx.params;
  const id = parseId(idStr);
  if (id == null) return NextResponse.json({ error: "Invalid id" }, { status: 400 });

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  try {
    if (body.restore === true) {
      const event = await restoreEvent(id);
      if (!event) return NextResponse.json({ error: "Not found" }, { status: 404 });
      return NextResponse.json({ event });
    }
    const parsed = validateEventInput(body);
    if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 });
    if (parsed.value.parentId != null) {
      const err = await checkEventParent(id, parsed.value.parentId);
      if (err) return NextResponse.json({ error: err }, { status: 400 });
    }
    const event = await updateEvent(id, parsed.value);
    if (!event) return NextResponse.json({ error: "Not found" }, { status: 404 });
    return NextResponse.json({ event });
  } catch (err) {
    console.error("PATCH /api/events/[id] failed:", err);
    return NextResponse.json({ error: "Failed to update event" }, { status: 500 });
  }
}

// DELETE: soft-delete by default; ?hard=true purges permanently.
export async function DELETE(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const denied = requireAdmin(req);
  if (denied) return denied;
  const { id: idStr } = await ctx.params;
  const id = parseId(idStr);
  if (id == null) return NextResponse.json({ error: "Invalid id" }, { status: 400 });

  const hard = new URL(req.url).searchParams.get("hard") === "true";
  try {
    const ok = hard ? await hardDeleteEvent(id) : await softDeleteEvent(id);
    if (!ok) return NextResponse.json({ error: "Not found" }, { status: 404 });
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("DELETE /api/events/[id] failed:", err);
    return NextResponse.json({ error: "Failed to delete event" }, { status: 500 });
  }
}
