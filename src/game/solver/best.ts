import type { Lexicon } from './lexicon.ts';
import { solve, type Solution } from './solve.ts';

/**
 * The best solutions of a roll: the ones whose words are most common, then shortest.
 *
 * ## Search: a ladder of vocabularies
 *
 * Solving with every word finds tens of thousands of solutions for a typical roll (p90 7 s in
 * Node), almost all of them full of obscure words. So the search climbs a ladder instead: solve
 * using only the 1,000 most common words; if that gives fewer than 5 solutions (`count` and
 * `depth`), the 2,000 most common; then 5k, 10k, 20k, 40k, every ranked word, every word. Small
 * vocabularies search fast, so most rolls stop within a few steps.
 *
 * Measured on 5,000 random rolls (Node on an M3; bench/README.md): p50 5 ms, p90 22 ms, p99
 * 63 ms, max 309 ms; without the JIT, as on a phone, about 15× that. A coarser ladder (5k, 10k,
 * 20k, 40k, all) was slower throughout: fewer steps, but each overshoots. The lexicon must be in
 * frequency order (the generated list is): a word's index is its rank.
 *
 * ## Ranking
 *
 * Lower is better, compared in order:
 * 1. `step`: the first ladder step whose vocabulary holds every word (its rarest word's band).
 * 2. `longest`: letters in its longest word.
 * 3. `rarity`: the sum over its words of log2(rank + 2), so more common words overall win.
 * 4. Its words, alphabetically (a fixed order for ties).
 *
 * Every solution of a step's vocabulary has `step` at most that step, so once a step yields
 * `count` solutions no later step can beat them on the first key.
 *
 * ## Rating signals
 *
 * `vocabularies` holds, for k = 1 to `depth`, the fewest most-common words that give k
 * solutions: rating.ts turns them into a difficulty rating. They are exact, because the search
 * goes on until a step's vocabulary holds `depth` solutions and enumerates all of that step's
 * solutions. `floor` and `floorSolutions` summarize the same thing by ladder step. All are
 * deterministic, given node budgets rather than a time limit.
 */

/** Vocabulary sizes, most common words first. `Infinity` is every word. */
export const DEFAULT_LADDER: readonly number[] = [1000, 2000, 5000, 10000, 20000, 40000, Infinity];

export interface RankedSolution extends Solution {
  /** Frequency rank of its rarest word (0 = the most common word). */
  rarest: number;
  /** The first ladder step whose vocabulary holds all its words. */
  step: number;
  /** Letters in its longest word. */
  longest: number;
  /** Sum over its words of log2(rank + 2): lower means more common words overall. */
  rarity: number;
}

export interface BestOptions {
  /** How many solutions to return. Default 5. */
  count?: number;
  /** Vocabulary sizes to try, ascending. Default DEFAULT_LADDER. */
  ladder?: readonly number[];
  /** Stop a step after this many solutions. Default 1,000: on 1,000 test rolls this kept the
   * same best 5 as no cap in 999, and bounds the time a step with thousands of solutions takes
   * (max 197 ms → 113 ms). */
  maxPerStep?: number;
  /** Node budget for each step. Deterministic, unlike `timeLimitMs`. Default 2,000,000 (the
   * most any step took in 1,000 test rolls was under 300,000). */
  maxNodes?: number;
  /** Stop after about this long in all. Makes results depend on the device: not for ratings. */
  timeLimitMs?: number;
  /** How many entries of `vocabularies` to find (the search goes on until it has this many
   * solutions, even past `count`). Default 5. */
  depth?: number;
}

export interface StepStats {
  /** Vocabulary size (`Infinity`: every word). */
  vocabulary: number;
  /** Distinct solutions found with this vocabulary (at most `maxPerStep`). */
  solutions: number;
  nodes: number;
  ms: number;
}

