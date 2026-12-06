import { describe, expect, it } from '@jest/globals';

import { rollDice } from '@/game/dice';
import type { Placements } from '@/game/grid';
import { dropInTray, initialTray, isValidTray, shuffleTray, syncTray } from '@/game/tray';

const P = (on: Record<number, [number, number]>, n = 12): Placements =>
  Object.fromEntries(
    Array.from({ length: n }, (_, id) => [id, on[id] ? { row: on[id][0], col: on[id][1] } : null])
  );

// A 12-slot tray with dice 0 and 1 on the board (their slots empty).
const tray = [null, null, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
const placed = P({ 0: [0, 0], 1: [0, 1] });

describe('initialTray', () => {
  it('puts each die in its own index slot', () => {
    expect(initialTray(rollDice(() => 0))).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);
  });
});

describe('dropInTray', () => {
  it('puts a board tile into any empty slot', () => {
    const t = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, null, null];
    const r = dropInTray(t, placed, 0, 11, false);
    expect(r.slot).toBe(11);
    expect(r.tray[11]).toBe(0);
    expect(r.placements[0]).toBeNull();
  });

  it('moves a tray tile to another empty slot, leaving its old slot empty', () => {
    const r = dropInTray(tray, placed, 5, 0, false);
    expect(r.tray[0]).toBe(5);
    expect(r.tray[5]).toBeNull();
  });

  it('with swap, trades places with a tray tile in the target slot', () => {
    const r = dropInTray(tray, placed, 2, 7, true);
    expect(r.tray[7]).toBe(2);
    expect(r.tray[2]).toBe(7);
  });

  it('with swap, sends the target slot tile to the board cell the dragged tile came from', () => {
    const r = dropInTray(tray, placed, 0, 7, true);
    expect(r.tray[7]).toBe(0);
    expect(r.placements[0]).toBeNull();
    expect(r.placements[7]).toEqual({ row: 0, col: 0 });
  });

  it('without swap, takes the nearest empty slot instead of displacing a tile', () => {
    // Slots 0 and 1 are empty; dropping die 0 on slot 2 lands in slot 1.
    const r = dropInTray(tray, placed, 0, 2, false);
    expect(r.slot).toBe(1);
    expect(r.tray[2]).toBe(2);
  });

  it('with no target, returns a tray tile to its own slot and a board tile to the first empty', () => {
    expect(dropInTray(tray, placed, 5, -1, false).slot).toBe(5);
    expect(dropInTray(tray, placed, 1, -1, false).slot).toBe(0);
  });

  it('keeps the tray valid', () => {
    const r = dropInTray(tray, placed, 0, 7, true);
    expect(isValidTray(r.tray, r.placements, 12)).toBe(true);
  });
});

describe('syncTray', () => {
  it('empties the slots of tiles moved to the board', () => {
    const r = syncTray(initialTray(rollDice(() => 0)), placed);
    expect(r[0]).toBeNull();
    expect(r[1]).toBeNull();
  });

  it('gives a tile knocked off the board the slot just vacated', () => {
    // Die 2 (slot 2) swapped onto die 0's cell: die 0 is back in the tray.
    const next = P({ 2: [0, 0], 1: [0, 1] });
    expect(syncTray(tray, next)[2]).toBe(0);
  });

  it('puts returning tiles into the first empty slots', () => {
    const t = [2, null, 3, 4, 5, 6, 7, 8, 9, 10, 11, null];
    expect(syncTray(t, P({}))).toEqual([2, 0, 3, 4, 5, 6, 7, 8, 9, 10, 11, 1]);
  });
});

describe('shuffleTray', () => {
  it('rearranges the same tiles', () => {
    const r = shuffleTray([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);
    expect([...r].sort((a, b) => a! - b!)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);
  });

  it('always changes the order when it can', () => {
    // random() → 0.999 makes Fisher–Yates swap each item with itself: the identity.
    expect(shuffleTray([0, 1, 2, 3], () => 0.999)).not.toEqual([0, 1, 2, 3]);
  });
});

describe('isValidTray', () => {
  it('accepts a tray holding exactly the off-board dice', () => {
    expect(isValidTray(tray, placed, 12)).toBe(true);
  });

  it('rejects missing, duplicate, on-board or out-of-range ids', () => {
    expect(isValidTray([null, null, 2, 3, 4, 5, 6, 7, 8, 9, 10, null], placed, 12)).toBe(false);
    expect(isValidTray([2, null, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11], placed, 12)).toBe(false);
    expect(isValidTray([0, null, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11], placed, 12)).toBe(false);
    expect(isValidTray([12, null, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11], placed, 12)).toBe(false);
    expect(isValidTray(null, placed, 12)).toBe(false);
  });
});
