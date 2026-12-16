import { DICE, type RolledDie } from '@/game/dice';
import { BOARD_SIZE, posKey, type Placements } from '@/game/grid';
import { initialTray, isValidTray, syncTray } from '@/game/tray';

/** The game in progress, as kept between launches. */
export interface SavedGame {
  dice: RolledDie[];
  placements: Placements;
  /** What each fixed tray slot holds (see `tray.ts`). Older saves lack it; it's rebuilt. */
  tray: (number | null)[];
}

/**
 * Rebuild a saved game from storage, or null if it isn't a real roll of all 12 dice with sane
 * placements. Placements are rebuilt from the dice ids only, so stray keys can't reach the board.
 */
export function parseSave(s: unknown): SavedGame | null {
  if (!s || typeof s !== 'object') return null;
  const { dice, placements, tray } = s as Partial<SavedGame>;
  if (
    !Array.isArray(dice) ||
    dice.length !== DICE.length ||
    !placements ||
    typeof placements !== 'object'
  ) {
    return null;
  }
  const diceOk = dice.every(
    (d, i) =>
      d && d.id === i && d.die === i && typeof d.letter === 'string' && DICE[i].includes(d.letter)
  );
  if (!diceOk) return null;
  const clean: Placements = {};
  const cells = new Set<string>();
  for (const d of dice) {
    const p = placements[d.id];
    if (p == null) {
      clean[d.id] = null;
      continue;
    }
    if (!Number.isInteger(p.row) || !Number.isInteger(p.col)) return null;
    if (p.row < 0 || p.col < 0 || p.row >= BOARD_SIZE || p.col >= BOARD_SIZE) return null;
    if (cells.has(posKey(p))) return null;
    cells.add(posKey(p));
    clean[d.id] = { row: p.row, col: p.col };
  }
  return {
    dice: dice.map((d) => ({ id: d.id, die: d.die, letter: d.letter })),
    placements: clean,
    tray: isValidTray(tray, clean, dice.length) ? [...tray] : syncTray(initialTray(dice), clean),
  };
}
