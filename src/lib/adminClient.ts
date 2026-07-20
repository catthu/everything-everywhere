"use client";

// Client half of the single-password admin gate: the key entered on /review is
// kept in localStorage and attached to every mutating request as `x-admin-key`.
// The server is the authority — a wrong key just means 401s.

const KEY = "wh_admin_key";

export function getAdminKey(): string | null {
  if (typeof window === "undefined") return null;
  return window.localStorage.getItem(KEY);
}

export function setAdminKey(key: string) {
  window.localStorage.setItem(KEY, key);
}

export function clearAdminKey() {
  window.localStorage.removeItem(KEY);
}

export function hasAdminKey(): boolean {
  return !!getAdminKey();
}

/** Headers to spread into fetch() for admin-gated endpoints. */
export function adminHeaders(): Record<string, string> {
  const k = getAdminKey();
  return k ? { "x-admin-key": k } : {};
}
