import { BOARD_SIZE, posKey, type PlacedTile, type Pos } from '@/game/grid';
import type { SolutionInfo } from '@/game/savedGame';
import { findRuns, type CheckedRun } from '@/game/validate';

/** A solution's letters by board cell (`posKey`), as drawn on the board. */
export type BoardLetters = ReadonlyMap<string, string>;

/** One of a roll's best solutions, placed on the board. */
export interface BoardSolution extends SolutionInfo {
  cells: BoardLetters;
  /**
   * Its words where they lie on the board, over tile ids from `cellId`: what tapping one of its
   * tiles reads, as on the player's board (`nextTileRun`).
   */
  runs: CheckedRun[];
}

/** A solution tile's id: its cell's index (a solution's tiles aren't dice). */
export const cellId = (pos: Pos, size = BOARD_SIZE) => pos.row * size + pos.col;

/**
 * A solution's grid (cropped rows, `.` for empty cells) as tiles centred on the board, rounding up
 * and to the left. Null if it doesn't fit, which the solver doesn't rule out (RULES.md sets no
 * board size) but which no sampled roll's best solutions have needed.
 */
function centredTiles(rows: readonly string[], size: number): PlacedTile[] | null {
  const height = rows.length;
  const width = rows[0]?.length ?? 0;
  if (height === 0 || width === 0 || height > size || width > size) return null;
  const top = Math.floor((size - height) / 2);
  const left = Math.floor((size - width) / 2);
  const tiles: PlacedTile[] = [];
  rows.forEach((line, r) => {
    [...line].forEach((letter, c) => {
      const pos = { row: top + r, col: left + c };
      if (letter !== '.') tiles.push({ ...pos, letter, id: cellId(pos, size) });
    });
  });
  return tiles;
}

const lettersOf = (tiles: readonly PlacedTile[]): BoardLetters =>
  new Map(tiles.map((t) => [posKey(t), t.letter]));

/** Where a solution's letters go on the board, centred; null if it doesn't fit. */
export function placeSolution(rows: readonly string[], size = BOARD_SIZE): BoardLetters | null {
  const tiles = centredTiles(rows, size);
  return tiles && lettersOf(tiles);
}

/** The solutions that fit the board, placed, best first. */
export function boardSolutions(
  solutions: readonly SolutionInfo[],
  size = BOARD_SIZE
): BoardSolution[] {
  return solutions.flatMap((s) => {
    const tiles = centredTiles(s.rows, size);
    if (!tiles) return [];
    const words = new Set(s.words);
    const runs = findRuns(tiles).map((r) => ({ ...r, valid: words.has(r.word) }));
    return [{ ...s, cells: lettersOf(tiles), runs }];
  });
}
