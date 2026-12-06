import { describe, expect, it } from '@jest/globals';

import { rollDice } from '@/game/dice';
import {
  clearAll,
  clearInvalid,
  emptyPlacements,
  placeAt,
  placedTiles,
  placeNearestOpen,
  returnToTray,
} from '@/game/grid';

const dice = rollDice(() => 0);

describe('grid', () => {
  it('starts with every tile in the tray', () => {
    expect(placedTiles(dice, emptyPlacements(dice))).toEqual([]);
  });

  it('places a tile', () => {
    const p = placeAt(emptyPlacements(dice), 0, { row: 2, col: 3 });
    expect(p[0]).toEqual({ row: 2, col: 3 });
  });

  it('dropping a tray tile on an occupied cell sends the occupant to the tray', () => {
    let p = placeAt(emptyPlacements(dice), 0, { row: 0, col: 0 });
    p = placeAt(p, 1, { row: 0, col: 0 });
    expect(p[1]).toEqual({ row: 0, col: 0 });
    expect(p[0]).toBeNull();
  });

  it('moving a board tile onto another swaps them', () => {
    let p = placeAt(emptyPlacements(dice), 0, { row: 0, col: 0 });
    p = placeAt(p, 1, { row: 1, col: 1 });
    p = placeAt(p, 0, { row: 1, col: 1 });
    expect(p[0]).toEqual({ row: 1, col: 1 });
    expect(p[1]).toEqual({ row: 0, col: 0 });
  });

  it('placing a tile on its own cell changes nothing', () => {
    const p = placeAt(emptyPlacements(dice), 0, { row: 0, col: 0 });
    expect(placeAt(p, 0, { row: 0, col: 0 })).toEqual(p);
  });

  it('returns a tile to the tray and clears the board', () => {
    let p = placeAt(emptyPlacements(dice), 0, { row: 0, col: 0 });
    p = placeAt(p, 1, { row: 0, col: 1 });
    expect(returnToTray(p, 0)[0]).toBeNull();
    expect(placedTiles(dice, clearAll(p))).toEqual([]);
  });

  describe('placeNearestOpen (Swap tiles off)', () => {
    it('places on an empty cell like placeAt', () => {
      const p = placeNearestOpen(emptyPlacements(dice), 0, { row: 2, col: 3 }, 9);
      expect(p[0]).toEqual({ row: 2, col: 3 });
    });

    it('sends a tray tile dropped on another tile to the nearest open cell, leaving the other alone', () => {
      let p = placeAt(emptyPlacements(dice), 0, { row: 4, col: 4 });
      p = placeNearestOpen(p, 1, { row: 4, col: 4 }, 9, 4.9, 4.5);
      expect(p[0]).toEqual({ row: 4, col: 4 });
      expect(p[1]).toEqual({ row: 4, col: 5 });
    });

    it('moves a board tile next to the one it was dropped on instead of swapping', () => {
      let p = placeAt(emptyPlacements(dice), 0, { row: 0, col: 0 });
      p = placeAt(p, 1, { row: 4, col: 4 });
      p = placeNearestOpen(p, 0, { row: 4, col: 4 }, 9, 4.1, 4.5);
      expect(p[1]).toEqual({ row: 4, col: 4 });
      expect(p[0]).toEqual({ row: 4, col: 3 });
    });

    it("counts the tile's own cell as open", () => {
      let p = placeAt(emptyPlacements(dice), 0, { row: 4, col: 5 });
      p = placeAt(p, 1, { row: 4, col: 4 });
      p = placeNearestOpen(p, 0, { row: 4, col: 4 }, 9, 4.9, 4.5);
      expect(p[0]).toEqual({ row: 4, col: 5 });
      expect(p[1]).toEqual({ row: 4, col: 4 });
    });

    it('measures from the cell centre by default (tap-to-place)', () => {
      let p = placeAt(emptyPlacements(dice), 0, { row: 4, col: 4 });
      p = placeNearestOpen(p, 1, { row: 4, col: 4 }, 9);
      expect(p[1]).toEqual({ row: 3, col: 4 }); // tie among neighbours: lowest index
    });
  });
});

describe('clearInvalid', () => {
  const board = () => {
    let p = emptyPlacements(dice);
    p = placeAt(p, 0, { row: 0, col: 0 });
    p = placeAt(p, 1, { row: 0, col: 1 });
    p = placeAt(p, 2, { row: 5, col: 5 });
    return p;
  };

  it('sends back only the tiles that are not valid', () => {
    const p = clearInvalid(board(), { 0: 'valid', 1: 'valid', 2: 'idle' });
    expect(p[0]).toEqual({ row: 0, col: 0 });
    expect(p[1]).toEqual({ row: 0, col: 1 });
    expect(p[2]).toBeNull();
  });

  it('treats tiles with no state as invalid', () => {
    const p = clearInvalid(board(), { 0: 'valid', 1: 'valid' });
    expect(p[2]).toBeNull();
    expect(p[0]).not.toBeNull();
  });

  it('sends everything back when every tile is valid', () => {
    expect(clearInvalid(board(), { 0: 'valid', 1: 'valid', 2: 'valid' })).toEqual(
      clearAll(board())
    );
  });

  it('sends everything back when no tile is valid', () => {
    expect(clearInvalid(board(), { 0: 'invalid', 1: 'invalid', 2: 'idle' })).toEqual(
      clearAll(board())
    );
  });
});
