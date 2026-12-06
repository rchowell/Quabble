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

/**
 * One shared object, never an inline literal: SQLiteProvider (in Suspense mode) caches a single
 * open database and reuses it only while `assetSource` is the same object. A fresh literal per
 * provider makes two mounted Play screens close and reopen each other's database forever.
 */
const WORDS_ASSET = { assetId: require('@/../assets/data/words.db') };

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
      <SQLiteProvider databaseName={DB_NAME} assetSource={WORDS_ASSET} useSuspense>
        {children}
      </SQLiteProvider>
    </Suspense>
  );
}

/**
 * Lookups, shared across screens and rolls (the word list never changes at runtime): a word's
 * definition, or `null` if it isn't a word. The definition comes with the validity check, so
 * showing what a word means never needs another query.
 */
const known = new Map<string, string | null>();

export interface Dictionary {
  /** Cached answer, or `undefined` if the word hasn't been looked up yet. */
  isWordCached: (word: string) => boolean | undefined;
  /** Look up any words not yet cached. Resolves once they all are. */
  lookup: (words: readonly string[]) => Promise<void>;
  /** The definition of a word already looked up, or `undefined`. */
  definitionOf: (word: string) => string | undefined;
}

const placeholders = (n: number) => Array(n).fill('?').join(',');

export function useDictionary(): Dictionary {
  const db = useSQLiteContext();

  const lookup = useCallback(
    async (words: readonly string[]) => {
      const missing = [...new Set(words)].filter((w) => !known.has(w));
      if (!missing.length) return;
      const rows = await db.getAllAsync<{ word: string; definition: string | null }>(
        `SELECT word, definition FROM words WHERE word IN (${placeholders(missing.length)})`,
        missing
      );
      const found = new Map(rows.map((r) => [r.word, r.definition ?? '']));
      for (const w of missing) known.set(w, found.get(w) ?? null);
    },
    [db]
  );

  return useMemo(
    () => ({
      isWordCached: (w: string) => (known.has(w) ? known.get(w) !== null : undefined),
      lookup,
      definitionOf: (w: string) => known.get(w) ?? undefined,
    }),
    [lookup]
  );
}
