import { applyMove, availableMoves, getOutcome } from './rules';
import { other, type Board, type Difficulty, type Player } from './types';

type Rng = () => number;

const pick = <T>(items: readonly T[], rng: Rng): T =>
  items[Math.floor(rng() * items.length)];

/** A move that immediately completes a line for `player`, if any. */
function findWinningMove(board: Board, player: Player): number | null {
  for (const m of availableMoves(board)) {
    const outcome = getOutcome(applyMove(board, m, player));
    if (outcome?.kind === 'win') return m;
  }
  return null;
}

/**
 * Minimax with alpha-beta pruning, scored from `me`'s point of view.
 * Wins are worth more the sooner they happen; losses cost less the later they happen.
 */
function minimax(
  board: Board,
  me: Player,
  toMove: Player,
  depth: number,
  alpha: number,
  beta: number,
): number {
  const outcome = getOutcome(board);
  if (outcome) {
    if (outcome.kind === 'draw') return 0;
    return outcome.winner === me ? 10 - depth : depth - 10;
  }
  const maximizing = toMove === me;
  let best = maximizing ? -Infinity : Infinity;
  for (const m of availableMoves(board)) {
    const score = minimax(applyMove(board, m, toMove), me, other(toMove), depth + 1, alpha, beta);
    if (maximizing) {
      best = Math.max(best, score);
      alpha = Math.max(alpha, score);
    } else {
      best = Math.min(best, score);
      beta = Math.min(beta, score);
    }
    if (beta <= alpha) break;
  }
  return best;
}

/** All moves tied for the best minimax score. */
function bestMoves(board: Board, me: Player): number[] {
  let bestScore = -Infinity;
  let best: number[] = [];
  for (const m of availableMoves(board)) {
    const score = minimax(applyMove(board, m, me), me, other(me), 1, -Infinity, Infinity);
    if (score > bestScore) {
      bestScore = score;
      best = [m];
    } else if (score === bestScore) {
      best.push(m);
    }
  }
  return best;
}

/** Chooses the CPU's move. Assumes the game is not over and it is `cpu`'s turn. */
export function chooseMove(
  board: Board,
  cpu: Player,
  difficulty: Difficulty,
  rng: Rng = Math.random,
): number {
  const moves = availableMoves(board);
  if (moves.length === 0) throw new Error('No moves available');

  if (difficulty === 'hard') return pick(bestMoves(board, cpu), rng);

  const win = findWinningMove(board, cpu);
  if (win !== null) return win;

  const block = findWinningMove(board, other(cpu));

  if (difficulty === 'medium') {
    if (block !== null) return block;
    return rng() < 0.6 ? pick(bestMoves(board, cpu), rng) : pick(moves, rng);
  }

  // easy
  if (block !== null && rng() < 0.5) return block;
  return pick(moves, rng);
}
