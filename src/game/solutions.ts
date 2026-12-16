import { BOARD_SIZE, posKey } from '@/game/grid';
import type { SolutionInfo } from '@/game/savedGame';

/** A solution's letters by board cell (`posKey`), as drawn on the board. */
export type BoardLetters = ReadonlyMap<string, string>;

/** One of a roll's best solutions, placed on the board. */
export interface BoardSolution extends SolutionInfo {
  cells: BoardLetters;
}

/**
 * Where a solution's letters go on the board: its grid (cropped rows, `.` for empty cells)
 * centred, rounding up and to the left. Null if it doesn't fit, which the solver doesn't rule out
 * (RULES.md sets no board size) but which no sampled roll's best solutions have needed.
 */
export function placeSolution(rows: readonly string[], size = BOARD_SIZE): BoardLetters | null {
  const height = rows.length;
  const width = rows[0]?.length ?? 0;
  if (height === 0 || width === 0 || height > size || width > size) return null;
  const top = Math.floor((size - height) / 2);
  const left = Math.floor((size - width) / 2);
  const cells = new Map<string, string>();
  rows.forEach((line, r) => {
    [...line].forEach((letter, c) => {
      if (letter !== '.') cells.set(posKey({ row: top + r, col: left + c }), letter);
    });
  });
  return cells;
}

/** The solutions that fit the board, placed, best first. */
export function boardSolutions(
  solutions: readonly SolutionInfo[],
  size = BOARD_SIZE
): BoardSolution[] {
  return solutions.flatMap((s) => {
    const cells = placeSolution(s.rows, size);
    return cells ? [{ ...s, cells }] : [];
  });
}
