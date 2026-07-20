import { NextResponse } from "next/server";
import { getAllStories } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const stories = await getAllStories();
    return NextResponse.json({ stories });
  } catch (err) {
    console.error("GET /api/stories failed:", err);
    return NextResponse.json({ error: "Failed to load stories" }, { status: 500 });
  }
}
