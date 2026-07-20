import { createHash, timingSafeEqual } from "node:crypto";

// Single-password admin gate for the public deploy: the reviewer enters
// ADMIN_PASSWORD once on /review; the client then sends it as `x-admin-key`
// on every mutating request. No accounts, no sessions — one shared secret,
// compared in constant time server-side.

export function isAdminRequest(req: Request): boolean {
  const provided = req.headers.get("x-admin-key") ?? "";
  const expected = process.env.ADMIN_PASSWORD ?? "";
  if (!expected || !provided) return false;
  // hash both so timingSafeEqual gets equal-length buffers
  const a = createHash("sha256").update(provided).digest();
  const b = createHash("sha256").update(expected).digest();
  return timingSafeEqual(a, b);
}

/** Returns a 401 response to send, or null when the request is authorized. */
export function requireAdmin(req: Request): Response | null {
  if (isAdminRequest(req)) return null;
  const hint = process.env.ADMIN_PASSWORD
    ? "Unauthorized"
    : "ADMIN_PASSWORD is not configured on the server";
  return Response.json({ error: hint }, { status: 401 });
}
