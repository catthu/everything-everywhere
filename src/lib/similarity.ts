// Pure vector math for semantic search — kept dependency-free so it can be
// unit-tested without loading the embedding model.

export interface Scored {
  title: string;
  score: number;
}

/** Dot product — with unit vectors this IS the cosine similarity. */
export function dot(a: number[], b: number[]): number {
  let s = 0;
  const n = Math.min(a.length, b.length);
  for (let i = 0; i < n; i++) s += a[i] * b[i];
  return s;
}

/**
 * Rank entries by cosine similarity to the query vector, keeping only
 * meaningful matches: score ≥ threshold, best `topK` first.
 */
export function rankBySimilarity(
  queryVec: number[],
  entries: { title: string; vec: number[] }[],
  { threshold = 0.4, topK = 25 }: { threshold?: number; topK?: number } = {},
): Scored[] {
  const scored: Scored[] = [];
  for (const e of entries) {
    const score = dot(queryVec, e.vec);
    if (score >= threshold) scored.push({ title: e.title, score });
  }
  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, topK);
}
