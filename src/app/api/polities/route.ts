import { NextResponse } from "next/server";
import { getAllPolities } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const polities = await getAllPolities();
    return NextResponse.json({ polities });
  } catch (err) {
    console.error("GET /api/polities failed:", err);
    return NextResponse.json({ error: "Failed to load polities" }, { status: 500 });
  }
}
