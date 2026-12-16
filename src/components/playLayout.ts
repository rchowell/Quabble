import { BOARD_SIZE } from '@/game/grid';
import { TRAY_COLS } from '@/game/tray';
import type { Size } from '@/layout';

/**
 * Play-screen geometry: how big the board and tray are, and where the tray goes. Phones get a
 * board with a thin margin and the tray underneath. Roomy windows (tablets; see `isRoomy` in
 * `@/layout`) get generous space around the grid, a tray scaled to match, and the tray beside the
 * board when that leaves a bigger board (landscape).
 */

/** Corner radius of a tile of the given size (board wells and tray slots match it). */
export const tileRadius = (size: number) => Math.round(size * 0.22);

/** Inset between a cell's edge and its tile: a hairline gap keeps neighbouring dice distinct. */
export const CELL_INSET = 1;
/** Margin around a phone board's wells. */
const PHONE_PADDING = 4;
/** Roomy screens: margin around the board's wells, as a fraction of a cell. */
const ROOMY_PADDING = 0.45;

/** Default (phone) size of a tray tile, and the smallest it gets on a roomy screen. */
export const TRAY_TILE = 46;
/** Roomy screens: tray tiles are this fraction of a board tile. */
const TRAY_RATIO = 0.85;

/** Phone: space between board and tray, and the lift that sets the pair above the middle. */
const PHONE_GAP = 8;
const PHONE_LIFT = 48;
/** Roomy, tray under the board. */
const STACKED_GAP = 16;
const STACKED_LIFT = 48;
/** Roomy, tray beside the board. */
const SIDE_GAP = 32;
const SIDE_LIFT = 24;
/** The tray goes beside the board only when that makes the board at least this much bigger. */
const SIDE_ADVANTAGE = 1.04;

/**
 * The word strip above the board (`WordStrip` styles its text with these): a line for the word,
 * a small gap, a line for its definition; then a little space to the board.
 */
export const STRIP_WORD_LINE = 22;
export const STRIP_LINE_GAP = 2;
export const STRIP_DEFINITION_LINE = 20;
const STRIP_HEIGHT = STRIP_WORD_LINE + STRIP_LINE_GAP + STRIP_DEFINITION_LINE;
const STRIP_GAP = 4;
/**
 * Roomy: the strip tucks into this fraction of the board's top margin, so the definition sits nearer
 * the grid. The margin is empty (the wells alone draw the grid), so nothing is covered.
 */
const ROOMY_STRIP_TUCK = 0.5;

export interface BoardMetrics {
  /** Outer width and height (the board is square). */
  width: number;
  /** One grid cell, and the tile (or well) inside it. */
  cell: number;
  tile: number;
  /** Space between the board's edge and the wells. */
  padding: number;
}

export interface TrayMetrics {
  tile: number;
  /** Space between slots, and around them. */
  gap: number;
  /** Slots run in columns (the tray stands beside the board) instead of rows. */
  vertical: boolean;
  width: number;
  height: number;
}

export interface PlayLayout {
  board: BoardMetrics;
  tray: TrayMetrics;
  /** The tray stands to the right of the board; otherwise it sits under it. */
  side: boolean;
  /** Space between board and tray. */
  gap: number;
  /**
   * Space kept under the board and tray, so they sit a little above the middle. On phones it's
   * given up before the board shrinks; tablets always keep it, so the tray stays clear of Reset.
   */
  lift: number;
  /**
   * The word strip above the board (as wide as the board's wells, less their rounded corners), and
   * the space between it and the board: negative on tablets, where the strip tucks into the board's
   * empty top margin. Null when it isn't shown.
   */
  strip: { width: number; height: number; gap: number } | null;
}

/** Board geometry for a board of the given outer width. */
export function boardMetrics(width: number, roomy: boolean): BoardMetrics {
  const padding = roomy
    ? Math.round((width / (BOARD_SIZE + 2 * ROOMY_PADDING)) * ROOMY_PADDING)
    : PHONE_PADDING;
  const cell = Math.max(0, (width - padding * 2) / BOARD_SIZE);
  return { width, cell, tile: Math.max(0, cell - CELL_INSET * 2), padding };
}

/** Tray geometry for `slots` slots of the given tile size, in rows (or columns) of `TRAY_COLS`. */
export function trayMetrics(slots: number, tile: number, vertical: boolean): TrayMetrics {
  const gap = Math.max(8, Math.round(tile * 0.17));
  const long = TRAY_COLS * tile + (TRAY_COLS - 1) * gap + 2 * gap;
  const lines = Math.max(1, Math.ceil(slots / TRAY_COLS));
  const short = lines * tile + (lines - 1) * gap + 2 * gap;
  return {
    tile,
    gap,
    vertical,
    width: vertical ? short : long,
    height: vertical ? long : short,
  };
}

