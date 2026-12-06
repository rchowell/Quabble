import { describe, expect, it } from '@jest/globals';

import { boardMetrics, isRoomy, playLayout, trayMetrics, TRAY_TILE } from '@/components/playLayout';

const SLOTS = 12;

describe('isRoomy', () => {
  it('is true for tablets in either orientation and false for phones', () => {
    expect(isRoomy({ width: 1032, height: 1376 })).toBe(true);
    expect(isRoomy({ width: 1376, height: 1032 })).toBe(true);
    expect(isRoomy({ width: 744, height: 1133 })).toBe(true);
    expect(isRoomy({ width: 402, height: 874 })).toBe(false);
  });
});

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

  it('fills a portrait tablet with a roomy board and the tray underneath', () => {
    const area = { width: 984, height: 1180 };
    const l = playLayout(area, true, SLOTS);
    expect(l.side).toBe(false);
    expect(l.board.padding).toBeGreaterThan(l.board.cell * 0.4);
    expect(l.board.width).toBeLessThanOrEqual(area.width);
    expect(l.board.width + l.gap + l.tray.height + l.lift).toBeLessThanOrEqual(area.height);
    // Uses nearly all of the limiting dimension.
    const used = Math.max(
      l.board.width / area.width,
      (l.board.width + l.gap + l.tray.height + l.lift) / area.height
    );
    expect(used).toBeGreaterThan(0.99);
    expect(l.tray.tile).toBeGreaterThan(TRAY_TILE);
  });

  it('puts the tray beside the board in landscape, where that gives a bigger board', () => {
    const area = { width: 1328, height: 850 };
    const l = playLayout(area, true, SLOTS);
    expect(l.side).toBe(true);
    expect(l.tray.vertical).toBe(true);
    expect(l.board.width + l.gap + l.tray.width).toBeLessThanOrEqual(area.width);
    expect(l.board.width + l.lift).toBeLessThanOrEqual(area.height);
    expect(l.board.width + l.lift).toBeGreaterThan(area.height - 2);
  });
});
