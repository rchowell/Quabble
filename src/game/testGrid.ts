import type { PlacedTile } from '@/game/grid';

/**
 * Test helper: build tiles from rows like ['CAT', '..O']; '.' is empty. Ids follow reading order.
 * Lives outside `__tests__/` so jest doesn't run it as a test file.
 */
export function grid(rows: string[]): PlacedTile[] {
  const tiles: PlacedTile[] = [];
  rows.forEach((row, r) =>
    [...row].forEach((letter, c) => {
      if (letter !== '.') tiles.push({ id: tiles.length, letter, row: r, col: c });
    })
  );
  return tiles;
}
