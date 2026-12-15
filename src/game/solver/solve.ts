import type { Lexicon } from './lexicon.ts';
import { HashSet64 } from './hashSet64.ts';

/**
 * The Quabble solver: every solution of a roll, by an exhaustive word-placement search.
 * RULES.md ("What Makes a Solved Grid") is the validity contract.
 *
 * ## Solutions
 *
 * A solution is identified by its words: the sorted multiset of every maximal run of 2+ tiles,
 * across and down. Two grids with the same words are the same solution, however they are laid out
 * (a transposed grid always has the same words). Each solution comes with one grid that has them.
 *
 * ## Search
 *
 * Every state is a connected grid grown from a seed word. A move lays a whole word of 3+ letters
 * as a complete maximal run (the cells just before and after it stay empty), in one of two ways:
 *
 * - **Crossing:** through at least one tile already on the grid. Any run it creates across a new
 *   cell only has to be a contiguous piece of some word that fits the roll: later words can still
 *   complete it.
 * - **Touching:** on empty cells only, beside the grid, joined to it by 2-letter words. Every run
 *   it creates across a new cell must be exactly 2 letters and a word.
 *
 * At a full grid (all tiles placed) every run must be a word. Rule 3 needs no check: every tile
 * was laid as part of a 3+ letter word, and runs only grow. Rule 4 holds by construction.
 *
 * **Why this finds every solution.** Group a solution's 3+ letter words into clusters that share
 * tiles. Two adjacent tiles in different clusters must form a run of exactly 2 letters (a longer
 * run would be a 3+ letter word holding both, putting them in one cluster). So the solution can be
 * built cluster by cluster: start from a word holding the pivot tile, add crossing words until
 * the cluster is complete, then touch the next cluster with one of its words, and so on. Each
 * intermediate run is a piece of a final run, and each touching word meets the grid only through
 * final 2-letter runs, so every step is a legal move. (Babble's ABOUT.md §7.3 has the
 * crossing-only version of this argument, for Q-Less, where 2-letter words don't exist.)
 *
 * **Seeds.** The pivot is the rack letter in the fewest candidate words. Some 3+ letter word of
 * every solution holds a pivot tile, and transposing a grid keeps its words, so seeding each such
 * word across at the origin reaches every solution.
 *
 * **Visited set.** Different orders of the same moves reach the same grid; a 64-bit Zobrist hash
 * of the grid skips repeats. Full grids are not stored: their solution key dedupes them.
 */

export interface Solution {
  /** Every word in the grid (each maximal run of 2+ tiles, across and down), sorted. */
  words: string[];
  /** The lexicon index of each word, in the same order. In the generated word list that is the
   * word's frequency rank (0 = most common). */
  indexes: number[];
  /** One grid with these words: rows top to bottom, `.` for an empty cell, cropped to the tiles. */
  rows: string[];
}

export interface SolveOptions {
  /** Only words this accepts (by lexicon index) may appear in a solution, 2-letter ones
   * included. Use it to search a smaller vocabulary, such as common words only. */
  allow?: (wordIndex: number) => boolean;
  /** Stop after this many search nodes. Deterministic, unlike `timeLimitMs`. */
  maxNodes?: number;
  /** Stop after about this long (checked every 1,024 nodes). */
  timeLimitMs?: number;
  /** Stop after this many solutions. */
  maxSolutions?: number;
  /** Called with each new solution as it is found. */
  onSolution?: (solution: Solution) => void;
  /** Keep the solutions in the result. Default true; turn off to only stream them. */
  collect?: boolean;
}

export interface SolveStats {
  /** Dictionary words (2+ letters) whose letters fit the roll (and that `allow` accepts). */
  candidates: number;
  /** Moves tried that passed every check, seeds included: the unit of search effort. */
  nodes: number;
  /** Distinct partial grids expanded. */
  expanded: number;
  /** Full grids reached, repeats included. */
  leaves: number;
  /** Finding the candidates and building the search's tables. */
  setupMs: number;
  searchMs: number;
}

export interface SolveResult {
  /** Solutions in the order found (empty when `collect` is off). */
  solutions: Solution[];
  /** Distinct solutions found. */
  count: number;
  /** True when the search ran to the end, so `count` is every solution of the roll. */
  complete: boolean;
  stats: SolveStats;
}

