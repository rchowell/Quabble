import { describe, expect, it } from '@jest/globals';

import { difficultyOf, isqrt, rate, RATINGS } from '@/game/solver/rating';
import { RATING_CUTS } from '@/game/solver/ratingCuts.generated';

describe('isqrt', () => {
  it('rounds down exactly, up to products of two vocabularies', () => {
    for (const r of [0, 1, 2, 3, 1000, 4177, 150882, 2 ** 26 - 1]) {
      expect(isqrt(r * r)).toBe(r);
      expect(isqrt(r * r + 2 * r)).toBe(r); // (r + 1)² - 1
      expect(isqrt((r + 1) * (r + 1))).toBe(r + 1);
    }
  });
});

describe('difficultyOf', () => {
  it('is the geometric mean of the vocabularies for 1 and 5 solutions, rounded down', () => {
    expect(difficultyOf([100, 200, 300, 400, 900, 1000], 5000)).toBe(300);
    expect(difficultyOf([10, 10, 10, 10, 11], 5000)).toBe(10); // √110 = 10.5
  });

  it('counts "every word, plus one" when there are fewer than 5 solutions', () => {
    expect(difficultyOf([100, 200], 9999)).toBe(1000);
  });

  it('is null without a solution', () => {
    expect(difficultyOf([], 5000)).toBeNull();
  });
});

describe('rate', () => {
  it('gives the first level whose cut the difficulty does not exceed', () => {
    const cuts = [10, 20, 30];
    expect([0, 10, 11, 20, 21, 30, 31, 1e9].map((d) => rate(d, cuts))).toEqual([
      'easy',
      'easy',
      'medium',
      'medium',
      'hard',
      'hard',
      'expert',
      'expert',
    ]);
  });

  it('has calibrated cut points, one per level but the last', () => {
    expect(RATING_CUTS).toHaveLength(RATINGS.length - 1);
    expect(RATING_CUTS[0]).toBeGreaterThan(0);
    expect([...RATING_CUTS].sort((a, b) => a - b)).toEqual([...RATING_CUTS]);
  });
});
