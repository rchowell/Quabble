import { DEFAULT_LADDER, findBest, type BestOptions, type BestResult } from './best.ts';
import { Lexicon } from './lexicon.ts';
import { difficultyOf, rate, RATING_DEPTH, type Rating } from './rating.ts';
import { RANKED_WORDS, WORD_LIST } from './wordList.generated.ts';

export {
  compareSolutions,
  DEFAULT_LADDER,
  findBest,
  type BestOptions,
  type BestResult,
  type RankedSolution,
  type StepStats,
} from './best.ts';
export { Lexicon } from './lexicon.ts';
export { difficultyOf, rate, RATING_DEPTH, RATINGS, type Rating } from './rating.ts';
export {
  solve,
  type Solution,
  type SolveOptions,
  type SolveResult,
  type SolveStats,
} from './solve.ts';

let lexicon: Lexicon | undefined;

/** Every playable word, in memory, most common first. Built on first use, then shared. */
export function getLexicon(): Lexicon {
  return (lexicon ??= new Lexicon(WORD_LIST));
}

/** The vocabulary ladder for the generated word list: DEFAULT_LADDER, with "every word that has
 * a frequency rank" as the step before "every word". */
export const LADDER: readonly number[] = [...DEFAULT_LADDER.slice(0, -1), RANKED_WORDS, Infinity];

export interface SolvedRoll extends BestResult {
  /** How rare the words it takes are (see rating.ts); null if no solution was found. */
  difficulty: number | null;
  /** Null if no solution was found: when `complete`, the roll has none. */
  rating: Rating | null;
}

/**
 * Solve a roll for the app: its best solutions (best first, up to 5 by default) and its rating.
 * Deterministic unless `options.timeLimitMs` is set, which ratings must never use.
 */
export function solveRoll(
  letters: string | readonly string[],
  options: BestOptions = {}
): SolvedRoll {
  const lexicon = getLexicon();
  const best = findBest(lexicon, letters, { ladder: LADDER, depth: RATING_DEPTH, ...options });
  const difficulty = difficultyOf(best.vocabularies, lexicon.size);
  return { ...best, difficulty, rating: difficulty === null ? null : rate(difficulty) };
}