/** The board is SIZE × SIZE with the origin in the middle. Tiles stay within 11 cells of it (a
 * connected grid of 12 tiles that holds the origin), and the search reads at most 25 away. */
const SIZE = 64;
const ORIGIN = 32 * SIZE + 32;
const ACROSS = 1;
const DOWN = SIZE;
const MAX_TILES = 12;
const MAX_LEN = 12;
/** Runs are coded base 13, one digit (1–12) per distinct letter of the roll. */
const BASE = 13;
/** 13^5: codes of runs of up to 5 letters index `Search.short` directly; longer ones use maps. */
const SHORT = 371293;
const CLOCK_EVERY = 1024;
/** Index of the move bucket for words with digit `d` at position `i`, `len` letters long. */
const bucketOf = (d: number, i: number, len: number) => (d * MAX_LEN + i) * (MAX_LEN + 1) + len;
const BUCKETS = bucketOf(MAX_TILES, MAX_LEN - 1, MAX_LEN) + 2;

const now: () => number =
  typeof performance !== 'undefined' && typeof performance.now === 'function'
    ? () => performance.now()
    : () => Date.now();

/** mulberry32: a small nonlinear PRNG, 32-bit outputs. */
function mulberry32(seed: number): () => number {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return t ^ (t >>> 14);
  };
}

/**
 * Zobrist keys, two 32-bit halves per (cell, digit). Fixed seeds, built on first use.
 *
 * The halves come from two separately seeded nonlinear generators. Halves drawn from one linear
 * generator (xorshift, say) make the high half a fixed linear function of the low one, so XORs of
 * keys collide as if they were 32 bits, and a collision silently skips a real grid.
 */
let zobrist: { lo: Int32Array; hi: Int32Array } | undefined;
export function zobristKeys() {
  if (!zobrist) {
    const nextLo = mulberry32(0x9e3779b9);
    const nextHi = mulberry32(0x85ebca6b);
    const n = SIZE * SIZE * BASE;
    const lo = new Int32Array(n);
    const hi = new Int32Array(n);
    for (let k = 0; k < n; k++) {
      lo[k] = nextLo();
      hi[k] = nextHi();
    }
    zobrist = { lo, hi };
  }
  return zobrist;
}

/** Solve a roll: `letters` are its tiles (up to 12, A–Z), as a string or one letter each. */
export function solve(
  lexicon: Lexicon,
  letters: string | readonly string[],
  options: SolveOptions = {}
): SolveResult {
  const t0 = now();
  const rack = typeof letters === 'string' ? letters : letters.join('');
  if (rack.length > MAX_TILES) throw new RangeError(`solve: at most ${MAX_TILES} tiles`);
  const counts = new Int32Array(26);
  for (let k = 0; k < rack.length; k++) {
    const l = rack.charCodeAt(k) - 65;
    if (l < 0 || l > 25) throw new Error(`solve: tiles must be A-Z, got ${JSON.stringify(rack)}`);
    counts[l]++;
  }
  let words = lexicon.fits(counts);
  if (options.allow) words = words.filter(options.allow);
  const search = new Search(lexicon, counts, words, options);
  const t1 = now();
  search.run();
  const t2 = now();
  return {
    solutions: search.solutions,
    count: search.count,
    complete: !search.stopped,
    stats: {
      candidates: search.candidates,
      nodes: search.nodes,
      expanded: search.visited.size,
      leaves: search.leaves,
      setupMs: t1 - t0,
      searchMs: t2 - t1,
    },
  };
}

class Search {
  // The roll.
  /** Distinct letters in the roll; they are digits 1..K. */
  private readonly K: number;
  /** Letter of each digit (index 0 unused). */
  private readonly letterOf: string[] = [''];
  /** Tiles not yet placed, by digit. */
  private readonly rem: Int32Array;
  /** Bits 1..K: every digit of the roll. */
  private readonly rackMask: number;
  private left: number;

