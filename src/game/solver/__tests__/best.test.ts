import { describe, expect, it } from '@jest/globals';

import { LADDER, solveRoll } from '@/game/solver';
import { findBest } from '@/game/solver/best';
import { Lexicon } from '@/game/solver/lexicon';
import { solve } from '@/game/solver/solve';

/** mulberry32: a small seeded PRNG. */
function rng(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A lexicon whose order is the given order: index = frequency rank. */
const ranked = (words: string[]) => new Lexicon(words.join('\n'));

describe('findBest', () => {
  // CAT, ACT, TAO and OAT are common; COT and TACO rare.
  const lex = ranked(['CAT', 'ACT', 'TAO', 'OAT', 'AT', 'TA', 'COT', 'TACO']);

  it('climbs the ladder until it has enough solutions', () => {
    const r = findBest(lex, 'CATOT', { ladder: [4, 6, Infinity], count: 1, depth: 1 });
    expect(r.floor).toBe(0);
    expect(r.steps.map((s) => s.vocabulary)).toEqual([4]);
    // By default it climbs on until 5 solutions (for the rating), here to the end.
    const deep = findBest(lex, 'CATOT', { ladder: [4, 6, Infinity], count: 1 });
    expect(deep.steps.map((s) => s.vocabulary)).toEqual([4, 6, Infinity]);
    expect(deep.solutions).toHaveLength(1);
    expect(r.solutions[0]).toMatchObject({ step: 0, rarest: expect.any(Number) });
    expect(r.solutions[0].words.every((w) => ['CAT', 'ACT', 'TAO', 'OAT'].includes(w))).toBe(true);
  });

  it('reports an unsolvable roll', () => {
    const r = findBest(lex, 'CATZ', { ladder: [4, Infinity] });
    expect(r).toMatchObject({ floor: null, floorSolutions: 0, complete: true, solutions: [] });
    expect(r.steps).toHaveLength(2);
  });

  it('flags a node budget that cut a step short', () => {
    const r = findBest(lex, 'CATOTA', { ladder: [Infinity], maxNodes: 2 });
    expect(r.complete).toBe(false);
  });

  it('matches ranking every solution of a full solve', () => {
    // Random dictionaries in a random frequency order; every solution of the full word list,
    // ranked here independently, must give the same top 3, floor, floor count and vocabularies.
    const random = rng(11);
    const alphabet = 'AERST';
    let checked = 0;
    for (let d = 0; d < 5; d++) {
      const words: string[] = [];
      const grow = (prefix: string, len: number, p: number) => {
        if (prefix.length === len) {
          if (random() < p) words.push(prefix);
          return;
        }
        for (const l of alphabet) grow(prefix + l, len, p);
      };
      grow('', 2, 0.3);
      grow('', 3, 0.3);
      grow('', 4, 0.06);
      words.sort(() => random() - 0.5);
      const lex = ranked(words);
      const n = words.length;
      const ladder = [Math.floor(n / 8), Math.floor(n / 4), Math.floor(n / 2), Infinity];
      for (let k = 0; k < 6; k++) {
        let rack = '';
        for (let j = 0; j < 5 + (k % 3); j++) rack += alphabet[Math.floor(random() * 5)];

        const all = solve(lex, rack).solutions.map((s) => {
          const rarest = Math.max(...s.indexes);
          return {
            key: s.words.join(' '),
            rarest,
            step: ladder.findIndex((v) => rarest < v),
            longest: Math.max(...s.words.map((w) => w.length)),
            rarity: s.indexes.reduce((a, i) => a + Math.log2(i + 2), 0),
          };
        });
        all.sort(
          (a, b) =>
            a.step - b.step ||
            a.longest - b.longest ||
            a.rarity - b.rarity ||
            (a.key < b.key ? -1 : 1)
        );
        const floor = all.length ? all[0].step : null;

        // count 3 < depth 5: the search must go on for the vocabularies.
        const best = findBest(lex, rack, { ladder, maxPerStep: Infinity, count: 3 });
        expect({ rack, keys: best.solutions.map((s) => s.words.join(' ')) }).toEqual({
          rack,
          keys: all.slice(0, 3).map((s) => s.key),
        });
        expect(best.vocabularies).toEqual(
          all
            .map((s) => s.rarest + 1)
            .sort((a, b) => a - b)
            .slice(0, 5)
        );
        expect(best.floor).toBe(floor);
        expect(best.floorSolutions).toBe(all.filter((s) => s.step === floor).length);
        expect(best.complete).toBe(true);
        checked += all.length;
      }
    }
    expect(checked).toBeGreaterThan(100);
  });
});

describe('solveRoll on the real word list', () => {
  it('finds common-word solutions first, and rates the roll', () => {
    const r = solveRoll('TGELLHNIKIBD');
    expect(r.floor).toBe(0); // the 1,000 most common words suffice
    expect(r.solutions).toHaveLength(5);
    expect(r.solutions[0].words).toEqual(['BILL', 'HELD', 'HIT', 'KING']);
    expect(r.vocabularies).toHaveLength(5);
    expect(r.difficulty).toBe(Math.floor(Math.sqrt(r.vocabularies[0] * r.vocabularies[4])));
    expect(r.rating).toBe('easy');
    expect(r.complete).toBe(true);
  });

  it('rates a roll that needs rare words expert', () => {
    // Its friendliest solutions need words past the 40,000 most common (BAPS, KABS, VANG).
    expect(solveRoll('SGADBPHAVNKB')).toMatchObject({ floor: 6, rating: 'expert' });
  });

  it('proves a roll unsolvable', () => {
    const r = solveRoll('CGEWBWROFNXC');
    expect(r).toMatchObject({
      floor: null,
      complete: true,
      solutions: [],
      vocabularies: [],
      difficulty: null,
      rating: null,
    });
    expect(r.steps).toHaveLength(LADDER.length);
  });
});
