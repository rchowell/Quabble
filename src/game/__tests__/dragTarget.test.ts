import { describe, expect, it } from '@jest/globals';

import {
  nearestOpenCell,
  nearestOpenSlot,
  nearestSlot,
  targetCell,
  targetOpenCell,
  type Rect,
} from '@/game/dragTarget';

// A 9×9 board of 10pt cells at (100, 200).
const rect: Rect = { x: 100, y: 200, width: 90, height: 90 };
const at = (col: number, row: number) => [100 + col * 10, 200 + row * 10] as const;

describe('targetCell', () => {
  it('maps a point inside the board to its cell', () => {
    const [x, y] = at(3.5, 2.5);
    expect(targetCell(rect, 9, x, y, -1)).toBe(2 * 9 + 3);
  });

  it('snaps a point just outside the board to the nearest edge cell', () => {
    expect(targetCell(rect, 9, ...at(-0.4, 4.5), -1)).toBe(4 * 9 + 0);
    expect(targetCell(rect, 9, ...at(9.3, 9.4), -1)).toBe(8 * 9 + 8);
  });

  it('returns -1 when clearly off the board', () => {
    expect(targetCell(rect, 9, ...at(-0.6, 4.5), -1)).toBe(-1);
    expect(targetCell(rect, 9, ...at(4.5, 9.6), -1)).toBe(-1);
  });

  it('keeps the current cell near its edge instead of flickering', () => {
    const current = 2 * 9 + 3;
    // Just past the right edge of (row 2, col 3): still col 3.
    expect(targetCell(rect, 9, ...at(4.2, 2.5), current)).toBe(current);
    // Without a current target the same point is col 4.
    expect(targetCell(rect, 9, ...at(4.2, 2.5), -1)).toBe(2 * 9 + 4);
    // Well past the margin it moves on.
    expect(targetCell(rect, 9, ...at(4.3, 2.5), current)).toBe(2 * 9 + 4);
  });

  it('returns -1 before the board is measured', () => {
    expect(targetCell({ x: 0, y: 0, width: 0, height: 0 }, 9, 5, 5, -1)).toBe(-1);
  });
});

/** A 9×9 blocked map with the given cells occupied. */
const blockedAt = (...cells: number[]) => {
  const b: boolean[] = Array.from({ length: 81 }, () => false);
  for (const c of cells) b[c] = true;
  return b;
};
const cell = (row: number, col: number) => row * 9 + col;

describe('nearestOpenCell', () => {
  it('picks the open cell on the side the point leans toward', () => {
    const blocked = blockedAt(cell(4, 4));
    expect(nearestOpenCell(blocked, 9, 4.9, 4.5)).toBe(cell(4, 5));
    expect(nearestOpenCell(blocked, 9, 4.1, 4.5)).toBe(cell(4, 3));
    expect(nearestOpenCell(blocked, 9, 4.5, 4.1)).toBe(cell(3, 4));
  });

  it('breaks ties by the lowest index', () => {
    // From the centre of (4,4), its four neighbours are equally near: (3,4) comes first.
    expect(nearestOpenCell(blockedAt(cell(4, 4)), 9, 4.5, 4.5)).toBe(cell(3, 4));
  });

  it('returns -1 when every cell is blocked', () => {
    expect(
      nearestOpenCell(
        Array.from({ length: 81 }, () => true),
        9,
        4.5,
        4.5
      )
    ).toBe(-1);
  });
});

describe('targetOpenCell', () => {
  it('matches targetCell when tiles swap (blocked is null)', () => {
    for (const p of [at(3.5, 2.5), at(-0.4, 4.5), at(4.5, 9.6)] as const) {
      expect(targetOpenCell(rect, 9, ...p, -1, null, -1)).toBe(targetCell(rect, 9, ...p, -1));
    }
  });

  it('passes an open cell through', () => {
    expect(targetOpenCell(rect, 9, ...at(3.5, 2.5), -1, blockedAt(cell(4, 4)), -1)).toBe(
      cell(2, 3)
    );
  });

  it("lands on the tile's own cell", () => {
    const own = cell(4, 4);
    expect(targetOpenCell(rect, 9, ...at(4.5, 4.5), -1, blockedAt(own), own)).toBe(own);
  });

  it('redirects from an occupied cell to the nearest open one', () => {
    const blocked = blockedAt(cell(4, 4), cell(4, 5));
    // Over (4,4), leaning right: (4,5) is taken too, so the nearest open cell is above or below.
    expect(targetOpenCell(rect, 9, ...at(4.9, 4.4), -1, blocked, -1)).toBe(cell(3, 4));
    // Leaning left: (4,3).
    expect(targetOpenCell(rect, 9, ...at(4.1, 4.5), -1, blocked, -1)).toBe(cell(4, 3));
  });

  it('treats the origin cell as open when redirecting', () => {
    // A tile at (4,5) dragged over its neighbour (4,4), leaning back toward home.
    const blocked = blockedAt(cell(4, 4), cell(4, 5));
    expect(targetOpenCell(rect, 9, ...at(4.9, 4.5), -1, blocked, cell(4, 5))).toBe(cell(4, 5));
  });

  it('keeps a redirected target that is about as near as the best', () => {
    const blocked = blockedAt(cell(4, 4));
    // Slightly right of centre: (4,5) is nearest, but (3,4) was the target and is nearly as near.
    expect(targetOpenCell(rect, 9, ...at(4.55, 4.5), cell(3, 4), blocked, -1)).toBe(cell(3, 4));
    expect(targetOpenCell(rect, 9, ...at(4.55, 4.5), -1, blocked, -1)).toBe(cell(4, 5));
  });
});

describe('nearestSlot', () => {
  // Two 40pt slots side by side with an 8pt gap.
  const slots: Rect[] = [
    { x: 0, y: 0, width: 40, height: 40 },
    { x: 48, y: 0, width: 40, height: 40 },
  ];

  it('picks the slot under the point', () => {
    expect(nearestSlot(slots, 20, 20, 10)).toBe(0);
    expect(nearestSlot(slots, 70, 20, 10)).toBe(1);
  });

  it('picks the nearer slot in the gap between two', () => {
    expect(nearestSlot(slots, 42, 20, 10)).toBe(0);
    expect(nearestSlot(slots, 46, 20, 10)).toBe(1);
  });

  it('accepts points within the margin and rejects points beyond it', () => {
    expect(nearestSlot(slots, 20, 48, 10)).toBe(0);
    expect(nearestSlot(slots, 20, 60, 10)).toBe(-1);
  });

  it('ignores unmeasured slots', () => {
    expect(nearestSlot([{ x: 0, y: 0, width: 0, height: 0 }], 0, 0, 10)).toBe(-1);
  });
});

describe('nearestOpenSlot', () => {
  // A 2×3 tray: slots 0 1 2 / 3 4 5.
  it('returns the target itself when open', () => {
    expect(nearestOpenSlot([false, false, false, false, false, false], 3, 4)).toBe(4);
  });

  it('finds the nearest open slot, preferring same row before diagonal', () => {
    expect(nearestOpenSlot([true, true, false, true, true, false], 3, 1)).toBe(2);
    expect(nearestOpenSlot([true, true, true, false, true, true], 3, 0)).toBe(3);
  });

  it('is -1 when every slot is blocked', () => {
    expect(nearestOpenSlot([true, true], 2, 0)).toBe(-1);
  });
});
