import { describe, expect, it } from '@jest/globals';

import { DICE } from '@/game/dice';
import { getLexicon } from '@/game/solver';
import { Lexicon } from '@/game/solver/lexicon';
import { bruteForceSolve } from '@/game/solver/reference';
import { solve, zobristKeys, type SolveOptions, type Solution } from '@/game/solver/solve';
import { RANKED_WORDS, WORD_LIST } from '@/game/solver/wordList.generated';
import { grid } from '@/game/testGrid';
import { validateGrid } from '@/game/validate';

/** mulberry32: a small seeded PRNG. */
function rng(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const sorted = (s: string) => [...s].sort().join('');

/** Each solution, as its words joined by spaces. */
const keys = (solutions: Solution[]) => solutions.map((s) => s.words.join(' ')).sort();

function solveWith(words: string[], rack: string, options?: SolveOptions) {
  return solve(Lexicon.fromWords(words), rack, options);
}

/** Every solution must pass the game's own checker, use exactly the rack, and have its words. */
function expectValid(solutions: Solution[], rack: string, isWord: (w: string) => boolean) {
  for (const s of solutions) {
    const tiles = grid(s.rows);
    const result = validateGrid(tiles, rack.length, isWord);
    expect({ rows: s.rows, problems: result.problems }).toEqual({ rows: s.rows, problems: [] });
    expect(sorted(tiles.map((t) => t.letter).join(''))).toBe(sorted(rack));
    expect(result.runs.map((r) => r.word).sort()).toEqual(s.words);
  }
}

describe('solve: RULES.md cases', () => {
  it('CAT across, TOE down', () => {
    const r = solveWith(['CAT', 'TOE'], 'CATOE');
    expect(r.solutions).toEqual([
      { words: ['CAT', 'TOE'], indexes: [0, 1], rows: ['CAT', '..O', '..E'] },
    ]);
    expect(r.complete).toBe(true);
  });

  it('a tile in both a 2-letter and a 3-letter word', () => {
    expect(keys(solveWith(['CAT', 'ANT', 'AN'], 'CATNT').solutions)).toEqual(['ANT CAT']);
  });

  it('a tile only in a 2-letter word is not a solution', () => {
    expect(solveWith(['CAT', 'AN'], 'CATN').count).toBe(0);
  });

  it('a run that is not a word is not a solution', () => {
    // Six tiles need CAT and ATE side by side, which makes runs like CA, AT and TE.
    expect(solveWith(['CAT', 'ATE'], 'CATATE').count).toBe(0);
    expect(solveWith(['CAT', 'ATE', 'CA', 'AT', 'TE'], 'CATATE').count).toBeGreaterThan(0);
  });

  it('two islands are not a solution', () => {
    expect(solveWith(['CAT', 'DOG'], 'CATDOG').count).toBe(0);
  });
});

describe('solve: search traps', () => {
  it('joins words side by side through 2-letter words only', () => {
    // TOE and XIS share no tile: only EX holds them together.
    const r = solveWith(['TOE', 'XIS', 'EX'], 'TOEXIS');
    expect(r.solutions).toMatchObject([{ words: ['EX', 'TOE', 'XIS'], rows: ['TOE..', '..XIS'] }]);
  });

  it('counts a repeated word twice', () => {
    expect(keys(solveWith(['TOT'], 'TTTOO').solutions)).toEqual(['TOT TOT']);
  });

  it('extends a word into a longer one', () => {
    // FOOT then FOOTS, with S shared by SAX.
    const r = solveWith(['FOOT', 'FOOTS', 'SAX'], 'FOOTSAX');
    expect(keys(r.solutions)).toEqual(['FOOTS SAX']);
  });

  it('finds grids that need a cycle', () => {
    // A ring: CAT / A.O / BOT. Every word crosses two others.
    const words = ['CAT', 'BOT', 'CAB', 'TOT'];
    const r = solveWith(words, 'CATAOBOT');
    expect(keys(r.solutions)).toContain('BOT CAB CAT TOT');
    expectValid(r.solutions, 'CATAOBOT', (w) => words.includes(w));
  });

  it('reports an unsolvable roll as complete with no solutions', () => {
    const r = solveWith(['CAT', 'DOG'], 'CATZ');
    expect(r).toMatchObject({ count: 0, complete: true, solutions: [] });
  });

  it('needs 3 tiles at least', () => {
    expect(solveWith(['AT'], 'AT').count).toBe(0);
  });
});

describe('solve: budgets and options', () => {
  const words = [
    'AT',
    'TA',
    'ATE',
    'EAT',
    'TEA',
    'SEA',
    'SAT',
    'SET',
    'TAS',
    'ETA',
    'EAST',
    'SEAT',
  ];
  const rack = 'SEATTEA';
  const full = solveWith(words, rack);

  it('runs to the end without a budget', () => {
    expect(full.complete).toBe(true);
    expect(full.count).toBeGreaterThan(5);
    expect(full.count).toBe(full.solutions.length);
  });

  it('stops at maxNodes, exactly', () => {
    const r = solveWith(words, rack, { maxNodes: 50 });
    expect(r.complete).toBe(false);
    expect(r.stats.nodes).toBe(50);
  });

  it('stops at maxSolutions', () => {
    const r = solveWith(words, rack, { maxSolutions: 3 });
    expect(r).toMatchObject({ count: 3, complete: false });
    expect(r.solutions).toEqual(full.solutions.slice(0, 3));
  });

  it('streams solutions without keeping them', () => {
    const seen: Solution[] = [];
    const r = solveWith(words, rack, { collect: false, onSolution: (s) => seen.push(s) });
    expect(r.solutions).toEqual([]);
    expect(seen).toEqual(full.solutions);
  });

  it('limits the vocabulary with allow', () => {
    const lex = Lexicon.fromWords(words);
    const banned = new Set(['TEA', 'SEA', 'EAST']);
    const r = solve(lex, rack, { allow: (i) => !banned.has(lex.word(i)) });
    expect(r.count).toBeGreaterThan(0);
    expect(r.count).toBeLessThan(full.count);
    expect(keys(r.solutions)).toEqual(
      keys(full.solutions.filter((s) => !s.words.some((w) => banned.has(w))))
    );
  });

  it('is deterministic', () => {
    const again = solveWith(words, rack);
    expect(again.solutions).toEqual(full.solutions);
    expect(again.stats.nodes).toBe(full.stats.nodes);
  });
});

describe('solve matches a brute-force search', () => {
  // Random dictionaries over a few letters are dense enough to give grids with crossings,
  // side-by-side words, cycles and repeated words.
  const cases: { words: string[]; rack: string }[] = [];
  const random = rng(1);
  const alphabets = ['AERST', 'AEOTN', 'EILST'];
  for (let d = 0; d < 6; d++) {
    const alphabet = alphabets[d % alphabets.length];
    const words: string[] = [];
    const grow = (prefix: string, len: number, p: number) => {
      if (prefix.length === len) {
        if (random() < p) words.push(prefix);
        return;
      }
      for (const l of alphabet) grow(prefix + l, len, p);
    };
    grow('', 2, 0.3);
    grow('', 3, 0.3);
    grow('', 4, 0.05);
    grow('', 5, 0.01);
    for (let k = 0; k < 8; k++) {
      const n = 3 + Math.floor(random() * 5); // 3 to 7 tiles
      let rack = '';
      for (let j = 0; j < n; j++) rack += alphabet[Math.floor(random() * alphabet.length)];
      cases.push({ words, rack });
    }
  }

  it('on random dictionaries', () => {
    let total = 0;
    for (const { words, rack } of cases) {
      const want = [...bruteForceSolve(words, rack).keys()].sort();
      const got = solveWith(words, rack);
      expect({ rack, keys: keys(got.solutions) }).toEqual({ rack, keys: want });
      expect(got.complete).toBe(true);
      expectValid(got.solutions, rack, (w) => words.includes(w));
      total += want.length;
    }
    // Guard against a vacuous pass.
    expect(total).toBeGreaterThan(200);
  });

  it('on the real word list, with racks rolled from the dice', () => {
    const lex = getLexicon();
    const random = rng(7);
    let total = 0;
    for (let k = 0; k < 6; k++) {
      // 6 or 7 of the 12 dice, one face each.
      const dice = [...DICE].sort(() => random() - 0.5).slice(0, 6 + (k % 2));
      const rack = dice.map((faces) => faces[Math.floor(random() * 6)]).join('');
      const counts = new Array<number>(26).fill(0);
      for (const l of rack) counts[l.charCodeAt(0) - 65]++;
      const words = lex.fits(counts).map((i) => lex.word(i));
      const want = [...bruteForceSolve(words, rack).keys()].sort();
      const got = solve(lex, rack);
      expect({ rack, keys: keys(got.solutions) }).toEqual({ rack, keys: want });
      expectValid(got.solutions, rack, (w) => words.includes(w));
      total += want.length;
    }
    expect(total).toBeGreaterThan(0);
  });
});

describe('visited-set hashing', () => {
  it('keys that collide in their low 32 bits still differ in 64', () => {
    // XORs of 12 random keys, like 12-tile grids. About 10 of 300,000 share a low half by chance;
    // with independent halves none should share the high half too.
    const { lo, hi } = zobristKeys();
    const random = rng(3);
    const byLo = new Map<number, { hi: number; set: string }>();
    let lowCollisions = 0;
    for (let k = 0; k < 300_000; k++) {
      const picks = new Set<number>();
      while (picks.size < 12) picks.add(Math.floor(random() * lo.length));
      let a = 0;
      let b = 0;
      for (const i of picks) {
        a ^= lo[i];
        b ^= hi[i];
      }
      const set = [...picks].sort((x, y) => x - y).join();
      const prev = byLo.get(a);
      if (prev && prev.set !== set) {
        lowCollisions++;
        expect(prev.hi).not.toBe(b);
      }
      byLo.set(a, { hi: b, set });
    }
    expect(lowCollisions).toBeGreaterThan(0); // the test can fail
  });
});

describe('solve: the real word list', () => {
  it('holds every playable word, most common first', () => {
    const lex = getLexicon();
    expect(lex.size).toBe(150881);
    expect([lex.word(0), lex.word(1), lex.word(2)]).toEqual(['THE', 'TO', 'AND']);
    expect(RANKED_WORDS).toBeGreaterThan(80000);
    // Unranked words follow, alphabetically.
    expect(lex.word(RANKED_WORDS) < lex.word(lex.size - 1)).toBe(true);
  });

  it('gives the same results whatever order the words are in', () => {
    // A full search visits every reachable grid once, so its results can't depend on the order
    // moves are tried in. A hash collision in the visited set breaks this: it skips a grid.
    const roll = 'TGORBTHUKOZB';
    const byRank = solve(getLexicon(), roll);
    const byAlphabet = solve(Lexicon.fromWords(WORD_LIST.split('\n')), roll);
    expect(byRank.complete && byAlphabet.complete).toBe(true);
    expect(keys(byAlphabet.solutions)).toEqual(keys(byRank.solutions));
    const { nodes, expanded, leaves } = byRank.stats;
    expect(byAlphabet.stats).toMatchObject({ nodes, expanded, leaves });
  });

  it('solves a full roll', () => {
    const lex = getLexicon();
    const rack = 'TGALBHHEGOKJ';
    const r = solve(lex, rack, { maxSolutions: 200 });
    expect(r.count).toBe(200);
    const all = new Set(Array.from({ length: lex.size }, (_, i) => lex.word(i)));
    expectValid(r.solutions, rack, (w) => all.has(w));
  });
});