  // Candidate words: every dictionary word that fits the roll, 2+ letters.
  readonly candidates: number;
  /** Lexicon index of each candidate. */
  private readonly lexIndex: number[];
  /** Digits of every candidate, concatenated. */
  private readonly wLetters: Uint8Array;
  private readonly wStart: Int32Array;
  private readonly wLen: Uint8Array;
  /** Bit `d` set when the candidate contains digit `d`. */
  private readonly wMask: Int32Array;
  /** Moves, by bucketOf(digit, position, length): candidates of 3+ letters. */
  private readonly bStart: Int32Array;
  private readonly bWords: Int32Array;
  /** A bucket's entries come in chunks of 32: `bChunk[b]` is the bucket's first chunk, and bit j
   * of `bHas[chunk * BASE + d]` is set when entry j of that chunk contains digit `d`. A move scan
   * drops every entry holding a letter it can't use with one AND per such letter, not one test
   * per entry: most entries fail that way once a few letters run out. */
  private readonly bChunk: Int32Array;
  private readonly bHas: Int32Array;
  /** Run code (< SHORT) → (candidate + 1) << 1 when a word, | 1 when a piece of a candidate. */
  private readonly short: Int32Array;
  /** Run code (≥ SHORT) → candidate + 1, for words of 6+ letters. */
  private readonly longWords = new Map<number, number>();
  /** Run codes (≥ SHORT) of pieces of 6+ letters. */
  private readonly longPieces = new Set<number>();

  // The grid.
  private readonly board = new Uint8Array(SIZE * SIZE);
  /** Cells of the placed tiles, in placement order. Past `nTiles`, scratch for the move tried
   * (deeper moves only write past it, so a move's new cells survive its subtree). */
  private readonly tiles = new Int32Array(MAX_TILES);
  /** The letter of each new cell in `tiles`' scratch, slot for slot. */
  private readonly newLetters = new Uint8Array(MAX_TILES);
  private nTiles = 0;
  private hashLo = 0;
  private hashHi = 0;
  private readonly zLo: Int32Array;
  private readonly zHi: Int32Array;

  // Results and budgets.
  readonly visited = new HashSet64();
  private readonly seen = new Set<string>();
  readonly solutions: Solution[] = [];
  count = 0;
  nodes = 0;
  leaves = 0;
  /** A budget or `maxSolutions` ended the search early. */
  stopped = false;
  private readonly ids = new Int32Array(2 * MAX_TILES);
  private readonly maxNodes: number;
  private readonly deadline: number;
  private readonly maxSolutions: number;
  private readonly collect: boolean;
  private readonly onSolution: ((s: Solution) => void) | undefined;

