import type { Board, Outcome, Player } from './types';

export const BOARD_SIZE = 3;

const LINES: readonly (readonly number[])[] = [
  [0, 1, 2],
  [3, 4, 5],
  [6, 7, 8],
  [0, 3, 6],
  [1, 4, 7],
  [2, 5, 8],
  [0, 4, 8],
  [2, 4, 6],
];

export function createBoard(): Board {
  return Array(BOARD_SIZE * BOARD_SIZE).fill(null);
}

export function availableMoves(board: Board): number[] {
  const moves: number[] = [];
  board.forEach((cell, i) => {
    if (cell === null) moves.push(i);
  });
  return moves;
}

export function isLegalMove(board: Board, index: number): boolean {
  return index >= 0 && index < board.length && board[index] === null;
}

export function applyMove(board: Board, index: number, player: Player): Board {
  if (!isLegalMove(board, index)) {
    throw new Error(`Illegal move at ${index}`);
  }
  const next = board.slice();
  next[index] = player;
  return next;
}

/** Returns the outcome if the game is over, otherwise null. */
export function getOutcome(board: Board): Outcome | null {
  for (const line of LINES) {
    const [a, b, c] = line;
    const v = board[a];
    if (v && v === board[b] && v === board[c]) {
      return { kind: 'win', winner: v, line };
    }
  }
  return board.every((c) => c !== null) ? { kind: 'draw' } : null;
}
