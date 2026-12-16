import { posKey } from '@/game/grid';
import { isLongWord, type CheckedRun, type Run } from '@/game/validate';

/**
 * Which word the definition strip shows: the word just played, or the words of a tapped tile.
 * Pure helpers over the grid check's runs (see `validate.ts`).
 */

/** Identifies a run on the board: the same word in another place or direction is another run. */
export const runKey = (run: Run) => `${run.dir}:${posKey(run.start)}:${run.word}`;

/**
 * The word a move just formed: the longest word (3+ letters) in `next` that wasn't a valid run in
 * `prev` (on a tie, the first in `findRuns` order, so across before down). Null if none formed.
 */
export function newlyPlayed(
  prev: readonly CheckedRun[],
  next: readonly CheckedRun[]
): CheckedRun | null {
  // A key includes the word, so a run with the same key has the same validity.
  const before = new Set(prev.map(runKey));
  let best: CheckedRun | null = null;
  for (const r of next) {
    if (isLongWord(r) && !before.has(runKey(r)) && (!best || r.word.length > best.word.length))
      best = r;
  }
  return best;
}

/**
 * The word to show when tile `id` is tapped. A tile is in at most two words (across, down): if the
 * strip already shows one of them (`shownKey`), move to the next; otherwise start at the first.
 * Null if the tile is in no word of 3+ letters.
 */
export function nextTileRun(
  runs: readonly CheckedRun[],
  id: number,
  shownKey: string | null
): CheckedRun | null {
  const mine = runs.filter((r) => isLongWord(r) && r.ids.includes(id));
  if (!mine.length) return null;
  const at = mine.findIndex((r) => runKey(r) === shownKey);
  return mine[(at + 1) % mine.length];
}

/**
 * A word-list entry on one line. Entries read `HEADWORD (pos)\nmeaning`, with senses separated by
 * a blank line; each sense becomes `HEADWORD (pos) meaning`, and senses are joined with ` · `.
 *
 * Given `word`, a sense headed by that same word drops its headword (`(pos) meaning`), for when
 * the word is already shown beside it. A sense headed by another word (WENT's `GO (v) …`) keeps it.
 */
export function formatDefinition(raw: string, word?: string): string {
  return raw
    .split(/\n\s*\n/)
    .map((sense) => {
      const line = sense
        .trim()
        .split(/\s*\n\s*/)
        .join(' ');
      return word && line.startsWith(`${word} (`) ? line.slice(word.length + 1) : line;
    })
    .filter(Boolean)
    .join(' · ');
}
