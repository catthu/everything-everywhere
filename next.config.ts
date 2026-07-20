import type { NextConfig } from "next";
import { fileURLToPath } from "node:url";
import { dirname } from "node:path";

const nextConfig: NextConfig = {
  turbopack: {
    root: dirname(fileURLToPath(import.meta.url)),
  },
  // @huggingface/transformers is a dev/self-host-only dependency (semantic search):
  // it's loaded via a runtime-computed import in src/lib/semanticSearch.ts so the
  // bundler never traces its heavy native binaries into the serverless build. On
  // Vercel it's simply absent → /api/search 503s → the client uses lexical search.
};

export default nextConfig;
