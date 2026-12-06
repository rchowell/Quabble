import type { RolledDie } from '@/game/dice';
import { nearestOpenCell } from '@/game/dragTarget';

/**
 * Board model. RULES.md sets no board size; BOARD_SIZE is a UI decision (the visible grid).
 * Nothing in the rules logic depends on it.
 */
export const BOARD_SIZE = 9;

export interface Pos {
  row: number;
  col: number;
}

/** Where each die (by id) sits: a cell, or `null` for the tray. */
export type Placements = Record<number, Pos | null>;

export interface PlacedTile extends Pos {
  id: number;
  letter: string;
}

export const posKey = (p: Pos) => `${p.row},${p.col}`;

export function emptyPlacements(dice: readonly RolledDie[]): Placements {
  return Object.fromEntries(dice.map((d) => [d.id, null]));
}

/** The tiles that are on the board. */
export function placedTiles(dice: readonly RolledDie[], placements: Placements): PlacedTile[] {
  const out: PlacedTile[] = [];
  for (const d of dice) {
    const p = placements[d.id];
    if (p) out.push({ id: d.id, letter: d.letter, row: p.row, col: p.col });
  }
  return out;
}

/** Die id at each occupied cell, keyed by "row,col". */
export function occupancy(placements: Placements): Map<string, number> {
  const m = new Map<string, number>();
  for (const [id, p] of Object.entries(placements)) if (p) m.set(posKey(p), Number(id));
  return m;
}

/**
 * Put a die on a cell. If the cell holds another die, the two swap places: the other die moves
 * to where this one came from (its cell, or the tray).
 */
export function placeAt(placements: Placements, dieId: number, pos: Pos): Placements {
  const from = placements[dieId] ?? null;
  const occupant = occupancy(placements).get(posKey(pos));
  const next = { ...placements, [dieId]: { row: pos.row, col: pos.col } };
  if (occupant !== undefined && occupant !== dieId) next[occupant] = from;
  return next;
}

/**
 * Put a die on a cell without disturbing any other die (the "Swap tiles" setting off). If another
 * die holds the cell, this one goes to the nearest open cell instead, measured from (fx, fy) in
 * cell units (default: the cell's centre). The die's own cell counts as open. If the board is
 * somehow full, falls back to `placeAt`.
 */
export function placeNearestOpen(
  placements: Placements,
  dieId: number,
  pos: Pos,
  size: number,
  fx = pos.col + 0.5,
  fy = pos.row + 0.5,
): Placements {
  const occupied = occupancy(placements);
  const occupant = occupied.get(posKey(pos));
  if (occupant === undefined || occupant === dieId) return placeAt(placements, dieId, pos);
  const blocked: boolean[] = Array.from({ length: size * size }, () => false);
  for (const [key, id] of occupied) {
    if (id === dieId) continue;
    const [row, col] = key.split(',').map(Number);
    blocked[row * size + col] = true;
  }
  const cell = nearestOpenCell(blocked, size, fx, fy);
  if (cell < 0) return placeAt(placements, dieId, pos);
  return placeAt(placements, dieId, { row: Math.floor(cell / size), col: cell % size });
}

export function returnToTray(placements: Placements, dieId: number): Placements {
  return { ...placements, [dieId]: null };
}

export function clearAll(placements: Placements): Placements {
  return Object.fromEntries(Object.keys(placements).map((id) => [id, null]));
}

/**
 * Send back only the tiles not marked `valid` in `states` (tiles in no valid 3+ letter word). If
 * every tile on the board is valid, or none is, everything goes back (same as `clearAll`).
 */
export function clearInvalid(placements: Placements, states: Record<number, string>): Placements {
  const onBoard = Object.keys(placements)
    .map(Number)
    .filter((id) => placements[id]);
  const invalid = onBoard.filter((id) => states[id] !== 'valid');
  if (invalid.length === 0 || invalid.length === onBoard.length) return clearAll(placements);
  const next = { ...placements };
  for (const id of invalid) next[id] = null;
  return next;
}
