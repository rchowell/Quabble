import { describe, expect, it } from '@jest/globals';

import { DICE } from '@/game/dice';
import { rollPuzzle } from '@/game/puzzle';
import { RATINGS } from '@/game/solver';

/** A random source that makes rollDice deal these rolls, in order. */
function dealing(...rolls: string[]) {
  const values = rolls.flatMap((roll) =>
    [...roll].map((letter, i) => {
      const face = DICE[i].indexOf(letter);
      if (face < 0) throw new Error(`die ${i} has no ${letter}`);
      return (face + 0.5) / DICE[i].length;
    })
  );
  return () => {
    const v = values.shift();
    if (v === undefined) throw new Error('ran out of rolls');
    return v;
  };
}

describe('rollPuzzle', () => {
  it('rerolls a roll with no solution', () => {
    const p = rollPuzzle(dealing('CGEWBWROFNXC', 'TGELLHNIKIBD'));
    expect(p.rerolls).toBe(1);
    expect(p.dice.map((d) => d.letter).join('')).toBe('TGELLHNIKIBD');
    expect(p.rating).toBe('easy');
    expect(p.solutions[0].words).toEqual(['BILL', 'HELD', 'HIT', 'KING']);
  });

  it('gives up rather than loop forever', () => {
    expect(() => rollPuzzle(dealing(...Array(100).fill('CGEWBWROFNXC')))).toThrow('no solution');
  });

  it('deals rated puzzles', () => {
    let seed = 7;
    const random = () => {
      seed = (seed * 1103515245 + 12345) % 2147483648;
      return seed / 2147483648;
    };
    for (let k = 0; k < 5; k++) {
      const p = rollPuzzle(random);
      expect(p.dice).toHaveLength(12);
      expect(RATINGS).toContain(p.rating);
      expect(p.difficulty).toBeGreaterThan(0);
      expect(p.solutions.length).toBeGreaterThan(0);
    }
  });
});
