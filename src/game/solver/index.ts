import { DEFAULT_LADDER, findBest, type BestOptions, type BestResult } from './best.ts';
import { Lexicon } from './lexicon.ts';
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

/** The best solutions of a roll (best first, up to 5 by default) and its rating signals. */
export function bestSolutions(
  letters: string | readonly string[],
  options: BestOptions = {}
): BestResult {
  return findBest(getLexicon(), letters, { ladder: LADDER, ...options });
}
