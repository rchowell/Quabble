import { useCallback, useEffect, useReducer } from 'react';

import { chooseMove } from './cpu';
import { applyMove, createBoard, getOutcome, isLegalMove } from './rules';
import { other, type Board, type Difficulty, type Outcome, type Player } from './types';

export const CPU_THINK_MS = 450;

export interface GameState {
  /** Increments every restart; lets consumers tell games apart. */
  gameId: number;
  board: Board;
  toMove: Player;
  outcome: Outcome | null;
  /** Index of the most recent move, for animation/highlighting. */
  lastMove: number | null;
}

type Action =
  | { type: 'MOVE'; index: number; gameId: number }
  | { type: 'RESTART'; firstPlayer: Player };

function initState(firstPlayer: Player, gameId = 0): GameState {
  return { gameId, board: createBoard(), toMove: firstPlayer, outcome: null, lastMove: null };
}

function reducer(state: GameState, action: Action): GameState {
  switch (action.type) {
    case 'MOVE': {
      // Ignore moves from a previous game or onto taken cells / finished games.
      if (action.gameId !== state.gameId || state.outcome) return state;
      if (!isLegalMove(state.board, action.index)) return state;
      const board = applyMove(state.board, action.index, state.toMove);
      return {
        ...state,
        board,
        toMove: other(state.toMove),
        outcome: getOutcome(board),
        lastMove: action.index,
      };
    }
    case 'RESTART':
      return initState(action.firstPlayer, state.gameId + 1);
  }
}

interface Options {
  humanMark: Player;
  difficulty: Difficulty;
  firstPlayer: Player;
  /** When true, the CPU holds its move (e.g. while a pause menu is open). */
  paused?: boolean;
}

export function useGame({ humanMark, difficulty, firstPlayer, paused = false }: Options) {
  const [state, dispatch] = useReducer(reducer, firstPlayer, (p) => initState(p));
  const cpuMark = other(humanMark);
  const isHumanTurn = !state.outcome && state.toMove === humanMark;
  const isCpuTurn = !state.outcome && state.toMove === cpuMark;

  // Drive the CPU. The timeout is cleared on restart/unmount/pause so stale moves never land.
  useEffect(() => {
    if (!isCpuTurn || paused) return;
    const { board, gameId } = state;
    const timer = setTimeout(() => {
      dispatch({ type: 'MOVE', index: chooseMove(board, cpuMark, difficulty), gameId });
    }, CPU_THINK_MS);
    return () => clearTimeout(timer);
  }, [isCpuTurn, paused, state, cpuMark, difficulty]);

  const play = useCallback(
    (index: number) => {
      if (!isHumanTurn || paused) return;
      dispatch({ type: 'MOVE', index, gameId: state.gameId });
    },
    [isHumanTurn, paused, state.gameId],
  );

  const restart = useCallback((first: Player) => dispatch({ type: 'RESTART', firstPlayer: first }), []);

  return { state, cpuMark, isHumanTurn, isCpuTurn, play, restart };
}
