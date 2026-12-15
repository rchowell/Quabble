import { describe, expect, it } from '@jest/globals';

import { Lexicon } from '@/game/solver/lexicon';

const counts = (letters: string) => {
  const c = new Array<number>(26).fill(0);
  for (const l of letters) c[l.charCodeAt(0) - 65]++;
  return c;
};

describe('Lexicon', () => {
  const lex = Lexicon.fromWords(['TOE', 'CAT', 'AA', 'TOTE', 'CAT', 'ACT', 'TOT']);

  it('sorts and dedupes words', () => {
    expect(lex.size).toBe(6);
    expect([...Array(lex.size)].map((_, i) => lex.word(i))).toEqual([
      'AA',
      'ACT',
      'CAT',
      'TOE',
      'TOT',
      'TOTE',
    ]);
  });

  it('finds the words a rack can spell, counting repeated letters', () => {
    const fit = (rack: string) => lex.fits(counts(rack)).map((i) => lex.word(i));
    expect(fit('CATOE')).toEqual(['ACT', 'CAT', 'TOE']);
    expect(fit('CATTOE')).toEqual(['ACT', 'CAT', 'TOE', 'TOT', 'TOTE']);
    expect(fit('AAC')).toEqual(['AA']);
    expect(fit('')).toEqual([]);
  });

  it('rejects anything but A-Z', () => {
    expect(() => new Lexicon('cat')).toThrow();
    expect(() => new Lexicon('CAT\nDO G')).toThrow();
  });

  it('ignores blank lines', () => {
    expect(new Lexicon('\nCAT\n\nDOG\n').size).toBe(2);
  });
});
