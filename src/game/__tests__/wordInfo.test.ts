import { describe, expect, it } from '@jest/globals';

import { grid } from '@/game/testGrid';
import { validateGrid, type CheckedRun } from '@/game/validate';
import { formatDefinition, newlyPlayed, nextTileRun, runKey } from '@/game/wordInfo';

const WORDS = new Set(['CAT', 'CATS', 'ANT', 'AN', 'AT', 'TOE']);

/** The checked runs of a board drawn as rows ('.' is empty; ids follow reading order). */
const runs = (rows: string[]): CheckedRun[] => {
  const tiles = grid(rows);
  return validateGrid(tiles, tiles.length, (w) => WORDS.has(w)).runs;
};

describe('runKey', () => {
  it('tells apart the same word in different places and directions', () => {
    const [across] = runs(['CAT']);
    const [down] = runs(['C', 'A', 'T']);
    const [moved] = runs(['.CAT']);
    expect(runKey(across)).not.toBe(runKey(down));
    expect(runKey(across)).not.toBe(runKey(moved));
    expect(runKey(across)).toBe(runKey(runs(['CAT'])[0]));
  });
});

describe('newlyPlayed', () => {
  it('finds nothing when no new word formed', () => {
    expect(newlyPlayed(runs(['CAT']), runs(['CAT']))).toBeNull();
    expect(newlyPlayed([], [])).toBeNull();
  });

  it('finds a word that just formed', () => {
    expect(newlyPlayed(runs(['CA']), runs(['CAT']))?.word).toBe('CAT');
  });

  it('picks the longest when one move forms several', () => {
    // The A completes CAT across and AN down at once.
    expect(newlyPlayed(runs(['C.T', '.N.']), runs(['CAT', '.N.']))?.word).toBe('CAT');
  });

  it('prefers the across word on a tie in length', () => {
    // The shared T completes CAT across and TOE down together.
    const before = runs(['CA.', '..O', '..E']);
    const after = runs(['CAT', '..O', '..E']);
    const played = newlyPlayed(before, after);
    expect(played?.word).toBe('CAT');
    expect(played?.dir).toBe('across');
  });

  it('counts an extended word as new', () => {
    expect(newlyPlayed(runs(['CAT']), runs(['CATS']))?.word).toBe('CATS');
  });

  it('counts the same word formed somewhere else as new', () => {
    expect(newlyPlayed(runs(['CAT', '...']), runs(['...', 'CAT']))?.word).toBe('CAT');
  });

  it('ignores runs that are not words', () => {
    expect(newlyPlayed(runs(['CA']), runs(['CAX']))).toBeNull();
  });

  it('ignores two-letter words', () => {
    expect(newlyPlayed([], runs(['AN']))).toBeNull();
    // The A completes CAT across and AN down: only CAT counts, even if AN were the only new word.
    expect(newlyPlayed(runs(['CAT', '...']), runs(['CAT', '.N.']))).toBeNull();
  });
});

describe('nextTileRun', () => {
  // CAT across, ANT down through the A (id 1). Ids: C0 A1 T2 N3 T4.
  const cross = runs(['CAT', '.N.', '.T.']);

  it('starts at the tile’s first word', () => {
    expect(nextTileRun(cross, 1, null)?.word).toBe('CAT');
  });

  it('moves to the tile’s next word when the strip shows one of its words', () => {
    const cat = cross.find((r) => r.word === 'CAT')!;
    expect(nextTileRun(cross, 1, runKey(cat))?.word).toBe('ANT');
  });

  it('wraps around after the last word', () => {
    const ant = cross.find((r) => r.word === 'ANT')!;
    expect(nextTileRun(cross, 1, runKey(ant))?.word).toBe('CAT');
  });

  it('starts over when the strip shows some other tile’s word', () => {
    const cat = cross.find((r) => r.word === 'CAT')!;
    expect(nextTileRun(cross, 3, runKey(cat))?.word).toBe('ANT');
  });

  it('keeps showing a tile’s only word', () => {
    const ant = cross.find((r) => r.word === 'ANT')!;
    expect(nextTileRun(cross, 4, runKey(ant))?.word).toBe('ANT');
  });

  it('skips runs that are not words', () => {
    // CAT across; A sits over X, and AX is not a word.
    const board = runs(['CAT', '.X.']);
    expect(nextTileRun(board, 1, null)?.word).toBe('CAT');
    const cat = board.find((r) => r.word === 'CAT')!;
    expect(nextTileRun(board, 1, runKey(cat))?.word).toBe('CAT');
  });

  it('skips two-letter words', () => {
    // CAT across, AN down through the A (id 1); the N (id 3) is only in AN.
    const board = runs(['CAT', '.N.']);
    const cat = board.find((r) => r.word === 'CAT')!;
    expect(nextTileRun(board, 1, runKey(cat))?.word).toBe('CAT');
    expect(nextTileRun(board, 3, null)).toBeNull();
  });

  it('finds nothing for a tile in no word', () => {
    expect(nextTileRun(runs(['CAT', '...', 'X..']), 3, null)).toBeNull();
    expect(nextTileRun(runs(['XQ']), 0, null)).toBeNull();
  });
});

describe('formatDefinition', () => {
  it('puts a single sense on one line', () => {
    expect(formatDefinition('CAT (v)\nto hoist an anchor to the cathead')).toBe(
      'CAT (v) to hoist an anchor to the cathead'
    );
  });

  it('joins several senses with a dot', () => {
    expect(formatDefinition('RIN (v)\nto run or melt\n\nRUN (v)\nto move by rapid steps')).toBe(
      'RIN (v) to run or melt · RUN (v) to move by rapid steps'
    );
  });

  it('gives an empty string for an empty entry', () => {
    expect(formatDefinition('')).toBe('');
    expect(formatDefinition('  \n ')).toBe('');
  });

  it('drops the headword when it is the word shown beside it, and keeps another', () => {
    const raw = 'RIN (v)\nto run or melt\n\nRUN (v)\nto move by rapid steps';
    expect(formatDefinition(raw, 'RIN')).toBe(
      '(v) to run or melt · RUN (v) to move by rapid steps'
    );
    expect(formatDefinition('RINSE (v)\nto wash', 'RIN')).toBe('RINSE (v) to wash');
  });
});
