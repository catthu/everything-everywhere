import { NextResponse } from "next/server";
import { resolveSuggestion } from "@/lib/db";
import { requireAdmin } from "@/lib/adminAuth";

export const dynamic = "force-dynamic";

// ADMIN: approve (creates the real event) or reject a pending suggestion.
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const denied = requireAdmin(req);
  if (denied) return denied;

  const id = Number((await ctx.params).id);
  if (!Number.isInteger(id) || id <= 0)
    return NextResponse.json({ error: "Invalid id" }, { status: 400 });

  let action: unknown;
  try {
    action = (await req.json()).action;
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }
  if (action !== "approve" && action !== "reject")
    return NextResponse.json({ error: "action must be 'approve' or 'reject'" }, { status: 400 });

  try {
    const result = await resolveSuggestion(id, action);
    if (result === false)
      return NextResponse.json({ error: "Suggestion not found or already reviewed" }, { status: 404 });
    return NextResponse.json({ ok: true, event: result ?? null });
  } catch (err) {
    console.error(`POST /api/suggestions/${id} failed:`, err);
    return NextResponse.json({ error: "Failed to review suggestion" }, { status: 500 });
  }
}
