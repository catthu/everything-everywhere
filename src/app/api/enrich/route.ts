import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

// Look up a Wikipedia summary for a title and return a thumbnail, extract, and
// page URL. Server-side to avoid CORS and to keep the client simple.
export async function GET(req: Request) {
  const title = new URL(req.url).searchParams.get("title")?.trim();
  if (!title) return NextResponse.json({ error: "title is required" }, { status: 400 });

  const endpoint = `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(
    title,
  )}?redirect=true`;

  try {
    const res = await fetch(endpoint, {
      headers: {
        // Wikimedia asks for a descriptive UA.
        "User-Agent": "WholeHistoryTimeline/1.0 (educational project)",
        accept: "application/json",
      },
      // don't cache aggressively; titles change rarely though
      next: { revalidate: 86400 },
    });

    if (res.status === 404)
      return NextResponse.json({ error: `No Wikipedia article for “${title}”` }, { status: 404 });
    if (!res.ok)
      return NextResponse.json({ error: "Wikipedia lookup failed" }, { status: 502 });

    const data = (await res.json()) as {
      type?: string;
      title?: string;
      extract?: string;
      thumbnail?: { source?: string };
      originalimage?: { source?: string };
      content_urls?: { desktop?: { page?: string } };
    };

    if (data.type === "disambiguation")
      return NextResponse.json(
        { error: `“${title}” is ambiguous on Wikipedia — try a more specific title` },
        { status: 404 },
      );

    return NextResponse.json({
      title: data.title ?? title,
      extract: data.extract ?? "",
      imageUrl: data.originalimage?.source ?? data.thumbnail?.source ?? null,
      sourceUrl: data.content_urls?.desktop?.page ?? null,
    });
  } catch (err) {
    console.error("GET /api/enrich failed:", err);
    return NextResponse.json({ error: "Enrichment request failed" }, { status: 500 });
  }
}