  constructor(lex: Lexicon, counts: Int32Array, cands: number[], options: SolveOptions) {
    this.maxNodes = options.maxNodes ?? Infinity;
    this.deadline = options.timeLimitMs === undefined ? Infinity : now() + options.timeLimitMs;
    this.maxSolutions = options.maxSolutions ?? Infinity;
    this.collect = options.collect ?? true;
    this.onSolution = options.onSolution;
    ({ lo: this.zLo, hi: this.zHi } = zobristKeys());

    const digitOf = new Int32Array(26);
    let K = 0;
    for (let l = 0; l < 26; l++) {
      if (counts[l] > 0) {
        digitOf[l] = ++K;
        this.letterOf.push(String.fromCharCode(65 + l));
      }
    }
    this.K = K;
    this.rackMask = ((1 << (K + 1)) - 1) & ~1;
    this.rem = new Int32Array(K + 1);
    this.left = 0;
    for (let l = 0; l < 26; l++) {
      this.rem[digitOf[l]] += counts[l];
      this.left += counts[l];
    }

    const n = cands.length;
    this.candidates = n;
    this.lexIndex = cands;
    let chars = 0;
    for (const c of cands) chars += lex.starts[c + 1] - lex.starts[c];
    const wLetters = (this.wLetters = new Uint8Array(chars));
    const wStart = (this.wStart = new Int32Array(n + 1));
    const wLen = (this.wLen = new Uint8Array(n));
    const wMask = (this.wMask = new Int32Array(n));
    const short = (this.short = new Int32Array(SHORT));
    const bCount = new Int32Array(BUCKETS + 1);

    let at = 0;
    for (let w = 0; w < n; w++) {
      const s = lex.starts[cands[w]];
      const len = lex.starts[cands[w] + 1] - s;
      wStart[w] = at;
      wLen[w] = len;
      let mask = 0;
      for (let k = 0; k < len; k++) {
        const d = digitOf[lex.letters[s + k]];
        wLetters[at + k] = d;
        mask |= 1 << d;
        if (len >= 3) bCount[bucketOf(d, k, len)]++;
      }
      wMask[w] = mask;
      // Every contiguous piece of 2+ letters, and the word itself.
      for (let a = 0; a < len - 1; a++) {
        let code = wLetters[at + a];
        for (let b = a + 1; b < len; b++) {
          code = code * BASE + wLetters[at + b];
          if (code < SHORT) short[code] |= 1;
          else this.longPieces.add(code);
        }
        if (a === 0) {
          if (code < SHORT) short[code] |= (w + 1) << 1;
          else this.longWords.set(code, w + 1);
        }
      }
      at += len;
    }
    wStart[n] = at;

    // Buckets: a counting sort of (candidate, position) by bucketOf, candidates ascending.
    const bStart = (this.bStart = new Int32Array(BUCKETS + 1));
    for (let b = 0; b < BUCKETS; b++) bStart[b + 1] = bStart[b] + bCount[b];
    const fill = bStart.slice(0, BUCKETS);
    const bWords = (this.bWords = new Int32Array(bStart[BUCKETS]));
    for (let w = 0; w < n; w++) {
      const len = wLen[w];
      if (len < 3) continue;
      for (let k = 0; k < len; k++) bWords[fill[bucketOf(wLetters[wStart[w] + k], k, len)]++] = w;
    }
    const bChunk = (this.bChunk = new Int32Array(BUCKETS + 1));
    for (let b = 0; b < BUCKETS; b++) bChunk[b + 1] = bChunk[b] + ((bCount[b] + 31) >> 5);
    const bHas = (this.bHas = new Int32Array(bChunk[BUCKETS] * BASE));
    for (let b = 0; b < BUCKETS; b++) {
      for (let e = bStart[b]; e < bStart[b + 1]; e++) {
        const j = e - bStart[b];
        const at = (bChunk[b] + (j >> 5)) * BASE;
        const bit = 1 << (j & 31);
        const mask = wMask[bWords[e]];
        for (let d = 1; d <= K; d++) if ((mask >> d) & 1) bHas[at + d] |= bit;
      }
    }
  }

  run(): void {
    if (this.left < 3) return;
    const { K, wLen, wMask, wStart, wLetters, board, tiles, zLo, zHi, rem } = this;
    const n = this.candidates;

    // Pivot: the rack letter in the fewest 3+ letter candidates. A letter in none: unsolvable.
    const holders = new Int32Array(K + 1);
    for (let w = 0; w < n; w++) {
      if (wLen[w] < 3) continue;
      for (let d = 1; d <= K; d++) if ((wMask[w] >> d) & 1) holders[d]++;
    }
    let pivot = 1;
    for (let d = 1; d <= K; d++) {
      if (holders[d] === 0) return;
      if (holders[d] < holders[pivot]) pivot = d;
    }

    for (let w = 0; w < n && !this.stopped; w++) {
      const len = wLen[w];
      if (len < 3 || ((wMask[w] >> pivot) & 1) === 0) continue;
      for (let k = 0; k < len; k++) {
        const q = ORIGIN + k;
        const x = wLetters[wStart[w] + k];
        board[q] = x;
        tiles[k] = q;
        rem[x]--;
        this.hashLo ^= zLo[q * BASE + x];
        this.hashHi ^= zHi[q * BASE + x];
      }
      this.nTiles = len;
      this.left -= len;
      if (this.nodes >= this.maxNodes) {
        this.stopped = true;
      } else {
        this.nodes++;
        this.visit();
      }
      for (let k = 0; k < len; k++) {
        const q = ORIGIN + k;
        const x = wLetters[wStart[w] + k];
        board[q] = 0;
        rem[x]++;
        this.hashLo ^= zLo[q * BASE + x];
        this.hashHi ^= zHi[q * BASE + x];
      }
      this.nTiles = 0;
      this.left += len;
    }
  }

  /** The grid just changed: a full grid is checked, a partial one expanded (once). */
  private visit(): void {
    if ((this.nodes & (CLOCK_EVERY - 1)) === 0 && now() > this.deadline) {
      this.stopped = true;
      return;
    }
    if (this.left === 0) {
      this.leaf();
      return;
    }
    if (!this.visited.add(this.hashLo, this.hashHi)) return;
    this.crossingMoves();
    if (!this.stopped) this.touchingMoves();
  }

