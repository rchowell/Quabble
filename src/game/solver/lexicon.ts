/**
 * The solver's word list, held in memory as flat typed arrays, so the search never queries SQLite.
 *
 * Built from newline-separated uppercase words. Words keep the order they are given in; the
 * generated list (wordList.generated.ts) is sorted, so word indexes follow alphabetical order.
 *
 * Imports in src/game/solver carry their `.ts` extension so Node can run the benchmark and the
 * word-list script directly (bench/README.md).
 */
export class Lexicon {
  readonly size: number;
  /** Letter indexes (A = 0 … Z = 25) of every word, concatenated. */
  readonly letters: Uint8Array;
  /** Word `i` is `letters[starts[i]]` up to (not including) `letters[starts[i + 1]]`. */
  readonly starts: Int32Array;
  /** Bit `l` is set when the word contains letter `l`. */
  readonly masks: Int32Array;
  /** 1 when the word uses some letter more than once, so its letter set alone can't prove a fit. */
  readonly repeats: Uint8Array;
  private readonly need = new Int32Array(26);

  constructor(text: string) {
    let size = 0;
    let chars = 0;
    let inWord = false;
    for (let k = 0; k < text.length; k++) {
      const c = text.charCodeAt(k);
      if (c === 10) {
        inWord = false;
      } else {
        if (c < 65 || c > 90)
          throw new Error(`Lexicon: words must be A-Z, got ${JSON.stringify(text[k])}`);
        if (!inWord) size++;
        inWord = true;
        chars++;
      }
    }
    this.size = size;
    this.letters = new Uint8Array(chars);
    this.starts = new Int32Array(size + 1);
    this.masks = new Int32Array(size);
    this.repeats = new Uint8Array(size);

    let w = -1;
    let at = 0;
    inWord = false;
    for (let k = 0; k < text.length; k++) {
      const c = text.charCodeAt(k);
      if (c === 10) {
        inWord = false;
        continue;
      }
      if (!inWord) {
        w++;
        this.starts[w] = at;
        inWord = true;
      }
      const l = c - 65;
      const bit = 1 << l;
      if (this.masks[w] & bit) this.repeats[w] = 1;
      this.masks[w] |= bit;
      this.letters[at++] = l;
    }
    this.starts[size] = at;
  }

  /** A lexicon of these words, sorted and without duplicates. Handy for tests. */
  static fromWords(words: Iterable<string>): Lexicon {
    return new Lexicon([...new Set(words)].sort().join('\n'));
  }

  word(i: number): string {
    let s = '';
    for (let k = this.starts[i]; k < this.starts[i + 1]; k++) {
      s += String.fromCharCode(65 + this.letters[k]);
    }
    return s;
  }

  /**
   * Indexes of the words that can be spelled from `counts` (26 letter counts, A first), in
   * lexicon order. One pass over the list: the letter-set test rejects almost every word, and
   * only words with a repeated letter need counting.
   */
  fits(counts: ArrayLike<number>): number[] {
    let rackMask = 0;
    let total = 0;
    for (let l = 0; l < 26; l++) {
      if (counts[l] > 0) rackMask |= 1 << l;
      total += counts[l];
    }
    const outside = ~rackMask;
    const { masks, starts, letters, repeats, need } = this;
    const out: number[] = [];
    for (let i = 0; i < this.size; i++) {
      if ((masks[i] & outside) !== 0) continue;
      const s = starts[i];
      const e = starts[i + 1];
      if (e - s > total) continue;
      if (repeats[i] !== 0) {
        let ok = true;
        for (let k = s; k < e; k++) {
          const l = letters[k];
          if (++need[l] > counts[l]) ok = false;
        }
        for (let k = s; k < e; k++) need[letters[k]] = 0;
        if (!ok) continue;
      }
      out.push(i);
    }
    return out;
  }
}
