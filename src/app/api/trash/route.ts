import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/adminAuth";
import { getDeletedEvents } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const denied = requireAdmin(req);
  if (denied) return denied;
  try {
    const events = await getDeletedEvents();
    return NextResponse.json({ events });
  } catch (err) {
    console.error("GET /api/trash failed:", err);
    return NextResponse.json({ error: "Failed to load trash" }, { status: 500 });
  }
}