export interface BestResult {
  /** Best first, at most `count`. */
  solutions: RankedSolution[];
  /** Index into `ladder` of the smallest vocabulary with a solution, or `null` if none has one:
   * when `complete`, the roll has no solution. */
  floor: number | null;
  /** Solutions using only the floor's vocabulary (at most `maxPerStep`); 0 when unsolvable. */
  floorSolutions: number;
  /** Entry k: the fewest words, most common first, that make k + 1 solutions (that is, 1 + the
   * rank of the rarest word in the solution with the (k+1)th least rare rarest word). Up to
   * `depth` entries; fewer if the roll has fewer solutions. Exact when `complete`, unless the
   * last step stopped at `maxPerStep` (then an entry may overstate). */
  vocabularies: number[];
  /** No budget cut a step short, so `floor` and `floorSolutions` are exact. */
  complete: boolean;
  ladder: readonly number[];
  steps: StepStats[];
  ms: number;
}

const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());

/** The order of RankedSolution's doc: negative when `a` is better. */
export function compareSolutions(a: RankedSolution, b: RankedSolution): number {
  if (a.step !== b.step) return a.step - b.step;
  if (a.longest !== b.longest) return a.longest - b.longest;
  if (a.rarity !== b.rarity) return a.rarity - b.rarity;
  const x = a.words.join(' ');
  const y = b.words.join(' ');
  return x < y ? -1 : x > y ? 1 : 0;
}

function rank(s: Solution, ladder: readonly number[]): RankedSolution {
  let rarest = 0;
  let longest = 0;
  let rarity = 0;
  for (let k = 0; k < s.words.length; k++) {
    const r = s.indexes[k];
    if (r > rarest) rarest = r;
    if (s.words[k].length > longest) longest = s.words[k].length;
    rarity += Math.log2(r + 2);
  }
  let step = 0;
  while (step < ladder.length - 1 && rarest >= ladder[step]) step++;
  return { ...s, rarest, step, longest, rarity };
}

/** The best solutions of a roll (up to 12 tiles, A–Z), and the signals for rating it. */
export function findBest(
  lexicon: Lexicon,
  letters: string | readonly string[],
  options: BestOptions = {}
): BestResult {
  const t0 = now();
  const count = options.count ?? 5;
  const ladder = options.ladder ?? DEFAULT_LADDER;
  const maxPerStep = options.maxPerStep ?? 1000;
  const maxNodes = options.maxNodes ?? 2_000_000;
  const deadline = options.timeLimitMs === undefined ? Infinity : t0 + options.timeLimitMs;
  const depth = options.depth ?? 5;

  const found = new Map<string, RankedSolution>();
  const steps: StepStats[] = [];
  let floor: number | null = null;
  let floorSolutions = 0;
  let complete = true;

  for (let k = 0; k < ladder.length; k++) {
    const vocabulary = ladder[k];
    const t = now();
    const result = solve(lexicon, letters, {
      allow: vocabulary === Infinity ? undefined : (i) => i < vocabulary,
      maxSolutions: maxPerStep,
      maxNodes,
      timeLimitMs: deadline === Infinity ? undefined : Math.max(0, deadline - t),
    });
    steps.push({ vocabulary, solutions: result.count, nodes: result.stats.nodes, ms: now() - t });
    // Earlier steps' solutions come up again here, unless this step stopped at maxPerStep first.
    for (const s of result.solutions) {
      const key = s.words.join(' ');
      if (!found.has(key)) found.set(key, rank(s, ladder));
    }
    if (result.count > 0 && floor === null) {
      floor = k;
      floorSolutions = result.count;
    }
    if (!result.complete && result.count < maxPerStep) {
      complete = false; // a node or time budget, not the per-step cap
      break;
    }
    if (found.size >= Math.max(count, depth)) break;
  }

  const all = [...found.values()];
  const vocabularies = all
    .map((s) => s.rarest + 1)
    .sort((a, b) => a - b)
    .slice(0, depth);
  const solutions = all.sort(compareSolutions).slice(0, count);
  return {
    solutions,
    floor,
    floorSolutions,
    vocabularies,
    complete,
    ladder,
    steps,
    ms: now() - t0,
  };
}
