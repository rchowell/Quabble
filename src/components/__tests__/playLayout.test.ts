import { describe, expect, it } from '@jest/globals';

import {
  boardMetrics,
  CELL_INSET,
  playLayout,
  tileRadius,
  trayMetrics,
  TRAY_TILE,
} from '@/components/playLayout';

const SLOTS = 12;

describe('boardMetrics', () => {
  it('gives a phone board a thin margin', () => {
    const m = boardMetrics(400, false);
    expect(m.padding).toBe(4);
    expect(m.cell * 9 + m.padding * 2).toBeCloseTo(400);
  });

  it('gives a roomy board generous space around the grid', () => {
    const m = boardMetrics(900, true);
    expect(m.padding).toBeGreaterThan(m.cell * 0.4);
    expect(9 * m.cell + 2 * m.padding).toBeCloseTo(m.width);
  });
});

describe('trayMetrics', () => {
  it('matches the phone tray: two rows of six 46pt tiles', () => {
    const t = trayMetrics(SLOTS, TRAY_TILE, false);
    expect(t.width).toBe(6 * 46 + 5 * 8 + 16);
    expect(t.height).toBe(2 * 46 + 8 + 16);
  });

  it('swaps width and height when vertical', () => {
    const row = trayMetrics(SLOTS, 70, false);
    const col = trayMetrics(SLOTS, 70, true);
    expect(col.width).toBe(row.height);
    expect(col.height).toBe(row.width);
  });
});

/** Height of the board column: the word strip and its gap (when shown), then the board. */
const column = (l: ReturnType<typeof playLayout>) =>
  (l.strip ? l.strip.height + l.strip.gap : 0) + l.board.width;

/** With the word strip, as when Show definitions is on. */
const withStrip = { strip: true };

describe('playLayout', () => {
  it('keeps the phone layout: thin-margin board over default tray tiles', () => {
    const l = playLayout({ width: 386, height: 700 }, false, SLOTS);
    expect(l.side).toBe(false);
    expect(l.board.padding).toBe(4);
    expect(l.tray.tile).toBe(TRAY_TILE);
    expect(l.board.width).toBe(386);
  });

  it('shrinks phone tray tiles only when a row does not fit', () => {
    const l = playLayout({ width: 300, height: 700 }, false, SLOTS);
    expect(l.tray.width).toBeLessThanOrEqual(300);
  });

  it('reserves the word strip above the board', () => {
    const l = playLayout({ width: 386, height: 700 }, false, SLOTS, withStrip);
    expect(l.strip?.height).toBeGreaterThan(0);
    expect(column(l) + l.gap + l.tray.height + l.lift).toBeLessThanOrEqual(700);
  });

  it('has no strip when definitions are off', () => {
    expect(playLayout({ width: 386, height: 700 }, false, SLOTS).strip).toBeNull();
    expect(playLayout({ width: 984, height: 1180 }, true, SLOTS).strip).toBeNull();
  });

  it('keeps the full phone lift when there is room, so the board sits high', () => {
    expect(playLayout({ width: 386, height: 700 }, false, SLOTS).lift).toBe(48);
    expect(playLayout({ width: 386, height: 700 }, false, SLOTS, withStrip).lift).toBe(48);
  });

  it('gives up the phone lift before shrinking the board', () => {
    // Room for a full-width board, but not the whole lift.
    const snug = playLayout({ width: 359, height: 547 }, false, SLOTS, withStrip);
    expect(snug.board.width).toBe(359);
    expect(snug.lift).toBeGreaterThan(0);
    expect(snug.lift).toBeLessThan(48);
    expect(column(snug) + snug.gap + snug.tray.height + snug.lift).toBeCloseTo(547, 0);
    // No room for a full-width board: no lift, and the column fills the height.
    const tight = playLayout({ width: 359, height: 500 }, false, SLOTS, withStrip);
    expect(tight.lift).toBe(0);
    expect(tight.board.width).toBeLessThan(359);
    expect(column(tight) + tight.gap + tight.tray.height).toBeLessThanOrEqual(500);
    expect(column(tight) + tight.gap + tight.tray.height).toBeGreaterThan(499);
  });

  it.each([
    ['without', {}],
    ['with', withStrip],
  ])('fills a portrait tablet with a roomy board and the tray underneath, %s the strip', (_, o) => {
    const area = { width: 984, height: 1180 };
    const l = playLayout(area, true, SLOTS, o);
    expect(l.side).toBe(false);
    expect(l.board.padding).toBeGreaterThan(l.board.cell * 0.4);
    expect(l.board.width).toBeLessThanOrEqual(area.width);
    expect(column(l) + l.gap + l.tray.height + l.lift).toBeLessThanOrEqual(area.height);
    // Uses nearly all of the limiting dimension.
    const used = Math.max(
      l.board.width / area.width,
      (column(l) + l.gap + l.tray.height + l.lift) / area.height
    );
    expect(used).toBeGreaterThan(0.99);
    expect(l.tray.tile).toBeGreaterThan(TRAY_TILE);
  });

  it.each([
    ['without', {}],
    ['with', withStrip],
  ])('puts the tray beside the board in landscape, %s the strip', (_, o) => {
    const area = { width: 1328, height: 850 };
    const l = playLayout(area, true, SLOTS, o);
    expect(l.side).toBe(true);
    expect(l.tray.vertical).toBe(true);
    expect(l.board.width + l.gap + l.tray.width).toBeLessThanOrEqual(area.width);
    // The strip adds to the board's column only.
    expect(column(l) + l.lift).toBeLessThanOrEqual(area.height);
    expect(column(l) + l.lift).toBeGreaterThan(area.height - 2);
    expect(l.tray.height + l.lift).toBeLessThanOrEqual(area.height);
  });

  it.each([
    ['phone', { width: 386, height: 700 }, false],
    ['tablet, portrait', { width: 984, height: 1196 }, true],
    ['tablet, landscape', { width: 1328, height: 852 }, true],
  ])('starts the strip where the first well looks to start: %s', (_, area, roomy) => {
    const { board, strip } = playLayout(area, roomy, SLOTS, withStrip);
    // The strip is centred over the board, so its left edge is half the difference in.
    const intoWell = (board.width - strip!.width) / 2 - (board.padding + CELL_INSET);
    // A third of the well's corner radius in, to the nearest point.
    expect(Math.abs(intoWell - tileRadius(board.tile) / 3)).toBeLessThanOrEqual(0.5);
  });

  it('keeps the phone strip a small gap above the board', () => {
    expect(playLayout({ width: 386, height: 700 }, false, SLOTS, withStrip).strip?.gap).toBe(4);
  });

  it.each([
    ['portrait', { width: 984, height: 1196 }, 48],
    ['landscape', { width: 1328, height: 852 }, 24],
  ])(
    'keeps the tablet lift with the strip, %s, so the tray stays clear of Reset',
    (_, area, lift) => {
      expect(playLayout(area, true, SLOTS, withStrip).lift).toBe(lift);
      expect(playLayout(area, true, SLOTS).lift).toBe(lift);
    }
  );

  it('tucks the tablet strip into the board margin, nearer the grid', () => {
    const l = playLayout({ width: 984, height: 1196 }, true, SLOTS, withStrip);
    const strip = l.strip!;
    // Half the margin, less the usual small gap: the definition sits that far above the wells.
    expect(strip.gap).toBe(4 - Math.round(l.board.padding / 2));
    expect(strip.gap + l.board.padding).toBeGreaterThan(l.board.padding / 2);
    expect(strip.gap + l.board.padding).toBeLessThan(l.board.padding);
  });
});