  /** Words laid through tiles already on the grid. Each is tried once, from the first tile it
   * covers, so the cell before that tile must be empty. */
  private crossingMoves(): void {
    const { board, tiles, rem, K, wLetters, wStart, bStart, bWords, bChunk, bHas } = this;
    const n = this.nTiles;
    const left = this.left;
    let remMask = 0;
    for (let d = 1; d <= K; d++) if (rem[d] > 0) remMask |= 1 << d;

    for (let t = 0; t < n; t++) {
      const p = tiles[t];
      const l = board[p];
      for (let dir = ACROSS; dir <= DOWN; dir += DOWN - ACROSS) {
        if (board[p - dir] !== 0) continue;
        // Empty cells before p (enough to know how many letters fit there).
        let gapBefore = 1;
        while (gapBefore <= left && board[p - (gapBefore + 1) * dir] === 0) gapBefore++;
        // The run of tiles from p, then the empty gap after it.
        let runLen = 1;
        let lineMask = 1 << l;
        while (board[p + runLen * dir] !== 0) lineMask |= 1 << board[p + runLen++ * dir];
        let gapAfter = 0;
        while (gapAfter <= left && board[p + (runLen + gapAfter) * dir] === 0) gapAfter++;
        // Tiles further on that a word through p could still cover (it reaches 11 cells on).
        let ahead = runLen;
        for (let k = runLen + gapAfter; k < MAX_LEN; k++) {
          const x = board[p + k * dir];
          if (x !== 0) {
            ahead++;
            lineMask |= 1 << x;
          }
        }
        // A word puts its first i letters on the empty cells before p, and the cell before it
        // must stay empty: i < gapBefore. New letters come from the rack: i <= left, and
        // len <= left + ahead. It must cover the whole run, must not end just before the next
        // tile, and must place something. It may use only letters left or on the line.
        const iMax = gapBefore - 1 < left ? gapBefore - 1 : left;
        const lenMax = left + ahead < MAX_LEN ? left + ahead : MAX_LEN;
        const blocked = runLen + gapAfter;
        // Digits the word can't use (bit d), dropped a chunk of entries at a time.
        const banned = this.rackMask & ~(remMask | lineMask);
        for (let i = 0; i <= iMax; i++) {
          let len = i + runLen + (i === 0 ? 1 : 0);
          if (len < 3) len = 3;
          for (; len <= lenMax; len++) {
            if (len - i === blocked) continue;
            const b = bucketOf(l, i, len);
            const first = bStart[b];
            const count = bStart[b + 1] - first;
            for (let j0 = 0, chunk = bChunk[b] * BASE; j0 < count; j0 += 32, chunk += BASE) {
              let bits = count - j0 >= 32 ? -1 : (1 << (count - j0)) - 1;
              for (let m = banned; m !== 0 && bits !== 0; m &= m - 1) {
                bits &= ~bHas[chunk + 31 - Math.clz32(m & -m)];
              }
              while (bits !== 0) {
                const low = bits & -bits;
                bits ^= low;
                const w = bWords[first + j0 + 31 - Math.clz32(low)];
                const s = wStart[w] + i;
                let k = 1;
                while (k < runLen && wLetters[s + k] === board[p + k * dir]) k++;
                if (k < runLen) continue;
                this.tryMove(p - i * dir, dir, w, false);
                if (this.stopped) return;
              }
            }
          }
        }
      }
    }
  }

