import { NextResponse } from "next/server";
import { getAllEvents, createEvent, checkEventParent } from "@/lib/db";
import { validateEventInput } from "@/lib/validateEvent";
import { requireAdmin } from "@/lib/adminAuth";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const events = await getAllEvents();
    return NextResponse.json({ events });
  } catch (err) {
    console.error("GET /api/events failed:", err);
    return NextResponse.json({ error: "Failed to load events" }, { status: 500 });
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

  const parsed = validateEventInput(body);
  if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 });

  if (parsed.value.parentId != null) {
    const err = await checkEventParent(null, parsed.value.parentId);
    if (err) return NextResponse.json({ error: err }, { status: 400 });
  }

  try {
    const event = await createEvent(parsed.value);
    return NextResponse.json({ event }, { status: 201 });
  } catch (err) {
    console.error("POST /api/events failed:", err);
    return NextResponse.json({ error: "Failed to create event" }, { status: 500 });
  }
}
