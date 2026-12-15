import { posKey, type PlacedTile, type Pos } from '@/game/grid';

/**
 * Grid checking per RULES.md ("What Makes a Solved Grid"). Pure and synchronous: the dictionary
 * is passed in as `isWord`, so this is testable and reusable by a future solver.
 */

export interface Run {
  word: string;
  dir: 'across' | 'down';
  /** Die ids, in reading order. */
  ids: number[];
  start: Pos;
}

export interface CheckedRun extends Run {
  valid: boolean;
}

export type TileCheck = 'idle' | 'valid' | 'invalid';

export type Problem =
  | { kind: 'unplaced'; count: number }
  | { kind: 'not-a-word'; word: string }
  | { kind: 'no-long-word'; ids: number[] }
  | { kind: 'disconnected' };

export interface GridResult {
  solved: boolean;
  runs: CheckedRun[];
  tileStates: Record<number, TileCheck>;
  problems: Problem[];
}

/**
 * A valid word of 3+ letters: what rule 3 asks every tile to be part of. Two-letter words are
 * allowed in the grid but never count on their own.
 */
export const isLongWord = (r: CheckedRun) => r.valid && r.ids.length >= 3;

/** Every tile in a valid word of 3+ letters, including any that are also in a non-word. */
export const longWordTiles = (runs: readonly CheckedRun[]): Set<number> =>
  new Set(runs.filter(isLongWord).flatMap((r) => r.ids));

/** Every maximal run of 2+ adjacent tiles, across and down. */
export function findRuns(tiles: readonly PlacedTile[]): Run[] {
  const at = new Map<string, PlacedTile>();
  for (const t of tiles) at.set(posKey(t), t);
  const runs: Run[] = [];

  for (const [dir, dr, dc] of [
    ['across', 0, 1],
    ['down', 1, 0],
  ] as const) {
    for (const t of tiles) {
      // Only start at the first tile of a run: the cell before it must be empty.
      if (at.has(posKey({ row: t.row - dr, col: t.col - dc }))) continue;
      const run: PlacedTile[] = [];
      let cur: PlacedTile | undefined = t;
      while (cur) {
        run.push(cur);
        cur = at.get(posKey({ row: cur.row + dr, col: cur.col + dc }));
      }
      if (run.length >= 2) {
        runs.push({
          word: run.map((x) => x.letter).join(''),
          dir,
          ids: run.map((x) => x.id),
          start: { row: t.row, col: t.col },
        });
      }
    }
  }
  return runs;
}

function isConnected(tiles: readonly PlacedTile[]): boolean {
  if (tiles.length === 0) return true;
  const keys = new Set(tiles.map(posKey));
  const seen = new Set<string>([posKey(tiles[0])]);
  const queue: Pos[] = [tiles[0]];
  while (queue.length) {
    const { row, col } = queue.shift()!;
    for (const n of [
      { row: row - 1, col },
      { row: row + 1, col },
      { row, col: col - 1 },
      { row, col: col + 1 },
    ]) {
      const k = posKey(n);
      if (keys.has(k) && !seen.has(k)) {
        seen.add(k);
        queue.push(n);
      }
    }
  }
  return seen.size === keys.size;
}

/**
 * Check a grid. `totalTiles` is how many tiles the roll has (12 in play); fewer placed means
 * not solved. Tile states: `valid` if in a valid run of 3+ letters and in no run that isn't a word;
 * else `invalid` if in any run (a non-word, or only a 2-letter word, which never satisfies rule 3 on
 * its own); else `idle`. So every tile is `valid` exactly when the grid meets rules 2 and 3.
 */
export function validateGrid(
  tiles: readonly PlacedTile[],
  totalTiles: number,
  isWord: (word: string) => boolean
): GridResult {
  const problems: Problem[] = [];
  const runs: CheckedRun[] = findRuns(tiles).map((r) => ({ ...r, valid: isWord(r.word) }));

  if (tiles.length < totalTiles)
    problems.push({ kind: 'unplaced', count: totalTiles - tiles.length });

  const inLong = longWordTiles(runs);
  const inRun = new Set<number>();
  const inNonWord = new Set<number>();
  for (const r of runs) {
    r.ids.forEach((id) => inRun.add(id));
    if (!r.valid) {
      problems.push({ kind: 'not-a-word', word: r.word });
      r.ids.forEach((id) => inNonWord.add(id));
    }
  }

  const tileStates: Record<number, TileCheck> = {};
  const short: number[] = [];
  for (const t of tiles) {
    // One non-word makes a tile invalid, even if its other run is a word. Two-letter words never
    // make a tile valid.
    const ok = inLong.has(t.id) && !inNonWord.has(t.id);
    tileStates[t.id] = ok ? 'valid' : inRun.has(t.id) ? 'invalid' : 'idle';
    if (!inLong.has(t.id)) short.push(t.id);
  }
  if (short.length) problems.push({ kind: 'no-long-word', ids: short });

  if (!isConnected(tiles)) problems.push({ kind: 'disconnected' });

  return { solved: tiles.length > 0 && problems.length === 0, runs, tileStates, problems };
}
