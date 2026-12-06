/**
 * Screen-level layout: when a window counts as roomy (tablet-sized), and the widths screens use.
 * Phones keep the phone sizes; roomy windows span the window, and each screen centres its content
 * at the widths below. Pure, with no React or theme import, so layout tests stay light.
 */

export interface Size {
  width: number;
  height: number;
}

/** A window whose shorter side is at least this wide is roomy (the usual tablet cut-off). */
export const ROOMY_MIN_SIDE = 600;

/**
 * Tablet-sized window. Judged by the window, not the device, so a narrow iPad Split View or Slide
 * Over window gets the phone layout.
 */
export function isRoomy(window: Size): boolean {
  return Math.min(window.width, window.height) >= ROOMY_MIN_SIDE;
}

/**
 * Phones: the widest a screen's column gets, padding included. No iPhone is this wide (the widest
 * is 440pt), so on phones the column is always the full window.
 */
export const PHONE_COLUMN = 480;

/** Roomy: the reading column on Settings, About and How to Play (content only; padding outside). */
export const READING_WIDTH = 640;

/** Roomy: the main menu's buttons keep their phone width (the phone column inside its margins). */
export const MENU_WIDTH = 432;

/** Roomy: the in-game menu card and the solved screen's buttons. */
export const ROOMY_CARD_WIDTH = 420;

/** Roomy: the main menu's wordmark tile (phones use 38pt). */
export const ROOMY_WORDMARK_TILE = 60;
