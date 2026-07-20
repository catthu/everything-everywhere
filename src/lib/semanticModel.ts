import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

// Shared between the seed-time embedding bake (db/embed-seed.ts) and the
// query-time /api/search route so both use the SAME model from the SAME
// local cache — `npm run seed:embed` downloads it once into .model-cache/,
// and query embedding never touches the network afterwards.
export const EMBED_MODEL = "Xenova/all-MiniLM-L6-v2";
export const MODEL_CACHE_DIR = join(
  dirname(fileURLToPath(import.meta.url)),
  "..",
  "..",
  ".model-cache",
);

/** Minimal shape of a transformers.js feature-extraction pipeline. */
export type Extractor = (
  texts: string[],
  opts: { pooling: "mean"; normalize: boolean },
) => Promise<{ tolist(): number[][] }>;

/** Embed texts into unit vectors (mean-pooled, L2-normalized). */
export async function embedText(extractor: Extractor, texts: string[]): Promise<number[][]> {
  const out = await extractor(texts, { pooling: "mean", normalize: true });
  return out.tolist();
}
