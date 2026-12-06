import { SQLiteProvider, useSQLiteContext } from 'expo-sqlite';
import { Suspense, useCallback, useMemo, type ReactNode } from 'react';

/**
 * The word list (RULES.md "Dictionary"): assets/data/words.db,
 * `words(word TEXT PRIMARY KEY, definition TEXT) WITHOUT ROWID`, uppercase A–Z.
 *
 * The asset is copied to the device only when the named database doesn't exist yet, so bump
 * DB_NAME whenever words.db changes.
 */
const DB_NAME = 'words-v1.db';

/** Opens words.db for its children, showing `fallback` while it's copied and opened. */
export function DictionaryProvider({
  children,
  fallback,
}: {
  children: ReactNode;
  fallback: ReactNode;
}) {
  return (
    <Suspense fallback={fallback}>
      <SQLiteProvider
        databaseName={DB_NAME}
        assetSource={{ assetId: require('@/../assets/data/words.db') }}
        useSuspense>
        {children}
      </SQLiteProvider>
    </Suspense>
  );
}

/** Lookups are shared across screens and rolls: the word list never changes at runtime. */
const known = new Map<string, boolean>();

export interface Definition {
  word: string;
  definition: string;
}

export interface Dictionary {
  /** Cached answer, or `undefined` if the word hasn't been looked up yet. */
  isWordCached: (word: string) => boolean | undefined;
  /** Look up any words not yet cached. Resolves once they all are. */
  lookup: (words: readonly string[]) => Promise<void>;
  define: (words: readonly string[]) => Promise<Definition[]>;
}

const placeholders = (n: number) => Array(n).fill('?').join(',');

export function useDictionary(): Dictionary {
  const db = useSQLiteContext();

  const lookup = useCallback(
    async (words: readonly string[]) => {
      const missing = [...new Set(words)].filter((w) => !known.has(w));
      if (!missing.length) return;
      const rows = await db.getAllAsync<{ word: string }>(
        `SELECT word FROM words WHERE word IN (${placeholders(missing.length)})`,
        missing
      );
      const found = new Set(rows.map((r) => r.word));
      for (const w of missing) known.set(w, found.has(w));
    },
    [db]
  );

  const define = useCallback(
    async (words: readonly string[]) => {
      const unique = [...new Set(words)];
      if (!unique.length) return [];
      const rows = await db.getAllAsync<Definition>(
        `SELECT word, definition FROM words WHERE word IN (${placeholders(unique.length)})`,
        unique
      );
      const byWord = new Map(rows.map((r) => [r.word, r.definition ?? '']));
      return unique
        .filter((w) => byWord.has(w))
        .map((w) => ({ word: w, definition: byWord.get(w)! }));
    },
    [db]
  );

  return useMemo(
    () => ({ isWordCached: (w: string) => known.get(w), lookup, define }),
    [lookup, define]
  );
}
