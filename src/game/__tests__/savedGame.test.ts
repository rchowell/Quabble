import { describe, expect, it } from '@jest/globals';

import type { RolledDie } from '@/game/dice';
import { emptyPlacements } from '@/game/grid';
import {
  gameFromPuzzle,
  MAX_SOLUTIONS,
  parseSave,
  puzzleInfoOf,
  type PuzzleInfo,
  type SavedGame,
} from '@/game/savedGame';
import { solveRoll } from '@/game/solver';
import { initialTray } from '@/game/tray';

/** The dice of a roll, from its 12 letters (die i shows letter i). */
function rolled(letters: string): RolledDie[] {
  return [...letters].map((letter, i) => ({ id: i, die: i, letter }));
}

const DICE = rolled('TGELLHNIKIBD');

/** BILL across from (2,1), with the other dice in the tray. */
function inProgress(): SavedGame {
  const placements = emptyPlacements(DICE);
  // B (10), I (7), L (3), L (4)
  placements[10] = { row: 2, col: 1 };
  placements[7] = { row: 2, col: 2 };
  placements[3] = { row: 2, col: 3 };
  placements[4] = { row: 2, col: 4 };
  const tray = initialTray(DICE).map((id) => (id !== null && placements[id] ? null : id));
  return { dice: DICE, placements, tray, puzzle: null };
}

/** The solver's rating and best 5 solutions for the roll. */
const PUZZLE = puzzleInfoOf(solveRoll('TGELLHNIKIBD')) as PuzzleInfo;

/** What a save looks like after a trip through storage. */
const stored = (g: unknown): unknown => JSON.parse(JSON.stringify(g));

describe('parseSave', () => {
  it('reads back what was saved', () => {
    const game = inProgress();
    expect(parseSave(stored(game))).toEqual(game);
  });

  it('rejects anything that is not a game', () => {
    expect(parseSave(null)).toBeNull();
    expect(parseSave('game')).toBeNull();
    expect(parseSave({})).toBeNull();
    expect(parseSave({ dice: DICE })).toBeNull();
  });

  it('rejects a roll that is not all 12 dice in order, each showing one of its faces', () => {
    const base = stored(inProgress()) as SavedGame;
    expect(parseSave({ ...base, dice: base.dice.slice(1) })).toBeNull();
    const swapped = [base.dice[1], base.dice[0], ...base.dice.slice(2)];
    expect(parseSave({ ...base, dice: swapped })).toBeNull();
    // Die 0 (CMTSCT) has no A.
    expect(
      parseSave({ ...base, dice: [{ id: 0, die: 0, letter: 'A' }, ...base.dice.slice(1)] })
    ).toBeNull();
  });

  it('rejects placements off the board, between cells or sharing a cell', () => {
    const base = stored(inProgress()) as SavedGame;
    const at = (pos: unknown) => parseSave({ ...base, placements: { ...base.placements, 0: pos } });
    expect(at({ row: 9, col: 0 })).toBeNull();
    expect(at({ row: -1, col: 0 })).toBeNull();
    expect(at({ row: 0.5, col: 0 })).toBeNull();
    expect(at({ row: 2, col: 1 })).toBeNull(); // B's cell
  });

  it('drops stray fields and placement keys', () => {
    const game = inProgress();
    const parsed = parseSave({
      ...(stored(game) as object),
      placements: { ...game.placements, 99: { row: 0, col: 0 } },
      extra: true,
    });
    expect(parsed).toEqual(game);
  });

  it('rebuilds a missing or inconsistent tray from the placements', () => {
    const game = inProgress();
    const expectedTray = game.tray; // the dice off the board, each in its own slot
    expect(parseSave({ dice: game.dice, placements: game.placements })?.tray).toEqual(expectedTray);
    const broken = { ...game, tray: initialTray(DICE) }; // B, I, L, L both placed and in the tray
    expect(parseSave(stored(broken))?.tray).toEqual(expectedTray);
  });

  it('reads back a saved rating and solutions', () => {
    const game = { ...inProgress(), puzzle: PUZZLE };
    expect(parseSave(stored(game))).toEqual(game);
  });

  it('keeps a save from before ratings, to be rated when it opens', () => {
    const { puzzle: _, ...old } = inProgress();
    expect(parseSave(stored(old))).toEqual(inProgress());
  });

  it('drops a rating or solutions that do not hold up, keeping the game', () => {
    const game = inProgress();
    const withPuzzle = (puzzle: unknown) => parseSave({ ...(stored(game) as object), puzzle });
    const first = PUZZLE.solutions[0];
    const broken: unknown[] = [
      'easy',
      { ...PUZZLE, rating: 'impossible' },
      { ...PUZZLE, difficulty: -1 },
      { ...PUZZLE, difficulty: 4.5 },
      { ...PUZZLE, solutions: [] },
      { ...PUZZLE, solutions: Array(MAX_SOLUTIONS + 1).fill(first) },
      // Not this roll's letters: one K swapped for a Q.
      { ...PUZZLE, solutions: [{ ...first, rows: first.rows.map((r) => r.replace('K', 'Q')) }] },
      // Ragged rows.
      { ...PUZZLE, solutions: [{ ...first, rows: [...first.rows.slice(0, -1), 'G'] }] },
      { ...PUZZLE, solutions: [{ ...first, words: [] }] },
      { ...PUZZLE, solutions: [{ ...first, words: ['bill'] }] },
    ];
    for (const puzzle of broken) {
      const parsed = withPuzzle(puzzle);
      expect(parsed?.puzzle).toBeNull();
      expect(parsed?.placements).toEqual(game.placements);
    }
  });
});

describe('puzzleInfoOf', () => {
  it('keeps the rating and the best solutions, best first', () => {
    const solved = solveRoll('TGELLHNIKIBD');
    expect(PUZZLE.rating).toBe(solved.rating);
    expect(PUZZLE.difficulty).toBe(solved.difficulty);
    expect(PUZZLE.solutions).toHaveLength(MAX_SOLUTIONS);
    expect(PUZZLE.solutions[0]).toEqual({
      words: ['BILL', 'HELD', 'HIT', 'KING'],
      rows: solved.solutions[0].rows,
    });
  });

  it('gives nothing for a roll with no solution', () => {
    expect(puzzleInfoOf(solveRoll('CGEWBWROFNXC'))).toBeNull();
  });
});

describe('gameFromPuzzle', () => {
  it('starts with every tile in its own tray slot', () => {
    const solved = solveRoll('TGELLHNIKIBD');
    const game = gameFromPuzzle({
      dice: DICE,
      rating: solved.rating!,
      difficulty: solved.difficulty!,
      solutions: solved.solutions,
      rerolls: 0,
    });
    expect(game).toEqual({
      dice: DICE,
      placements: emptyPlacements(DICE),
      tray: initialTray(DICE),
      puzzle: PUZZLE,
    });
    expect(parseSave(stored(game))).toEqual(game);
  });
});
