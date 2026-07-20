import { NextResponse } from "next/server";
import { createSuggestions, listSuggestions } from "@/lib/db";
import { validateEventInput } from "@/lib/validateEvent";
import { requireAdmin } from "@/lib/adminAuth";

export const dynamic = "force-dynamic";

const MAX_BATCH = 200;

// PUBLIC: anyone may propose events — they land in the review queue, never
// directly on the timeline. Body: a single event object, or { events: [...] },
// optionally with { suggester: "name" }.
export async function POST(req: Request) {
  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const rawList = Array.isArray(body.events) ? (body.events as Record<string, unknown>[]) : [body];
  if (rawList.length === 0)
    return NextResponse.json({ error: "No events to suggest" }, { status: 400 });
  if (rawList.length > MAX_BATCH)
    return NextResponse.json(
      { error: `At most ${MAX_BATCH} events per submission` },
      { status: 400 },
    );

  const suggester = typeof body.suggester === "string" ? body.suggester.slice(0, 120) : "";
  const payloads = [];
  for (let i = 0; i < rawList.length; i++) {
    const parsed = validateEventInput(rawList[i]);
    if (!parsed.ok)
      return NextResponse.json({ error: `Event ${i + 1}: ${parsed.error}` }, { status: 400 });
    payloads.push({ payload: parsed.value, suggester });
  }

  try {
    const count = await createSuggestions(payloads);
    return NextResponse.json({ submitted: count }, { status: 201 });
  } catch (err) {
    console.error("POST /api/suggestions failed:", err);
    return NextResponse.json({ error: "Failed to submit suggestions" }, { status: 500 });
  }
}

// ADMIN: the /review queue.
export async function GET(req: Request) {
  const denied = requireAdmin(req);
  if (denied) return denied;
  const status = new URL(req.url).searchParams.get("status") ?? "pending";
  try {
    const suggestions = await listSuggestions(status);
    return NextResponse.json({ suggestions });
  } catch (err) {
    console.error("GET /api/suggestions failed:", err);
    return NextResponse.json({ error: "Failed to load suggestions" }, { status: 500 });
  }
}