/** The largest whole number in [0, hi] that `fits` (which must be monotone), or 0. */
function largest(fits: (n: number) => boolean, hi: number): number {
  let lo = 0;
  let top = Math.max(0, Math.floor(hi));
  while (lo < top) {
    const mid = Math.ceil((lo + top) / 2);
    if (fits(mid)) lo = mid;
    else top = mid - 1;
  }
  return lo;
}

/**
 * Lay out the play area: the biggest board that fits, with the tray under or beside it, and the
 * word strip above the board when `strip` is set (definitions are shown).
 */
export function playLayout(
  area: Size,
  roomy: boolean,
  slots: number,
  { strip: withStrip = false }: { strip?: boolean } = {}
): PlayLayout {
  const { width: W, height: H } = area;
  const stripFor = (board: BoardMetrics, gap: number) => {
    if (!withStrip) return null;
    // Text flush with a well's straight side looks too far left, since the corner under it curves
    // away. So the strip starts a third of the corner's radius in (tuned by eye).
    const inset = CELL_INSET + Math.round(tileRadius(board.tile) / 3);
    return { width: board.cell * BOARD_SIZE - inset * 2, height: STRIP_HEIGHT, gap };
  };

  if (!roomy) {
    /** Height the strip adds to the board's column. */
    const top = withStrip ? STRIP_HEIGHT + STRIP_GAP : 0;
    // Default tray tiles, shrunk only if a row of them doesn't fit across. Phone boards are
    // usually as wide as the screen, with height to spare: the lift keeps what it can of it.
    const fitTile = Math.floor((W - (TRAY_COLS + 1) * PHONE_GAP) / TRAY_COLS);
    const tray = trayMetrics(slots, Math.max(0, Math.min(TRAY_TILE, fitTile)), false);
    const room = H - top - tray.height - PHONE_GAP;
    const width = Math.max(0, Math.floor(Math.min(W, room)));
    const lift = Math.max(0, Math.min(PHONE_LIFT, room - width));
    const board = boardMetrics(width, false);
    return { board, tray, side: false, gap: PHONE_GAP, lift, strip: stripFor(board, STRIP_GAP) };
  }

  // Tablet boards are bound by height. The strip tucks into the board's top margin to take less of
  // it, and the lift stays, so the tray keeps its distance from Reset; the board shrinks instead.
  const stripGapFor = (board: BoardMetrics) =>
    STRIP_GAP - Math.round(board.padding * ROOMY_STRIP_TUCK);
  /** Height the strip adds to the board's column. */
  const topFor = (board: BoardMetrics) => (withStrip ? STRIP_HEIGHT + stripGapFor(board) : 0);

  const trayTileFor = (board: BoardMetrics) =>
    Math.max(TRAY_TILE, Math.round(board.tile * TRAY_RATIO));

  const stacked = (width: number) => {
    const board = boardMetrics(width, true);
    const tray = trayMetrics(slots, trayTileFor(board), false);
    const fits =
      width <= W &&
      tray.width <= W &&
      topFor(board) + width + STACKED_GAP + tray.height + STACKED_LIFT <= H;
    return { board, tray, fits };
  };
  const beside = (width: number) => {
    const board = boardMetrics(width, true);
    const tray = trayMetrics(slots, trayTileFor(board), true);
    const fits =
      width + SIDE_GAP + tray.width <= W &&
      topFor(board) + width + SIDE_LIFT <= H &&
      tray.height + SIDE_LIFT <= H;
    return { board, tray, fits };
  };

  const stackedWidth = largest((w) => stacked(w).fits, Math.max(W, H));
  const sideWidth = largest((w) => beside(w).fits, Math.max(W, H));

  if (sideWidth >= stackedWidth * SIDE_ADVANTAGE) {
    const { board, tray } = beside(sideWidth);
    const strip = stripFor(board, stripGapFor(board));
    return { board, tray, side: true, gap: SIDE_GAP, lift: SIDE_LIFT, strip };
  }
  const { board, tray } = stacked(stackedWidth);
  const strip = stripFor(board, stripGapFor(board));
  return { board, tray, side: false, gap: STACKED_GAP, lift: STACKED_LIFT, strip };
}
