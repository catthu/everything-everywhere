import { NextResponse } from "next/server";
import { bulkCreateEvents } from "@/lib/db";
import { validateEventInput } from "@/lib/validateEvent";
import type { EventInput } from "@/lib/db";
import { requireAdmin } from "@/lib/adminAuth";

export const dynamic = "force-dynamic";

// POST { events: [...] } — validate every row, reject the batch if any is invalid.
export async function POST(req: Request) {
  const denied = requireAdmin(req);
  if (denied) return denied;
  let body: { events?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  if (!Array.isArray(body.events) || body.events.length === 0)
    return NextResponse.json({ error: "Provide a non-empty events array" }, { status: 400 });
  if (body.events.length > 5000)
    return NextResponse.json({ error: "Too many rows (max 5000)" }, { status: 400 });

  const valid: EventInput[] = [];
  const errors: { row: number; error: string }[] = [];
  body.events.forEach((raw, i) => {
    const parsed = validateEventInput(raw as Record<string, unknown>);
    if (parsed.ok) valid.push(parsed.value);
    else errors.push({ row: i + 1, error: parsed.error });
  });

  if (errors.length > 0)
    return NextResponse.json(
      { error: `${errors.length} row(s) failed validation`, details: errors.slice(0, 20) },
      { status: 400 },
    );

  try {
    const events = await bulkCreateEvents(valid);
    return NextResponse.json({ events, count: events.length }, { status: 201 });
  } catch (err) {
    console.error("POST /api/events/bulk failed:", err);
    return NextResponse.json({ error: "Failed to import events" }, { status: 500 });
  }
}
