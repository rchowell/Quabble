import type { RolledDie } from '@/game/dice';
import { nearestOpenSlot } from '@/game/dragTarget';
import type { Placements } from '@/game/grid';

/** Slots per tray row. */
export const TRAY_COLS = 6;

/**
 * The tray: a fixed row of slots (one per die), each holding a die id or `null`. Slots never move;
 * tiles have no home slot. Invariant: every die is either on the board or in exactly one slot.
 */
export type Tray = readonly (number | null)[];

/** A fresh roll: each die in its own index slot. */
export function initialTray(dice: readonly RolledDie[]): (number | null)[] {
  return dice.map((d) => d.id);
}

/**
 * Bring the tray in line with `placements`: empty the slots of dice now on the board, and put dice
 * that left the board into a free slot, preferring slots just vacated (so a tray tile swapped onto
 * the board trades places with the board tile), then the first empty slot.
 */
export function syncTray(tray: Tray, placements: Placements): (number | null)[] {
  const next = [...tray];
  const freed: number[] = [];
  const present = new Set<number>();
  next.forEach((id, i) => {
    if (id === null) return;
    if (placements[id] || present.has(id)) {
      next[i] = null;
      freed.push(i);
    } else {
      present.add(id);
    }
  });
  for (const key of Object.keys(placements)) {
    const id = Number(key);
    if (placements[id] || present.has(id)) continue;
    let slot = freed.shift() ?? -1;
    if (slot < 0 || next[slot] !== null) slot = next.indexOf(null);
    if (slot < 0) continue; // no room: can't happen with one slot per die
    next[slot] = id;
    present.add(id);
  }
  return next;
}

export interface TrayDrop {
  tray: (number | null)[];
  placements: Placements;
  /** The slot the die ended up in. */
  slot: number;
}

/**
 * Put die `id` (from the board or another slot) into tray slot `target`, or -1 for "the tray, no
 * particular slot" (back to its own slot if it came from the tray, else the first empty one).
 * If another die holds `target`: with `swap` they trade places (the other die goes where this one
 * came from, slot or board cell); without, this die takes the nearest empty slot instead.
 */
export function dropInTray(
  tray: Tray,
  placements: Placements,
  id: number,
  target: number,
  swap: boolean
): TrayDrop {
  const from = tray.indexOf(id);
  const fromPos = placements[id] ?? null;
  const next = [...tray];
  const nextPlacements: Placements = { ...placements, [id]: null };
  if (from >= 0) next[from] = null;

  const occupant = target >= 0 && target < tray.length ? tray[target] : null;
  let slot: number;
  if (target < 0 || target >= tray.length) {
    slot = from >= 0 ? from : next.indexOf(null);
  } else if (occupant === null || occupant === id) {
    slot = target;
  } else if (swap) {
    slot = target;
    if (from >= 0) next[from] = occupant;
    else nextPlacements[occupant] = fromPos;
  } else {
    slot = nearestOpenSlot(
      next.map((d) => d !== null),
      TRAY_COLS,
      target
    );
  }
  if (slot < 0) return { tray: [...tray], placements, slot: from };
  next[slot] = id;
  return { tray: next, placements: nextPlacements, slot };
}

function sameTray(a: Tray, b: Tray): boolean {
  return a.length === b.length && a.every((v, i) => v === b[i]);
}

/** Randomly rearrange the tiles among the slots (Fisher–Yates), differing from `tray` when it can. */
export function shuffleTray(tray: Tray, random: () => number = Math.random): (number | null)[] {
  const tiles = tray.filter((v) => v !== null).length;
  if (tiles === 0 || (tiles === tray.length && tray.length < 2)) return [...tray];
  for (let attempt = 0; attempt < 10; attempt++) {
    const next = [...tray];
    for (let i = next.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [next[i], next[j]] = [next[j], next[i]];
    }
    if (!sameTray(next, tray)) return next;
  }
  // A degenerate random source: rotate by one so the press still visibly does something.
  return [...tray.slice(1), tray[0]];
}

/**
 * True if `tray` is a valid saved tray for `n` dice: `n` slots of distinct die ids or null, holding
 * exactly the dice that aren't on the board.
 */
export function isValidTray(
  tray: unknown,
  placements: Placements,
  n: number
): tray is (number | null)[] {
  if (!Array.isArray(tray) || tray.length !== n) return false;
  const seen = new Set<number>();
  for (const v of tray) {
    if (v === null) continue;
    if (!Number.isInteger(v) || v < 0 || v >= n || seen.has(v)) return false;
    seen.add(v);
  }
  for (let id = 0; id < n; id++) {
    if (!!placements[id] === seen.has(id)) return false;
  }
  return true;
}
