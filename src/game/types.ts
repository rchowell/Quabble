export type Player = 'X' | 'O';
export type Cell = Player | null;
/** 3x3 board stored row-major as 9 cells. */
export type Board = readonly Cell[];

export type Difficulty = 'easy' | 'medium' | 'hard';

export type Outcome =
  | { kind: 'win'; winner: Player; line: readonly number[] }
  | { kind: 'draw' };

export const other = (p: Player): Player => (p === 'X' ? 'O' : 'X');
