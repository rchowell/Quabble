import { useCallback, useEffect, useMemo, useState } from 'react';

import { DICE, rollDice, type RolledDie } from '@/game/dice';
import { useDictionary } from '@/game/dictionary';
import {
  BOARD_SIZE,
  clearAll,
  clearInvalid,
  emptyPlacements,
  occupancy,
  placeAt,
  placeNearestOpen,
  placedTiles,
  posKey,
  returnToTray,
  type PlacedTile,
  type Placements,
  type Pos,
} from '@/game/grid';
import {
  dropInTray,
  initialTray,
  isValidTray,
  shuffleTray as shuffled,
  syncTray,
} from '@/game/tray';
import { findRuns, validateGrid, type GridResult } from '@/game/validate';
import { useHaptics } from '@/hooks/useHaptics';
import { loadJSON, saveJSON } from '@/state/storage';

const STORAGE_KEY = 'quabble.game.v1';

interface SavedGame {
  dice: RolledDie[];
  placements: Placements;
  /** What each fixed tray slot holds (see `tray.ts`). Older saves lack it; it's rebuilt. */
  tray: (number | null)[];
}

/**
 * Rebuild a saved game from storage, or null if it isn't a real roll of all 12 dice with sane
 * placements. Placements are rebuilt from the dice ids only, so stray keys can't reach the board.
 */
