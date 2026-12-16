import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { DICE } from '@/game/dice';
import { useDictionary } from '@/game/dictionary';
import {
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
import { rollPuzzle } from '@/game/puzzle';
import {
  gameFromPuzzle,
  parseSave,
  puzzleInfoOf,
  type SavedGame,
  type SolutionInfo,
} from '@/game/savedGame';
import { solveRoll } from '@/game/solver';
import { dropInTray, initialTray, shuffleTray as shuffled, syncTray } from '@/game/tray';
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

/**
 * What the board and tray show while a roll is dealt: no tiles, and every tray slot empty. Its
 * fields are constants, so nothing derived from it changes until the roll arrives.
 */
const DEALING: SavedGame = {
  dice: [],
  placements: {},
  tray: DICE.map(() => null),
  puzzle: null,
};

const NO_SOLUTIONS: readonly SolutionInfo[] = [];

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
 * Play state for one round: dealing the roll, where each tile sits, the selected tile
 * (tap-to-place), the live grid check, the word whose definition is showing, and giving up. The
 * game in progress is saved between launches.
 */
export function useGame(boardSize: number, { swapTiles = false, tapReads = false }: Options = {}) {
  const dictionary = useDictionary();
  const haptics = useHaptics();

  /** The roll in play; null while a new one is dealt (the board and tray show empty). */
  const [round, setRound] = useState<SavedGame | null>(() =>
    parseSave(loadJSON<unknown>(STORAGE_KEY, null))
  );
  const game = round ?? DEALING;
  const dealing = round === null;
  /** A saved roll from before ratings: it plays at once, and is rated just after it shows. */
  const unrated = round !== null && round.puzzle === null;
  /** Changes when a roll arrives, and when the same roll is replayed (it restarts the tray's pop-in). */
  const [rollId, setRollId] = useState(0);
  /** The player showed the solutions, which ends the round (RULES.md, "Solutions"). */
  const [gaveUp, setGaveUp] = useState(false);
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

  const { dice, placements, tray, puzzle } = game;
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
    if (dealing) return;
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
  }, [dealing, tiles, dice.length, dictionary, retryToken]);

  const retryCheck = useCallback(() => setRetryToken((n) => n + 1), []);

  const result = checked?.result;
  const solved = !dealing && checked?.tiles === tiles && !!result?.solved;
  /** The round is over: solved, or given up. The board is locked. */
  const over = solved || gaveUp;

  // Keep the game in progress; forget it once over (or abandoned for a new roll), so the next
  // visit starts a new roll.
  useEffect(() => {
    saveJSON(STORAGE_KEY, round && !over ? round : null);
  }, [round, over]);

  /** Change the board; tiles leaving or joining it get their tray slots updated to match. */
  const update = useCallback((fn: (p: Placements) => Placements) => {
    setRound((g) => {
      if (!g) return g;
      const next = fn(g.placements);
      return { ...g, placements: next, tray: syncTray(g.tray, next) };
    });
  }, []);

  /**
   * A new round begins (new roll or replay): forget the selection, the check, the word shown and
   * giving up.
   */
  const resetRound = useCallback(() => {
    setSelected(null);
    setChecked(null);
    setCheckFailed(false);
    setShownKey(null);
    setGaveUp(false);
    prevRuns.current = null;
  }, []);

  // Deal a new roll, or rate a saved one. Solving blocks the JS thread (typically ~0.1 s on a
  // phone, rarely over a second; bench/README.md), so it waits for the board to reach the screen
  // first. While dealing, the board is empty and its wells pulse on the UI thread.
  useEffect(() => {
    if (!dealing && !unrated) return;
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const frame = requestAnimationFrame(() => {
      timer = setTimeout(() => {
        if (cancelled) return;
        if (dealing) {
          setRound(gameFromPuzzle(rollPuzzle()));
          setRollId((n) => n + 1);
          resetRound();
          return;
        }
        // About 1 roll in 140 has no solution: a saved one is swapped for a new roll.
        const info = puzzleInfoOf(solveRoll(dice.map((d) => d.letter)));
        setRound((r) => (r?.dice !== dice ? r : info ? { ...r, puzzle: info } : null));
      }, 0);
    });
    return () => {
      cancelled = true;
      cancelAnimationFrame(frame);
      if (timer !== undefined) clearTimeout(timer);
    };
  }, [dealing, unrated, dice, resetRound]);

  /** Deal a new roll: the board and tray empty while it's dealt and rated. */
  const newRoll = useCallback(() => {
    setRound(null);
    resetRound();
  }, [resetRound]);

  /** Start the round over with the same roll: every tile back in the tray, in its first order. */
  const restart = useCallback(() => {
    setRound((g) => g && { ...g, placements: emptyPlacements(g.dice), tray: initialTray(g.dice) });
    setRollId((n) => n + 1);
    resetRound();
  }, [resetRound]);

  /** Show the solutions: this ends the round, so the board locks (RULES.md, "Solutions"). */
  const giveUp = useCallback(() => {
    setGaveUp(true);
    setSelected(null);
  }, []);

  /** Drop the selection (a tile picked up for tap-to-place), if any. */
  const deselect = useCallback(() => setSelected(null), []);

  /** Rearrange the tiles in the tray at random. */
  const shuffleTray = useCallback(() => {
    setRound((g) => g && { ...g, tray: shuffled(g.tray) });
    setSelected(null);
  }, []);

  /**
   * Put a tile into tray slot `slot` (-1: no particular slot). Returns the slot it lands in. Follows
   * the Swap tiles setting when the slot is taken: trade places, or take the nearest empty slot.
   */
  const sendToTray = useCallback(
    (id: number, slot: number) => {
      const landed = dropInTray(tray, placements, id, slot, swapTiles).slot;
      setRound((g) => {
        if (!g) return g;
        const r = dropInTray(g.tray, g.placements, id, slot, swapTiles);
        return { ...g, tray: r.tray, placements: r.placements };
      });
      return landed;
    },
    [tray, placements, swapTiles]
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
   * dropped on one (-1 otherwise). Returns the tray slot it landed in, or -1 for the board. A tile
   * still in the air when the round ended (the player gave up mid-drag) stays where it was.
   */
  const drop = useCallback(
    (id: number, pos: Pos | null, slot = -1): number => {
      if (over) return tray.indexOf(id);
      setSelected(null);
      haptics.tap();
      // The drag layer already steered the drop to an open cell; `place` guards against a race.
      if (pos && inBounds(pos)) {
        update((p) => place(p, id, pos));
        return -1;
      }
      return sendToTray(id, slot);
    },
    [over, tray, inBounds, update, place, sendToTray, haptics]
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
    /** A roll is being dealt: the board and tray are empty, and actions do nothing. */
    dealing,
    /** The roll's rating; null while it's dealt or rated. */
    rating: puzzle?.rating ?? null,
    /** The roll's best solutions, best first; empty until it's rated. */
    solutions: puzzle?.solutions ?? NO_SOLUTIONS,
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
    gaveUp,
    over,
    checkFailed,
    retryCheck,
    reading,
    newRoll,
    restart,
    giveUp,
    deselect,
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
