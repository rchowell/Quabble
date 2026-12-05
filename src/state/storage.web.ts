// Web uses localStorage: synchronous, and avoids pulling the SQLite WASM worker into the
// web bundle just for a few settings.

/** Read a JSON value synchronously, falling back to `fallback` if it is missing or unreadable. */
export function loadJSON<T>(key: string, fallback: T): T {
  try {
    const raw = globalThis.localStorage?.getItem(key);
    return raw == null ? fallback : (JSON.parse(raw) as T);
  } catch {
    return fallback;
  }
}

export function saveJSON(key: string, value: unknown): void {
  try {
    globalThis.localStorage?.setItem(key, JSON.stringify(value));
  } catch {
    // Persistence is best-effort; the in-memory value still applies.
  }
}
