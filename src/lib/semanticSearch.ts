import { readFileSync } from "node:fs";
import { join } from "node:path";
import { rankBySimilarity, type Scored } from "./similarity";
import { EMBED_MODEL, MODEL_CACHE_DIR, embedText, type Extractor } from "./semanticModel";

// Query-time semantic search: embeds the query with the locally cached model
// (downloaded by `npm run seed:embed`) and ranks it against the baked event
// embeddings in db/embeddings.json. Everything is lazy singletons — the model
// loads once per server process, on the first semantic query.

let extractorPromise: Promise<Extractor> | null = null;
let entries: { title: string; vec: number[] }[] | null = null;

function loadEntries(): { title: string; vec: number[] }[] {
  if (!entries) {
    const raw = JSON.parse(
      readFileSync(join(process.cwd(), "db", "embeddings.json"), "utf8"),
    ) as Record<string, number[]>;
    entries = Object.entries(raw).map(([title, vec]) => ({ title, vec }));
  }
  return entries;
}

function getExtractor(): Promise<Extractor> {
  if (!extractorPromise) {
    extractorPromise = (async () => {
      // Computed specifier on purpose: the Next/Vercel bundler can't statically
      // trace this heavy native package, so it stays OUT of the serverless build.
      // Present locally (a devDependency) → semantic search works in dev/self-host;
      // absent on Vercel → this import throws → the route 503s → client goes lexical.
      const pkg = "@huggingface/transformers";
      const mod = (await import(/* webpackIgnore: true */ pkg)) as typeof import("@huggingface/transformers");
      mod.env.cacheDir = MODEL_CACHE_DIR;
      mod.env.allowRemoteModels = false; // cached by seed:embed — never fetch at query time
      const p = await mod.pipeline("feature-extraction", EMBED_MODEL, { dtype: "q8" });
      return p as unknown as Extractor;
    })().catch((err) => {
      extractorPromise = null; // allow a retry on the next request
      throw err;
    });
  }
  return extractorPromise;
}

/** Top event titles semantically similar to the query, best first. */
export async function semanticSearchTitles(query: string): Promise<Scored[]> {
  const [extractor, all] = [await getExtractor(), loadEntries()];
  const [qVec] = await embedText(extractor, [query]);
  return rankBySimilarity(qVec, all);
}
