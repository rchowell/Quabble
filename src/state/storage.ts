import Storage from 'expo-sqlite/kv-store';

/** Read a JSON value synchronously, falling back to `fallback` if it is missing or unreadable. */
export function loadJSON<T>(key: string, fallback: T): T {
  try {
    const raw = Storage.getItemSync(key);
    return raw == null ? fallback : (JSON.parse(raw) as T);
  } catch {
    return fallback;
  }
}

export function saveJSON(key: string, value: unknown): void {
  try {
    Storage.setItemSync(key, JSON.stringify(value));
  } catch {
    // Persistence is best-effort; the in-memory value still applies.
  }
}
