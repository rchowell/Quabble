import { DICE, type RolledDie } from '@/game/dice';
import { BOARD_SIZE, emptyPlacements, posKey, type Placements } from '@/game/grid';
import type { Puzzle } from '@/game/puzzle';
import { RATINGS, type Rating } from '@/game/solver/rating';
import { initialTray, isValidTray, syncTray } from '@/game/tray';

/** The most solutions kept with a roll: the solver's best 5. */
export const MAX_SOLUTIONS = 5;

/** One of a roll's best solutions, as shown and saved (see the solver's `Solution`). */
export interface SolutionInfo {
  /** Every word in it (each maximal run of 2+ letters), sorted. */
  words: string[];
  /** The grid, top to bottom, cropped to its tiles; `.` is an empty cell. */
  rows: string[];
}

/** What the solver found for a roll: its rating and best solutions. */
export interface PuzzleInfo {
  rating: Rating;
  /** See src/game/solver/rating.ts. */
  difficulty: number;
  /** Best first, 1 to `MAX_SOLUTIONS`. */
  solutions: SolutionInfo[];
}

/** The game in progress, as kept between launches. */
export interface SavedGame {
  dice: RolledDie[];
  placements: Placements;
  /** What each fixed tray slot holds (see `tray.ts`). Older saves lack it; it's rebuilt. */
  tray: (number | null)[];
  /**
   * The roll's rating and best solutions; null until the roll is rated. Saves from before ratings
   * lack it, and the roll is rated again when it opens.
   */
  puzzle: PuzzleInfo | null;
}

/**
 * Rebuild a saved game from storage, or null if it isn't a real roll of all 12 dice with sane
 * placements. Placements are rebuilt from the dice ids only, so stray keys can't reach the board.
 */
export function parseSave(s: unknown): SavedGame | null {
  if (!s || typeof s !== 'object') return null;
  const { dice, placements, tray, puzzle } = s as Partial<SavedGame>;
  if (
    !Array.isArray(dice) ||
    dice.length !== DICE.length ||
    !placements ||
    typeof placements !== 'object'
  ) {
    return null;
  }
  const diceOk = dice.every(
    (d, i) =>
      d && d.id === i && d.die === i && typeof d.letter === 'string' && DICE[i].includes(d.letter)
  );
  if (!diceOk) return null;
  const clean: Placements = {};
  const cells = new Set<string>();
  for (const d of dice) {
    const p = placements[d.id];
    if (p == null) {
      clean[d.id] = null;
      continue;
    }
    if (!Number.isInteger(p.row) || !Number.isInteger(p.col)) return null;
    if (p.row < 0 || p.col < 0 || p.row >= BOARD_SIZE || p.col >= BOARD_SIZE) return null;
    if (cells.has(posKey(p))) return null;
    cells.add(posKey(p));
    clean[d.id] = { row: p.row, col: p.col };
  }
  return {
    dice: dice.map((d) => ({ id: d.id, die: d.die, letter: d.letter })),
    placements: clean,
    tray: isValidTray(tray, clean, dice.length) ? [...tray] : syncTray(initialTray(dice), clean),
    puzzle: parsePuzzleInfo(puzzle, dice),
  };
}

const sortedLetters = (s: string) => [...s].sort().join('');

/**
 * Rebuild a saved rating and solutions, or null if they don't hold up: a known rating, a whole
 * difficulty, and 1 to 5 solutions that each use exactly the roll's letters. Null makes the game
 * rate the roll again.
 */
export function parsePuzzleInfo(p: unknown, dice: readonly RolledDie[]): PuzzleInfo | null {
  if (!p || typeof p !== 'object') return null;
  const { rating, difficulty, solutions } = p as Partial<PuzzleInfo>;
  if (!RATINGS.includes(rating as Rating)) return null;
  if (typeof difficulty !== 'number' || !Number.isInteger(difficulty) || difficulty < 0)
    return null;
  if (!Array.isArray(solutions) || solutions.length < 1 || solutions.length > MAX_SOLUTIONS) {
    return null;
  }
  const letters = sortedLetters(dice.map((d) => d.letter).join(''));
  const clean: SolutionInfo[] = [];
  for (const sol of solutions) {
    const info = parseSolution(sol, letters);
    if (!info) return null;
    clean.push(info);
  }
  return { rating: rating as Rating, difficulty, solutions: clean };
}

function parseSolution(s: unknown, letters: string): SolutionInfo | null {
  if (!s || typeof s !== 'object') return null;
  const { words, rows } = s as Partial<SolutionInfo>;
  if (!Array.isArray(words) || words.length === 0) return null;
  if (!words.every((w) => typeof w === 'string' && /^[A-Z]{2,}$/.test(w))) return null;
  if (!Array.isArray(rows) || rows.length === 0) return null;
  const width = typeof rows[0] === 'string' ? rows[0].length : 0;
  if (!rows.every((r) => typeof r === 'string' && r.length === width && /^[A-Z.]+$/.test(r))) {
    return null;
  }
  if (sortedLetters(rows.join('').replace(/\./g, '')) !== letters) return null;
  return { words: [...words], rows: [...rows] };
}

/** What a solver result gives a saved game: null if it found no solution. */
export function puzzleInfoOf(solved: {
  rating: Rating | null;
  difficulty: number | null;
  solutions: readonly { words: readonly string[]; rows: readonly string[] }[];
}): PuzzleInfo | null {
  const { rating, difficulty, solutions } = solved;
  if (rating === null || difficulty === null || solutions.length === 0) return null;
  return {
    rating,
    difficulty,
    solutions: solutions
      .slice(0, MAX_SOLUTIONS)
      .map((s) => ({ words: [...s.words], rows: [...s.rows] })),
  };
}

/** A new game of a dealt puzzle: every tile in the tray, in its own slot. */
export function gameFromPuzzle(p: Puzzle): SavedGame {
  return {
    dice: p.dice,
    placements: emptyPlacements(p.dice),
    tray: initialTray(p.dice),
    puzzle: puzzleInfoOf(p),
  };
}
