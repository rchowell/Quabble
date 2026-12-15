/// <reference types="node" />
/**
 * Solver benchmark. See bench/README.md.
 *
 *   node bench/solver.bench.ts [options]
 *
 *   --rolls N          first N rolls of bench/rolls.txt (default: all)
 *   --roll LETTERS     solve only this roll (12 letters)
 *   --max-nodes N      node budget per roll (default 500000, the baseline's); 0 = none
 *   --time-limit-ms N  time budget per roll (default none; makes results machine-dependent)
 *   --repeat N         solve each roll N times and keep the fastest (default 1)
 *   --check            compare results with bench/baseline.tsv; exit 1 on any difference
 *   --write-baseline   write bench/baseline.tsv from this run
 *   --make-rolls N     print N new rolls (with --seed S, default 1) and exit
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { rollDice } from '../src/game/dice.ts';
import { Lexicon } from '../src/game/solver/lexicon.ts';
import { solve, type SolveResult } from '../src/game/solver/solve.ts';
import { WORD_LIST } from '../src/game/solver/wordList.generated.ts';

const ROLLS = fileURLToPath(new URL('rolls.txt', import.meta.url));
const BASELINE = fileURLToPath(new URL('baseline.tsv', import.meta.url));

const args = process.argv.slice(2);
const flag = (name: string) => args.includes(name);
function option(name: string): string | undefined {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : undefined;
}
const num = (name: string, fallback: number) => {
  const v = option(name);
  return v === undefined ? fallback : Number(v);
};

if (option('--make-rolls')) {
  const random = mulberry32(num('--seed', 1));
  const n = num('--make-rolls', 300);
  for (let k = 0; k < n; k++) {
    console.log(
      rollDice(random)
        .map((d) => d.letter)
        .join('')
    );
  }
  process.exit(0);
}

const maxNodes = num('--max-nodes', 500_000) || undefined;
const timeLimitMs = option('--time-limit-ms') ? num('--time-limit-ms', 0) : undefined;
const repeat = num('--repeat', 1);
let rolls = option('--roll')
  ? [option('--roll')!.toUpperCase()]
  : readFileSync(ROLLS, 'utf8').trim().split('\n');
if (option('--rolls')) rolls = rolls.slice(0, num('--rolls', rolls.length));

// The word list.
let t = performance.now();
const lexicon = new Lexicon(WORD_LIST);
const lexiconMs = performance.now() - t;

interface Row {
  roll: string;
  result: SolveResult;
  ms: number;
}
const rows: Row[] = [];
const started = performance.now();
for (const roll of rolls) {
  let best: Row | undefined;
  for (let k = 0; k < repeat; k++) {
    t = performance.now();
    // Solutions are built (the app will score them) but not kept.
    const result = solve(lexicon, roll, {
      maxNodes,
      timeLimitMs,
      collect: false,
      onSolution: () => {},
    });
    const ms = performance.now() - t;
    if (!best || ms < best.ms) best = { roll, result, ms };
  }
  rows.push(best!);
  if (rolls.length > 1 && process.stderr.isTTY) {
    process.stderr.write(`\r${rows.length}/${rolls.length} rolls`);
  }
}
const wall = performance.now() - started;
if (process.stderr.isTTY) process.stderr.write('\r\x1b[K');

// Report.
const sum = (f: (r: Row) => number) => rows.reduce((a, r) => a + f(r), 0);
const pct = (xs: number[], p: number) => {
  const s = [...xs].sort((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.floor((p / 100) * s.length))];
};
const fmt = (x: number) => Math.round(x).toLocaleString('en-US');
const ms = (x: number) => (x >= 1000 ? `${(x / 1000).toFixed(2)} s` : `${x.toFixed(1)} ms`);
const times = rows.map((r) => r.ms);
const nodes = sum((r) => r.result.stats.nodes);
const searchMs = sum((r) => r.result.stats.searchMs);
const setupMs = sum((r) => r.result.stats.setupMs);
const capped = rows.filter((r) => !r.result.complete);
const unsolvable = rows.filter((r) => r.result.complete && r.result.count === 0);
const counts = rows.filter((r) => r.result.complete).map((r) => r.result.count);

console.log(
  `node ${process.version}${process.execArgv.length ? ' ' + process.execArgv.join(' ') : ''}`
);
console.log(`word list: ${fmt(lexicon.size)} words, built in ${ms(lexiconMs)}`);
console.log(
  `rolls: ${rows.length}, budget: ${maxNodes ? fmt(maxNodes) + ' nodes' : 'no node limit'}` +
    (timeLimitMs ? `, ${fmt(timeLimitMs)} ms` : '') +
    (repeat > 1 ? `, best of ${repeat}` : '')
);
console.log(`total: ${ms(wall)} (search ${ms(searchMs)}, setup ${ms(setupMs)})`);
console.log(
  `per roll: p50 ${ms(pct(times, 50))}, p90 ${ms(pct(times, 90))}, p99 ${ms(pct(times, 99))}, max ${ms(Math.max(...times))}`
);
console.log(
  `setup per roll: p50 ${ms(
    pct(
      rows.map((r) => r.result.stats.setupMs),
      50
    )
  )}, max ${ms(Math.max(...rows.map((r) => r.result.stats.setupMs)))}`
);
console.log(`speed: ${fmt(nodes / (searchMs / 1000))} nodes/s (${fmt(nodes)} nodes)`);
console.log(
  `complete: ${rows.length - capped.length} of ${rows.length} rolls` +
    ` (${unsolvable.length} unsolvable); hit the budget: ${capped.length}`
);
if (counts.length) {
  console.log(
    `solutions (complete rolls): p50 ${fmt(pct(counts, 50))}, p90 ${fmt(pct(counts, 90))}, max ${fmt(Math.max(...counts))}`
  );
}
const slowest = [...rows].sort((a, b) => b.ms - a.ms).slice(0, Math.min(10, rows.length));
console.log(`\nslowest rolls:`);
for (const r of slowest) {
  const s = r.result.stats;
  console.log(
    `  ${r.roll}  ${ms(r.ms).padStart(9)}  ${fmt(s.nodes).padStart(11)} nodes` +
      `  ${fmt(r.result.count).padStart(9)} solutions${r.result.complete ? '' : '  (budget)'}`
  );
}

// Baseline: the deterministic fields only. Any change to them means the search changed.
const header = `# max_nodes=${maxNodes ?? 0}\nroll\tcandidates\tnodes\texpanded\tleaves\tsolutions\tcomplete`;
const line = (r: Row) => {
  const s = r.result.stats;
  return [
    r.roll,
    s.candidates,
    s.nodes,
    s.expanded,
    s.leaves,
    r.result.count,
    r.result.complete,
  ].join('\t');
};
if (timeLimitMs !== undefined && (flag('--check') || flag('--write-baseline'))) {
  console.error('\n--check and --write-baseline need a node budget, not a time limit.');
  process.exit(2);
}
if (flag('--write-baseline')) {
  writeFileSync(BASELINE, `${header}\n${rows.map(line).join('\n')}\n`);
  console.log(`\nwrote ${BASELINE}`);
}
if (flag('--check')) {
  const [budget, , ...lines] = readFileSync(BASELINE, 'utf8').trim().split('\n');
  if (budget !== header.split('\n')[0]) {
    console.error(`\nbaseline was made with ${budget.slice(2)}; rerun with the same --max-nodes.`);
    process.exit(2);
  }
  const want = new Map(lines.map((l) => [l.split('\t')[0], l]));
  const diffs = rows.filter((r) => want.get(r.roll) !== line(r));
  if (diffs.length) {
    console.error(`\nbaseline: ${diffs.length} of ${rows.length} rolls differ`);
    for (const r of diffs.slice(0, 10)) {
      console.error(`  want ${want.get(r.roll) ?? '(missing)'}\n  got  ${line(r)}`);
    }
    process.exit(1);
  }
  console.log(`\nbaseline: all ${rows.length} rolls match`);
}

function mulberry32(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let x = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}