function parseSave(s: unknown): SavedGame | null {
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

function freshGame(): SavedGame {
  const dice = rollDice();
  return { dice, placements: emptyPlacements(dice), tray: initialTray(dice) };
}

/** A grid result, tagged with the exact tiles it was computed for. */
interface Checked {
  tiles: readonly PlacedTile[];
  result: GridResult;
}

/**
 * Play state for one round: the roll, where each tile sits, the selected tile (tap-to-place),
 * and the live grid check. The game in progress is saved between launches.
 */
export function useGame(boardSize: number, { swapTiles = false }: { swapTiles?: boolean } = {}) {
  const dictionary = useDictionary();
  const haptics = useHaptics();

  const [game, setGame] = useState<SavedGame>(() => {
    return parseSave(loadJSON<unknown>(STORAGE_KEY, null)) ?? freshGame();
  });
  const [rollId, setRollId] = useState(0);
  const [selected, setSelected] = useState<number | null>(null);
  const [checked, setChecked] = useState<Checked | null>(null);
  /** Set when the last word lookup failed; bumping `retryToken` re-runs the check. */
  const [checkFailed, setCheckFailed] = useState(false);
  const [retryToken, setRetryToken] = useState(0);

  const { dice, placements, tray } = game;
  /** Filled tray slots: what a drag into the tray must avoid when not swapping. */
  const trayBlocked = useMemo(() => tray.map((id) => id !== null), [tray]);
  const tiles = useMemo(() => placedTiles(dice, placements), [dice, placements]);
  const occupied = useMemo(() => occupancy(placements), [placements]);
  /** Occupied cells, indexed row * boardSize + col: what a drag must avoid when not swapping. */
  const blocked = useMemo(() => {
    const b: boolean[] = Array.from({ length: boardSize * boardSize }, () => false);
    for (const t of tiles) b[t.row * boardSize + t.col] = true;
    return b;
  }, [tiles, boardSize]);

  // Live check: look up any new words, then validate. Until a lookup lands, the previous states
  // stay on screen; `solved` only counts for the current tiles.
  useEffect(() => {
    let cancelled = false;
    const words = findRuns(tiles).map((r) => r.word);
    dictionary
      .lookup(words)
      .then(() => {
        if (cancelled) return;
        const result = validateGrid(tiles, dice.length, (w) => dictionary.isWordCached(w) === true);
        setChecked({ tiles, result });
        setCheckFailed(false);
      })
      .catch((e) => {
        console.warn('Dictionary lookup failed', e);
        if (!cancelled) setCheckFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, [tiles, dice.length, dictionary, retryToken]);

  const retryCheck = useCallback(() => setRetryToken((n) => n + 1), []);

  const result = checked?.result;
  const solved = checked?.tiles === tiles && !!result?.solved;

  // Keep the game in progress; forget it once solved so the next visit starts a new roll.
  useEffect(() => {
    saveJSON(STORAGE_KEY, solved ? null : game);
  }, [game, solved]);

  /** Change the board; tiles leaving or joining it get their tray slots updated to match. */
  const update = useCallback((fn: (p: Placements) => Placements) => {
    setGame((g) => {
      const next = fn(g.placements);
      return { ...g, placements: next, tray: syncTray(g.tray, next) };
    });
  }, []);

  const newRoll = useCallback(() => {
    setGame(freshGame());
    setRollId((n) => n + 1);
    setSelected(null);
    setChecked(null);
    setCheckFailed(false);
  }, []);

  /** Start the round over with the same roll: every tile back in the tray, in its first order. */
  const restart = useCallback(() => {
    setGame((g) => ({ ...g, placements: emptyPlacements(g.dice), tray: initialTray(g.dice) }));
    setRollId((n) => n + 1);
    setSelected(null);
    setChecked(null);
    setCheckFailed(false);
  }, []);

  /** Rearrange the tiles in the tray at random. */
  const shuffleTray = useCallback(() => {
    setGame((g) => ({ ...g, tray: shuffled(g.tray) }));
    setSelected(null);
  }, []);

  /**
   * Put a tile into tray slot `slot` (-1: no particular slot). Returns the slot it lands in. Follows
   * the Swap tiles setting when the slot is taken: trade places, or take the nearest empty slot.
   */
  const sendToTray = useCallback(
    (id: number, slot: number) => {
      const landed = dropInTray(game.tray, game.placements, id, slot, swapTiles).slot;
      setGame((g) => {
        const r = dropInTray(g.tray, g.placements, id, slot, swapTiles);
        return { ...g, tray: r.tray, placements: r.placements };
      });
      return landed;
    },
    [game, swapTiles]
  );

  /**
   * Reset: send back the tiles that aren't part of a valid word; if all are valid (or none are),
   * send back everything. So a second press clears the board. Until the check for the current
   * tiles lands, it clears everything rather than trust a stale check.
   */
  const clearBoard = useCallback(() => {
    const states = checked?.tiles === tiles ? checked.result.tileStates : null;
    update((p) => (states ? clearInvalid(p, states) : clearAll(p)));
    setSelected(null);
  }, [update, checked, tiles]);

  const inBounds = useCallback(
    (p: Pos) => p.row >= 0 && p.col >= 0 && p.row < boardSize && p.col < boardSize,
    [boardSize]
  );

  /** Put a tile on a cell: swap with any occupant, or (Swap tiles off) take the nearest open cell. */
  const place = useCallback(
    (p: Placements, id: number, pos: Pos) =>
      swapTiles ? placeAt(p, id, pos) : placeNearestOpen(p, id, pos, boardSize),
    [swapTiles, boardSize]
  );

  /** Tap a tile in the tray: select it, or deselect it if it was already selected. */
  const pressTrayTile = useCallback(
    (id: number) => {
      setSelected((s) => (s === id ? null : id));
      haptics.select();
    },
    [haptics]
  );

  /** Tap a board cell: place the selected tile there (swapping), or pick up the tile on it. */
  const pressCell = useCallback(
    (pos: Pos) => {
      const occupant = occupied.get(posKey(pos));
      if (selected === null) {
        if (occupant !== undefined) {
          setSelected(occupant);
          haptics.select();
        }
        return;
      }
      if (occupant === selected) {
        setSelected(null);
        return;
      }
      update((p) => place(p, selected, pos));
      setSelected(null);
      haptics.tap();
    },
    [occupied, selected, update, place, haptics]
  );

  /** Tap the tray area: send the selected board tile back. */
  const pressTray = useCallback(() => {
    if (selected === null) return;
    if (!placements[selected]) {
      setSelected(null); // a tray tile was selected: tapping the tray cancels it
      return;
    }
    update((p) => returnToTray(p, selected));
    setSelected(null);
    haptics.tap();
  }, [selected, placements, update, haptics]);

  /** Tap an empty tray slot: move the selected tile into it. */
  const pressTraySlot = useCallback(
    (slot: number) => {
      if (selected === null) return;
      sendToTray(selected, slot);
      setSelected(null);
      haptics.tap();
    },
    [selected, sendToTray, haptics]
  );

  /**
   * Drag finished: drop on a board cell, or anywhere else into the tray: slot `slot` if it was
   * dropped on one (-1 otherwise). Returns the tray slot it landed in, or -1 for the board.
   */
  const drop = useCallback(
    (id: number, pos: Pos | null, slot = -1): number => {
      setSelected(null);
      haptics.tap();
      // The drag layer already steered the drop to an open cell; `place` guards against a race.
      if (pos && inBounds(pos)) {
        update((p) => place(p, id, pos));
        return -1;
      }
      return sendToTray(id, slot);
    },
    [inBounds, update, place, sendToTray, haptics]
  );

  /** Distinct valid words in the grid, longest first. */
  const words = useMemo(() => {
    if (!result) return [];
    const ws = result.runs.filter((r) => r.valid).map((r) => r.word);
    return [...new Set(ws)].sort((a, b) => b.length - a.length || a.localeCompare(b));
  }, [result]);

  return {
    dice,
    rollId,
    placements,
    tray,
    trayBlocked,
    occupied,
    blocked,
    selected,
    tileStates: result?.tileStates ?? {},
    solved,
    checkFailed,
    retryCheck,
    words,
    newRoll,
    restart,
    clearBoard,
    shuffleTray,
    pressTrayTile,
    pressTraySlot,
    pressCell,
    pressTray,
    drop,
    define: dictionary.define,
  };
}

export type Game = ReturnType<typeof useGame>;
