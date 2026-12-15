import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { DICE, rollDice, type RolledDie } from '@/game/dice';
import { useDictionary } from '@/game/dictionary';
import {
  BOARD_SIZE,
  clearAll,
  clearLoose,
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
import {
  findRuns,
  longWordTiles,
  validateGrid,
  type CheckedRun,
  type GridResult,
} from '@/game/validate';
import { formatDefinition, newlyPlayed, nextTileRun, runKey } from '@/game/wordInfo';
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

interface Options {
  /** Placing a tile on another swaps them; off, it goes to the nearest open cell. */
  swapTiles?: boolean;
  /**
   * Tapping a placed tile shows its word (`reading`) instead of picking it up; placed tiles move by
   * dragging, or by `pickUp`. On while definitions are shown.
   */
  tapReads?: boolean;
}

/**
 * Play state for one round: the roll, where each tile sits, the selected tile (tap-to-place),
 * the live grid check, and the word whose definition is showing. The game in progress is saved
 * between launches.
 */
export function useGame(boardSize: number, { swapTiles = false, tapReads = false }: Options = {}) {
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
  /** The word whose definition is showing (see `runKey`): the last one played or tapped. */
  const [shownKey, setShownKey] = useState<string | null>(null);
  /**
   * Runs at the last check, to tell which words a move formed. Null until the first check of a
   * roll, so opening a saved game (or a new or replayed roll) doesn't count as playing its words.
   */
  const prevRuns = useRef<CheckedRun[] | null>(null);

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
        const played = prevRuns.current ? newlyPlayed(prevRuns.current, result.runs) : null;
        prevRuns.current = result.runs;
        setChecked({ tiles, result });
        setCheckFailed(false);
        if (played) setShownKey(runKey(played));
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

  /** A new round begins (new roll or replay): forget the selection, the check and the word shown. */
  const resetRound = useCallback(() => {
    setRollId((n) => n + 1);
    setSelected(null);
    setChecked(null);
    setCheckFailed(false);
    setShownKey(null);
    prevRuns.current = null;
  }, []);

  const newRoll = useCallback(() => {
    setGame(freshGame());
    resetRound();
  }, [resetRound]);

  /** Start the round over with the same roll: every tile back in the tray, in its first order. */
  const restart = useCallback(() => {
    setGame((g) => ({ ...g, placements: emptyPlacements(g.dice), tray: initialTray(g.dice) }));
    resetRound();
  }, [resetRound]);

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
   * Reset: send back the tiles that aren't in a valid 3+ letter word; if all are (or none are),
   * send back everything. So a second press clears the board. A word stays whole even if a stray
   * tile beside it makes a non-word and fades some of its tiles (`tileStates`). Until the check for
   * the current tiles lands, it clears everything rather than trust a stale check.
   */
  const clearBoard = useCallback(() => {
    const keep = checked?.tiles === tiles ? longWordTiles(checked.result.runs) : null;
    update((p) => (keep ? clearLoose(p, keep) : clearAll(p)));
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

  /**
   * Tap a board cell: place the selected tile there (swapping). With nothing selected, a tap on a
   * tile shows its next word (`tapReads`) or picks it up.
   */
  const pressCell = useCallback(
    (pos: Pos) => {
      const occupant = occupied.get(posKey(pos));
      if (selected === null) {
        if (occupant === undefined) return;
        if (tapReads) {
          const run = nextTileRun(result?.runs ?? [], occupant, shownKey);
          if (!run) return;
          setShownKey(runKey(run));
        } else {
          setSelected(occupant);
        }
        haptics.select();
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
    [occupied, selected, tapReads, result, shownKey, update, place, haptics]
  );

  /** Select a placed tile to move it by tapping: the accessible stand-in for a drag when taps read. */
  const pickUp = useCallback(
    (id: number) => {
      setSelected(id);
      haptics.select();
    },
    [haptics]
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

  /**
   * The word showing in the definition strip, with what it means on one line; null once the word
   * is no longer on the board. Every word on the board has been looked up, so its definition is
   * cached.
   */
  const reading = useMemo(() => {
    const run = result?.runs.find((r) => runKey(r) === shownKey);
    if (!run) return null;
    return {
      word: run.word,
      definition: formatDefinition(dictionary.definitionOf(run.word) ?? ''),
    };
  }, [result, shownKey, dictionary]);

  return {
    dice,
    rollId,
    placements,
    tray,
    trayBlocked,
    occupied,
    blocked,
    selected,
    tapReads,
    tileStates: result?.tileStates ?? {},
    solved,
    checkFailed,
    retryCheck,
    reading,
    newRoll,
    restart,
    clearBoard,
    shuffleTray,
    pressTrayTile,
    pressTraySlot,
    pressCell,
    pickUp,
    pressTray,
    drop,
  };
}

export type Game = ReturnType<typeof useGame>;
