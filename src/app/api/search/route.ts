import { NextResponse } from "next/server";
import { semanticSearchTitles } from "@/lib/semanticSearch";

export const dynamic = "force-dynamic";

// Semantic search: embed the query with the locally cached model and return the
// titles of the most similar events. 503 when the model/embeddings aren't baked
// yet (run `npm run seed:embed`) — the client quietly falls back to lexical.
export async function GET(req: Request) {
  const q = new URL(req.url).searchParams.get("q")?.trim();
  if (!q || q.length < 2)
    return NextResponse.json({ error: "q must be at least 2 characters" }, { status: 400 });

  // Opt-in: semantic search needs the embedding model at runtime (self-host/local
  // only). When disabled — e.g. on Vercel serverless — the client falls back to
  // instant lexical (substring) search, so this 503 is expected, not an error.
  if (process.env.ENABLE_SEMANTIC !== "1")
    return NextResponse.json({ error: "semantic search disabled" }, { status: 503 });

  try {
    const matches = await semanticSearchTitles(q);
    return NextResponse.json({ matches });
  } catch (err) {
    console.error("GET /api/search failed (is the model baked? npm run seed:embed):", err);
    return NextResponse.json({ error: "semantic search unavailable" }, { status: 503 });
  }
}
