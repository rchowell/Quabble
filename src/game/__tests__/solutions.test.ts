import { describe, expect, it } from '@jest/globals';

import { BOARD_SIZE } from '@/game/grid';
import { rollPuzzle } from '@/game/puzzle';
import { boardSolutions, cellId, placeSolution } from '@/game/solutions';
import { WORD_LIST } from '@/game/solver/wordList.generated';
import { validateGrid } from '@/game/validate';
import { nextTileRun, runKey } from '@/game/wordInfo';

const cellsOf = (rows: string[]) => Object.fromEntries(placeSolution(rows) ?? []);

describe('placeSolution', () => {
  it('centres a solution on the board', () => {
    expect(cellsOf(['CAT', '..O', '..E'])).toEqual({
      '3,3': 'C',
      '3,4': 'A',
      '3,5': 'T',
      '4,5': 'O',
      '5,5': 'E',
    });
  });

  it('rounds up and to the left when it cannot sit exactly in the middle', () => {
    // 1 × 4 on a 9 × 9 board: 4 rows above, 4 below; 2 columns to the left, 3 to the right.
    expect(cellsOf(['BILL'])).toEqual({ '4,2': 'B', '4,3': 'I', '4,4': 'L', '4,5': 'L' });
  });

  it('fills the board edge to edge when it is exactly the board', () => {
    const rows = ['ABCDEFGHI', ...Array(7).fill('.........'), 'JKLMNOPQR'];
    const cells = placeSolution(rows)!;
    expect(cells.get('0,0')).toBe('A');
    expect(cells.get('8,8')).toBe('R');
    expect(cells.size).toBe(18);
  });

  it('gives nothing for a solution bigger than the board', () => {
    expect(placeSolution(['ABCDEFGHIJ'])).toBeNull();
    expect(placeSolution(Array(BOARD_SIZE + 1).fill('A'))).toBeNull();
    expect(placeSolution([])).toBeNull();
  });
});

describe('boardSolutions', () => {
  it('keeps the solutions that fit, in order', () => {
    const fits = { words: ['CAT', 'TOE'], rows: ['CAT', '..O', '..E'] };
    const tooWide = { words: ['ABCDEFGHIJ'], rows: ['ABCDEFGHIJ'] };
    const alsoFits = { words: ['BILL'], rows: ['BILL'] };
    expect(boardSolutions([fits, tooWide, alsoFits]).map((s) => s.words)).toEqual([
      ['CAT', 'TOE'],
      ['BILL'],
    ]);
  });

  it('places solutions that solve their roll, using exactly its letters', () => {
    const words = new Set(WORD_LIST.split('\n'));
    let seed = 11;
    const random = () => {
      seed = (seed * 1103515245 + 12345) % 2147483648;
      return seed / 2147483648;
    };
    for (let k = 0; k < 8; k++) {
      const puzzle = rollPuzzle(random);
      const letters = puzzle.dice.map((d) => d.letter).sort();
      const placed = boardSolutions(puzzle.solutions);
      expect(placed).toHaveLength(puzzle.solutions.length);
      for (const s of placed) {
        const tiles = [...s.cells].map(([key, letter], id) => {
          const [row, col] = key.split(',').map(Number);
          return { id, letter, row, col };
        });
        expect(tiles.map((t) => t.letter).sort()).toEqual(letters);
        expect(validateGrid(tiles, tiles.length, (w) => words.has(w)).solved).toBe(true);
        // Its runs are its words, every one a word.
        expect(s.runs.map((r) => r.word).sort()).toEqual([...s.words].sort());
        expect(s.runs.every((r) => r.valid)).toBe(true);
      }
    }
  });

  it('reads a tapped tile like the board in play: its across word, then its down word', () => {
    // CAT centred at (3,3): T at (3,5) is in CAT and TOE.
    const [s] = boardSolutions([{ words: ['CAT', 'TOE'], rows: ['CAT', '..O', '..E'] }]);
    const t = cellId({ row: 3, col: 5 });
    const first = nextTileRun(s.runs, t, null)!;
    expect(first.word).toBe('CAT');
    expect(nextTileRun(s.runs, t, runKey(first))!.word).toBe('TOE');
    expect(nextTileRun(s.runs, cellId({ row: 3, col: 3 }), null)!.word).toBe('CAT');
  });
});
