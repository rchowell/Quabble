/** A window-space rectangle, from `measureInWindow`. */
export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** How far (in cells) the current target "sticks" past its edges, so it doesn't flicker on a line. */
export const STICK = 0.25;
/** How far (in cells) outside the board a drop still lands on the nearest edge cell. */
export const EDGE = 0.5;

/** A window x coordinate in cell units from the board's left edge. */
function toCellX(rect: Rect, size: number, x: number): number {
  'worklet';
  return ((x - rect.x) / rect.width) * size;
}

/** A window y coordinate in cell units from the board's top edge. */
function toCellY(rect: Rect, size: number, y: number): number {
  'worklet';
  return ((y - rect.y) / rect.height) * size;
}

/**
 * The board cell (row * size + col) a dragged tile centred at (x, y) would land on, or -1 if it's
 * clearly off the board. `current` is the cell targeted last frame: it is kept while the point stays
 * within it plus a small margin (hysteresis). Points just outside the board snap to the edge cell.
 */
export function targetCell(rect: Rect, size: number, x: number, y: number, current: number): number {
  'worklet';
  if (rect.width <= 0 || rect.height <= 0) return -1;
  const fx = toCellX(rect, size, x);
  const fy = toCellY(rect, size, y);

  if (current >= 0 && current < size * size) {
    const col = current % size;
    const row = Math.floor(current / size);
    if (fx >= col - STICK && fx < col + 1 + STICK && fy >= row - STICK && fy < row + 1 + STICK) {
      return current;
    }
  }

  if (fx < -EDGE || fy < -EDGE || fx >= size + EDGE || fy >= size + EDGE) return -1;
  const col = Math.min(size - 1, Math.max(0, Math.floor(fx)));
  const row = Math.min(size - 1, Math.max(0, Math.floor(fy)));
  return row * size + col;
}

/** Squared distance, in cell units, from (fx, fy) to the centre of `cell`. */
function dist2(size: number, cell: number, fx: number, fy: number): number {
  'worklet';
  const dx = (cell % size) + 0.5 - fx;
  const dy = Math.floor(cell / size) + 0.5 - fy;
  return dx * dx + dy * dy;
}

/**
 * The open cell (`blocked[cell]` false) whose centre is nearest (fx, fy), a position in cell
 * units. Ties go to the lowest index. -1 if every cell is blocked.
 */
export function nearestOpenCell(blocked: readonly boolean[], size: number, fx: number, fy: number): number {
  'worklet';
  let best = -1;
  let bestD = Infinity;
  for (let cell = 0; cell < size * size; cell++) {
    if (blocked[cell]) continue;
    const d = dist2(size, cell, fx, fy);
    if (d < bestD) {
      best = cell;
      bestD = d;
    }
  }
  return best;
}

/**
 * Like `targetCell`, but never lands on another tile: with `blocked` set (the "Swap tiles" setting
 * off), a point over an occupied cell targets the nearest open cell instead. `originCell` is where
 * the dragged tile came from (-1 for the tray): it counts as open. With `blocked` null this is
 * exactly `targetCell`. `current` keeps a redirected target steady while it stays about as near as
 * the best, so the highlight doesn't flicker between cells at the same distance.
 */
export function targetOpenCell(
  rect: Rect,
  size: number,
  x: number,
  y: number,
  current: number,
  blocked: readonly boolean[] | null,
  originCell: number,
): number {
  'worklet';
  const cell = targetCell(rect, size, x, y, current);
  if (cell < 0 || !blocked || !blocked[cell] || cell === originCell) return cell;

  const open = originCell >= 0 ? blocked.map((b, i) => b && i !== originCell) : blocked;
  const fx = Math.min(size, Math.max(0, toCellX(rect, size, x)));
  const fy = Math.min(size, Math.max(0, toCellY(rect, size, y)));
  const best = nearestOpenCell(open, size, fx, fy);
  if (best < 0) return cell; // board full: fall back to swapping
  if (current >= 0 && current < size * size && current !== best && !open[current]) {
    const margin = Math.sqrt(dist2(size, best, fx, fy)) + STICK;
    if (dist2(size, current, fx, fy) <= margin * margin) return current;
  }
  return best;
}
