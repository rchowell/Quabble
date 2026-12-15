/**
 * A set of 64-bit keys, each given as two 32-bit halves: open addressing with linear probing on
 * typed arrays (8 bytes a slot, at most half full). Far smaller and faster than a JS Set of
 * numbers or strings at millions of entries. The keys are random hashes, so the low half picks
 * the slot directly. (0, 0) is stored as (1, 0).
 */
export class HashSet64 {
  size = 0;
  private lo: Int32Array;
  private hi: Int32Array;
  private mask: number;

  constructor(capacityBits = 12) {
    this.lo = new Int32Array(1 << capacityBits);
    this.hi = new Int32Array(1 << capacityBits);
    this.mask = (1 << capacityBits) - 1;
  }

  /** Add a key. True if it was new. */
  add(lo: number, hi: number): boolean {
    if (lo === 0 && hi === 0) lo = 1;
    const los = this.lo;
    const his = this.hi;
    const mask = this.mask;
    let i = lo & mask;
    for (;;) {
      const a = los[i];
      const b = his[i];
      if (a === lo && b === hi) return false;
      if (a === 0 && b === 0) break;
      i = (i + 1) & mask;
    }
    los[i] = lo;
    his[i] = hi;
    if (++this.size * 2 > mask) this.grow();
    return true;
  }

  has(lo: number, hi: number): boolean {
    if (lo === 0 && hi === 0) lo = 1;
    let i = lo & this.mask;
    for (;;) {
      const a = this.lo[i];
      const b = this.hi[i];
      if (a === lo && b === hi) return true;
      if (a === 0 && b === 0) return false;
      i = (i + 1) & this.mask;
    }
  }

  /** Bytes held by the table. */
  get bytes(): number {
    return this.lo.byteLength + this.hi.byteLength;
  }

  private grow(): void {
    const oldLo = this.lo;
    const oldHi = this.hi;
    const cap = oldLo.length * 2;
    const los = (this.lo = new Int32Array(cap));
    const his = (this.hi = new Int32Array(cap));
    const mask = (this.mask = cap - 1);
    for (let k = 0; k < oldLo.length; k++) {
      const lo = oldLo[k];
      const hi = oldHi[k];
      if (lo === 0 && hi === 0) continue;
      let i = lo & mask;
      while (los[i] !== 0 || his[i] !== 0) i = (i + 1) & mask;
      los[i] = lo;
      his[i] = hi;
    }
  }
}