  /** Words laid on empty cells beside the grid, joined to it by 2-letter words. Each is tried
   * once, from its first cell beside a tile (the anchor). */
  private touchingMoves(): void {
    const left = this.left;
    if (left < 3) return;
    const { board, tiles, rem, K, short, bStart, bWords, bChunk, bHas } = this;
    const n = this.nTiles;
    // Digits used up (bit d): every letter of a touching word is new.
    let banned = 0;
    for (let d = 1; d <= K; d++) if (rem[d] === 0) banned |= 1 << d;

    for (let dir = ACROSS; dir <= DOWN; dir += DOWN - ACROSS) {
      const perp = dir === ACROSS ? DOWN : ACROSS;
      for (let t = 0; t < n; t++) {
        const tp = tiles[t];
        const tl = board[tp];
        for (let side = -perp; side <= perp; side += 2 * perp) {
          // The anchor f, beside tile tp, makes a run of exactly 2 with it.
          const f = tp + side;
          if (board[f] !== 0 || board[f + side] !== 0 || board[tp - side] !== 0) continue;
          // How many word cells fit before f: empty and beside no tile (f is the first cell
          // beside one), and the cell before the word must be empty.
          let iMax = left - 1;
          for (let k = 1; k < left; k++) {
            const c = f - k * dir;
            if (board[c] !== 0) {
              iMax = k - 2;
              break;
            }
            if (board[c - perp] !== 0 || board[c + perp] !== 0) {
              iMax = k - 1;
              break;
            }
          }
          if (iMax < 0) continue;
          // How many cells from f on are free, keeping the cell after the word empty.
          let tailMax = left;
          for (let k = 1; k < left; k++) {
            if (board[f + k * dir] !== 0) {
              tailMax = k - 1;
              break;
            }
          }
          if (tailMax < 1) continue;
          for (let x = 1; x <= K; x++) {
            if (rem[x] === 0) continue;
            if (short[side > 0 ? tl * BASE + x : x * BASE + tl] >> 1 === 0) continue;
            for (let i = 0; i <= iMax; i++) {
              const lenMax = i + tailMax < left ? i + tailMax : left;
              for (let len = i + 1 < 3 ? 3 : i + 1; len <= lenMax; len++) {
                const b = bucketOf(x, i, len);
                const first = bStart[b];
                const count = bStart[b + 1] - first;
                for (let j0 = 0, chunk = bChunk[b] * BASE; j0 < count; j0 += 32, chunk += BASE) {
                  let bits = count - j0 >= 32 ? -1 : (1 << (count - j0)) - 1;
                  for (let m = banned; m !== 0 && bits !== 0; m &= m - 1) {
                    bits &= ~bHas[chunk + 31 - Math.clz32(m & -m)];
                  }
                  while (bits !== 0) {
                    const low = bits & -bits;
                    bits ^= low;
                    this.tryMove(f - i * dir, dir, bWords[first + j0 + 31 - Math.clz32(low)], true);
                    if (this.stopped) return;
                  }
                }
              }
            }
          }
        }
      }
    }
  }

  /** Lay candidate `w` from cell `start` along `dir` if every check passes, and search on. */
  private tryMove(start: number, dir: number, w: number, touching: boolean): void {
    const { board, rem, tiles, newLetters } = this;
    const len = this.wLen[w];
    if (board[start - dir] !== 0 || board[start + len * dir] !== 0) return;
    const s = this.wStart[w];
    const wLetters = this.wLetters;
    const base = this.nTiles;
    let nNew = 0;
    let ok = true;
    for (let k = 0, q = start; k < len; k++, q += dir) {
      const x = wLetters[s + k];
      const y = board[q];
      if (y !== 0) {
        if (y !== x) {
          ok = false;
          break;
        }
      } else {
        if (rem[x] === 0) {
          ok = false;
          break;
        }
        rem[x]--;
        tiles[base + nNew] = q;
        newLetters[base + nNew++] = x;
      }
    }

    if (ok && nNew > 0) {
      // The run across each new cell. Cells off the word's line don't change, so the board can
      // be read before the word is written.
      const perp = dir === ACROSS ? DOWN : ACROSS;
      for (let j = 0; j < nNew && ok; j++) {
        const q = tiles[base + j];
        const x = newLetters[base + j];
        const before = board[q - perp];
        const after = board[q + perp];
        if (before === 0 && after === 0) continue;
        if (touching) {
          // Exactly 2 letters, and a word.
          let code: number;
          if (before !== 0) {
            if (after !== 0 || board[q - 2 * perp] !== 0) ok = false;
            code = before * BASE + x;
          } else {
            if (board[q + 2 * perp] !== 0) ok = false;
            code = x * BASE + after;
          }
          if (this.short[code] >> 1 === 0) ok = false;
        } else {
          // A piece of some candidate.
          let a = q;
          while (board[a - perp] !== 0) a -= perp;
          let code = 0;
          for (let c = a; c !== q; c += perp) code = code * BASE + board[c];
          code = code * BASE + x;
          for (let c = q + perp; board[c] !== 0; c += perp) code = code * BASE + board[c];
          if (code < SHORT ? (this.short[code] & 1) === 0 : !this.longPieces.has(code)) ok = false;
        }
      }

      if (ok) {
        if (this.nodes >= this.maxNodes) {
          this.stopped = true;
        } else {
          this.nodes++;
          const { zLo, zHi } = this;
          const hashLo = this.hashLo;
          const hashHi = this.hashHi;
          let lo = hashLo;
          let hi = hashHi;
          for (let j = 0; j < nNew; j++) {
            const q = tiles[base + j];
            const x = newLetters[base + j];
            const z = q * BASE + x;
            board[q] = x;
            lo ^= zLo[z];
            hi ^= zHi[z];
          }
          this.hashLo = lo;
          this.hashHi = hi;
          this.nTiles = base + nNew;
          this.left -= nNew;
          this.visit();
          this.nTiles = base;
          this.left += nNew;
          this.hashLo = hashLo;
          this.hashHi = hashHi;
          for (let j = 0; j < nNew; j++) board[tiles[base + j]] = 0;
        }
      }
    }
    for (let j = 0; j < nNew; j++) rem[newLetters[base + j]]++;
  }

