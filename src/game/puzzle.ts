import { rollDice, type RolledDie } from './dice.ts';
import { solveRoll, type RankedSolution, type Rating } from './solver/index.ts';

/** A roll ready to play: it has a solution, a rating, and its best solutions. */
export interface Puzzle {
  dice: RolledDie[];
  rating: Rating;
  /** See src/game/solver/rating.ts. */
  difficulty: number;
  /** Best first, up to 5. */
  solutions: RankedSolution[];
  /** Unsolvable rolls thrown away before this one (about 1 roll in 140 has no solution). */
  rerolls: number;
}

/**
 * Roll the dice for a new game. Rolls with no solution are rolled again (RULES.md, "Rolling"),
 * as are the (so far unseen) rolls whose search ran out of budget before finding any.
 * Solving takes milliseconds in Node and more on a phone (bench/README.md): call it off the
 * critical path of a render.
 */
export function rollPuzzle(random: () => number = Math.random): Puzzle {
  // At 1 in 140, 100 unsolvable rolls in a row never happen: it would mean a broken word list.
  for (let rerolls = 0; rerolls < 100; rerolls++) {
    const dice = rollDice(random);
    const solved = solveRoll(dice.map((d) => d.letter));
    if (solved.rating !== null && solved.difficulty !== null) {
      const { rating, difficulty, solutions } = solved;
      return { dice, rating, difficulty, solutions, rerolls };
    }
  }
  throw new Error('rollPuzzle: 100 rolls in a row had no solution');
}
