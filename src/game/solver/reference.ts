/**
 * A brute-force Quabble solver, for checking `solve` in tests. It shares no code with it: it
 * tries every connected shape of the rack's size (every polyomino), filled with every arrangement
 * of the rack's letters, and keeps the grids RULES.md accepts. Far too slow for 12 tiles; fine
 * up to about 7.
 *
 * Returns each solution's words (sorted, space-separated) mapped to one grid that has them.
 */
export function bruteForceSolve(words: Iterable<string>, rack: string): Map<string, string[]> {
  const dict = new Set(words);
  const out = new Map<string, string[]>();
  const n = rack.length;
  if (n === 0) return out;
  const counts = new Map<string, number>();
  for (const l of rack) counts.set(l, (counts.get(l) ?? 0) + 1);
  const letters = [...counts.keys()].sort();

  for (const cells of polyominoes(n)) {
    const runs = runsOf(cells);
    // Rule 3, by shape alone: every cell must be in a run of 3+.
    const inLong = new Set<number>();
    for (const run of runs) if (run.length >= 3) run.forEach((c) => inLong.add(c));
    if (inLong.size !== n) continue;
    // Each run is checked once its last cell (in fill order) has a letter.
    const endingAt: number[][][] = cells.map(() => []);
    for (const run of runs) endingAt[Math.max(...run)].push(run);

    const assigned: string[] = new Array(n);
    const fill = (j: number) => {
      if (j === n) {
        const found = runs.map((run) => run.map((c) => assigned[c]).join('')).sort();
        const key = found.join(' ');
        if (!out.has(key)) out.set(key, render(cells, assigned));
        return;
      }
      for (const l of letters) {
        const left = counts.get(l)!;
        if (left === 0) continue;
        counts.set(l, left - 1);
        assigned[j] = l;
        if (endingAt[j].every((run) => dict.has(run.map((c) => assigned[c]).join('')))) {
          fill(j + 1);
        }
        counts.set(l, left);
      }
    };
    fill(0);
  }
  return out;
}

type Cell = [row: number, col: number];

/** Every fixed polyomino of `n` cells (rotations and reflections distinct), cells in reading
 * order, translated to start at row 0 and column 0. */
export function polyominoes(n: number): Cell[][] {
  let level = new Map<string, Cell[]>([['0,0', [[0, 0]]]]);
  for (let size = 2; size <= n; size++) {
    const next = new Map<string, Cell[]>();
    for (const cells of level.values()) {
      const taken = new Set(cells.map(([r, c]) => `${r},${c}`));
      for (const [r, c] of cells) {
        for (const [nr, nc] of [
          [r - 1, c],
          [r + 1, c],
          [r, c - 1],
          [r, c + 1],
        ]) {
          if (taken.has(`${nr},${nc}`)) continue;
          const grown = normalize([...cells, [nr, nc]]);
          const key = grown.map(([a, b]) => `${a},${b}`).join(';');
          if (!next.has(key)) next.set(key, grown);
        }
      }
    }
    level = next;
  }
  return [...level.values()];
}

function normalize(cells: Cell[]): Cell[] {
  const r0 = Math.min(...cells.map(([r]) => r));
  const c0 = Math.min(...cells.map(([, c]) => c));
  return cells.map(([r, c]): Cell => [r - r0, c - c0]).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
}

/** Every maximal run of 2+ cells, across and down, as indexes into `cells` in reading order. */
function runsOf(cells: Cell[]): number[][] {
  const index = new Map(cells.map(([r, c], i) => [`${r},${c}`, i]));
  const runs: number[][] = [];
  for (const [dr, dc] of [
    [0, 1],
    [1, 0],
  ]) {
    for (const [r, c] of cells) {
      if (index.has(`${r - dr},${c - dc}`)) continue;
      const run: number[] = [];
      for (let k = 0; index.has(`${r + k * dr},${c + k * dc}`); k++) {
        run.push(index.get(`${r + k * dr},${c + k * dc}`)!);
      }
      if (run.length >= 2) runs.push(run);
    }
  }
  return runs;
}

function render(cells: Cell[], letters: string[]): string[] {
  const rows = Math.max(...cells.map(([r]) => r)) + 1;
  const cols = Math.max(...cells.map(([, c]) => c)) + 1;
  const grid = Array.from({ length: rows }, () => new Array<string>(cols).fill('.'));
  cells.forEach(([r, c], i) => (grid[r][c] = letters[i]));
  return grid.map((row) => row.join(''));
}
