// One-off generator: compute a sentence embedding for every seed event and bake
// them into db/embeddings.json (title → unit vector). Run with `npm run seed:embed`
// after editing events. The first run also downloads the embedding model into
// .model-cache/, which the /api/search route then reuses — so query-time semantic
// search never touches the network.
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { pipeline, env } from "@huggingface/transformers";
import { EVENTS } from "./seed";
import { EMBED_MODEL, MODEL_CACHE_DIR, embedText } from "../src/lib/semanticModel";

const __dirname = dirname(fileURLToPath(import.meta.url));

async function main() {
  env.cacheDir = MODEL_CACHE_DIR;
  console.log(`Loading ${EMBED_MODEL} (downloads to .model-cache/ on first run)…`);
  const extractor = await pipeline("feature-extraction", EMBED_MODEL, { dtype: "q8" });

  console.log(`Embedding ${EVENTS.length} events…`);
  const out: Record<string, number[]> = {};
  const BATCH = 32;
  for (let i = 0; i < EVENTS.length; i += BATCH) {
    const batch = EVENTS.slice(i, i + BATCH);
    const vecs = await embedText(extractor, batch.map((e) => `${e.t}. ${e.d}`));
    batch.forEach((e, j) => {
      out[e.t] = vecs[j].map((x) => Number(x.toFixed(4))); // 4dp keeps the file small
    });
    console.log(`  …${Math.min(i + BATCH, EVENTS.length)}/${EVENTS.length}`);
  }

  writeFileSync(join(__dirname, "embeddings.json"), JSON.stringify(out) + "\n");
  const dims = Object.values(out)[0]?.length ?? 0;
  console.log(`Wrote db/embeddings.json — ${Object.keys(out).length} events × ${dims} dims.`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
