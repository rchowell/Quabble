/**
 * The 12 Quabble dice. Source of truth: RULES.md ("The Dice").
 * Repeated letters are intentional (they weight the odds) and vowels are scarce by design.
 * Do not deduplicate or rebalance these faces.
 */
export const DICE = [
  'CMTSCT',
  'GRGLRD',
  'EAEOAO',
  'RFDLWL',
  'MLBMLY',
  'THHPWT',
  'NRHRNH',
  'IUEAOU',
  'DFPKVG',
  'YIIONN',
  'XNBZSK',
  'BCCTDJ',
] as const;

export interface RolledDie {
  /** Stable id for this die within a roll (its index, 0–11). */
  id: number;
  /** Index into `DICE`. */
  die: number;
  /** The face that came up: a single uppercase letter. */
  letter: string;
}

/** Roll every die once, picking one of its 6 faces uniformly. */
export function rollDice(random: () => number = Math.random): RolledDie[] {
  return DICE.map((faces, die) => ({
    id: die,
    die,
    letter: faces[Math.floor(random() * faces.length)],
  }));
}
