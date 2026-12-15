import { RATING_CUTS } from './ratingCuts.generated.ts';

/**
 * Difficulty ratings (RULES.md, "Difficulty").
 *
 * A roll's difficulty is how far down the word-frequency list a player must know words to solve
 * it. With V(k) the fewest words, most common first, that give the roll k solutions:
 *
 *   difficulty = √(V(1) × V(5)), rounded down
 *
 * V(1) is how rare a word the friendliest solution needs; V(5) adds how many solutions there
 * are near it: a roll with one common-word solution and nothing else near it is harder than one
 * with many. A roll with fewer than 5 solutions uses "every word, plus one" for V(5). Both come
 * from the search that finds the best 5 solutions (findBest's `vocabularies`), so rating a roll
 * costs nothing extra.
 *
 * The rating then places the difficulty among those of solvable rolls of the real dice
 * (unsolvable ones are rerolled): easy up to the 50th percentile, medium to the 75th, hard to
 * the 90th, expert above. `npm run ratings:calibrate` measures the cut points on 10,000 rolls
 * into ratingCuts.generated.ts; rerun it after changing the dice, the word list, its ranks or
 * this formula.
 *
 * Everything here is integer arithmetic on deterministic search results, so a roll gets the
 * same rating on every device (findBest must run without a time limit).
 */

export const RATINGS = ['easy', 'medium', 'hard', 'expert'] as const;
export type Rating = (typeof RATINGS)[number];

/** How many solutions the difficulty looks at: findBest's `depth`. */
export const RATING_DEPTH = 5;

/** floor(√n), exact for any safe integer whatever rounding Math.sqrt does. */
export function isqrt(n: number): number {
  let r = Math.floor(Math.sqrt(n));
  while (r * r > n) r--;
  while ((r + 1) * (r + 1) <= n) r++;
  return r;
}

/**
 * The difficulty of a roll from findBest's `vocabularies` (found with depth RATING_DEPTH), or
 * null if it has no solution. `lexiconSize` is the number of words in the lexicon searched.
 */
export function difficultyOf(vocabularies: readonly number[], lexiconSize: number): number | null {
  if (vocabularies.length === 0) return null;
  const first = vocabularies[0];
  const fifth = vocabularies[RATING_DEPTH - 1] ?? lexiconSize + 1;
  return isqrt(first * fifth);
}

/** The rating of a difficulty: the first level whose cut it does not exceed. */
export function rate(difficulty: number, cuts: readonly number[] = RATING_CUTS): Rating {
  let level = 0;
  while (level < cuts.length && difficulty > cuts[level]) level++;
  return RATINGS[level];
}
