import { describe, expect, it } from '@jest/globals';

import { grid } from '@/game/testGrid';
import { findRuns, longWordTiles, validateGrid } from '@/game/validate';

const WORDS = new Set(['CAT', 'CATS', 'TOE', 'ANT', 'AN', 'DOG']);
const isWord = (w: string) => WORDS.has(w);

/** Check with every tile counted as placed, so only rules 2–4 apply (RULES.md examples use < 12 tiles). */
const check = (rows: string[]) => {
  const tiles = grid(rows);
  return validateGrid(tiles, tiles.length, isWord);
};

describe('RULES.md worked examples', () => {
  it('valid: CAT across, TOE down', () => {
    expect(check(['CAT', '..O', '..E']).solved).toBe(true);
  });

  it('valid: a tile in both a 2-letter and a 3-letter word', () => {
    expect(check(['CAT', '.N.', '.T.']).solved).toBe(true);
  });

  it('invalid: a tile only in a 2-letter word', () => {
    const r = check(['CAT', '.N.']);
    expect(r.solved).toBe(false);
    expect(r.problems).toContainEqual({ kind: 'no-long-word', ids: [3] });
    expect(r.tileStates[3]).toBe('invalid'); // only in AN, a 2-letter word
  });

  it("invalid: a run that isn't a word", () => {
    const r = check(['CAT', '.NT']);
    expect(r.solved).toBe(false);
    const bad = r.problems
      .filter((p) => p.kind === 'not-a-word')
      .map((p) => p.kind === 'not-a-word' && p.word);
    expect(bad.sort()).toEqual(['NT', 'TT']);
    expect(r.tileStates[2]).toBe('invalid'); // the T in CAT is also in TT, which is not a word
    expect(r.tileStates[4]).toBe('invalid'); // only in NT and TT
  });

  it('invalid: not connected', () => {
    const r = check(['CAT.DOG']);
    expect(r.solved).toBe(false);
    expect(r.problems).toEqual([{ kind: 'disconnected' }]);
  });
});

describe('findRuns', () => {
  it('only finds maximal runs', () => {
    expect(findRuns(grid(['.CATS.'])).map((r) => r.word)).toEqual(['CATS']);
  });

  it('ignores single tiles', () => {
    expect(findRuns(grid(['C.A']))).toEqual([]);
  });

  it('reads down', () => {
    expect(findRuns(grid(['C', 'A', 'T']))).toEqual([
      { word: 'CAT', dir: 'down', ids: [0, 1, 2], start: { row: 0, col: 0 } },
    ]);
  });
});

describe('validateGrid', () => {
  it('is not solved until every tile is placed', () => {
    const tiles = grid(['CAT', '..O', '..E']);
    const r = validateGrid(tiles, 12, isWord);
    expect(r.solved).toBe(false);
    expect(r.problems).toEqual([{ kind: 'unplaced', count: 7 }]);
  });

  it('marks tiles: valid in a 3+ letter word, invalid in only 2-letter words, idle when in no run', () => {
    expect(check(['CAT', '.N.']).tileStates).toEqual({
      0: 'valid',
      1: 'valid',
      2: 'valid',
      3: 'invalid',
    });
    expect(check(['AN']).tileStates).toEqual({ 0: 'invalid', 1: 'invalid' });
    expect(check(['CAT', '.N.', '.T.']).tileStates[1]).toBe('valid'); // in AN and ANT
    expect(check(['C.A']).tileStates).toEqual({ 0: 'idle', 1: 'idle' });
  });

  it('marks a tile in any non-word invalid, even if its other run is a word', () => {
    // CAT and DOG are words, but every column (CD, AO, TG) is not.
    const r = check(['CAT', 'DOG']);
    expect(r.solved).toBe(false);
    expect(new Set(Object.values(r.tileStates))).toEqual(new Set(['invalid']));
    // Only the tiles in the non-words (NT, TT) are affected; the rest of CAT stays valid.
    expect(check(['CAT', '.NT']).tileStates).toEqual({
      0: 'valid',
      1: 'valid',
      2: 'invalid',
      3: 'invalid',
      4: 'invalid',
    });
  });

  it('an empty board is not solved', () => {
    expect(validateGrid([], 0, isWord).solved).toBe(false);
  });
});

describe('longWordTiles', () => {
  it('has every tile in a valid 3+ letter word, even one that is also in a non-word', () => {
    expect(longWordTiles(check(['CAT', '.NT']).runs)).toEqual(new Set([0, 1, 2]));
  });

  it('leaves out tiles only in 2-letter words', () => {
    expect(longWordTiles(check(['CAT', '.N.']).runs)).toEqual(new Set([0, 1, 2]));
  });
});