  /** A full grid: a solution if every run is a word, counted once per set of words. */
  private leaf(): void {
    this.leaves++;
    const { board, tiles, short, ids } = this;
    const n = this.nTiles;
    let m = 0;
    for (let t = 0; t < n; t++) {
      const p = tiles[t];
      for (let dir = ACROSS; dir <= DOWN; dir += DOWN - ACROSS) {
        if (board[p - dir] !== 0 || board[p + dir] === 0) continue;
        let code = 0;
        for (let c = p; board[c] !== 0; c += dir) code = code * BASE + board[c];
        const id = code < SHORT ? short[code] >> 1 : (this.longWords.get(code) ?? 0);
        if (id === 0) return;
        ids[m++] = id;
      }
    }
    for (let a = 1; a < m; a++) {
      const v = ids[a];
      let b = a - 1;
      while (b >= 0 && ids[b] > v) {
        ids[b + 1] = ids[b];
        b--;
      }
      ids[b + 1] = v;
    }
    let key = '';
    for (let a = 0; a < m; a++) key += String.fromCharCode(ids[a] & 0xffff, ids[a] >>> 16);
    if (this.seen.has(key)) return;
    this.seen.add(key);
    this.count++;
    if (this.collect || this.onSolution) {
      const solution = this.solution(m);
      if (this.collect) this.solutions.push(solution);
      this.onSolution?.(solution);
    }
    if (this.count >= this.maxSolutions) this.stopped = true;
  }

  private solution(m: number): Solution {
    const { board, tiles, ids, wLetters, wStart, wLen, letterOf, lexIndex } = this;
    const found: { word: string; index: number }[] = [];
    for (let a = 0; a < m; a++) {
      const w = ids[a] - 1;
      let s = '';
      for (let k = 0; k < wLen[w]; k++) s += letterOf[wLetters[wStart[w] + k]];
      found.push({ word: s, index: lexIndex[w] });
    }
    found.sort((x, y) => (x.word < y.word ? -1 : x.word > y.word ? 1 : 0));
    const words = found.map((f) => f.word);
    const indexes = found.map((f) => f.index);
    let r0 = SIZE;
    let r1 = -1;
    let c0 = SIZE;
    let c1 = -1;
    for (let t = 0; t < this.nTiles; t++) {
      const r = Math.floor(tiles[t] / SIZE);
      const c = tiles[t] % SIZE;
      if (r < r0) r0 = r;
      if (r > r1) r1 = r;
      if (c < c0) c0 = c;
      if (c > c1) c1 = c;
    }
    const rows: string[] = [];
    for (let r = r0; r <= r1; r++) {
      let row = '';
      for (let c = c0; c <= c1; c++) {
        const x = board[r * SIZE + c];
        row += x === 0 ? '.' : letterOf[x];
      }
      rows.push(row);
    }
    return { words, indexes, rows };
  }
}
