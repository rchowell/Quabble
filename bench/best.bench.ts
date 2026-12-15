/// <reference types="node" />
/**
 * Benchmark of the path the app uses: solveRoll (src/game/solver/index.ts), each roll's best 5
 * solutions and rating. See bench/README.md.
 *
 *   node bench/best.bench.ts [options]
 *
 *   --rolls N          first N rolls of bench/rolls.txt (default: all)
 *   --roll LETTERS     only this roll, and print its best solutions
 *   --repeat N         run each roll N times and keep the fastest (default 1)
 *   --check            compare results with bench/baseline-best.tsv; exit 1 on any difference
 *   --write-baseline   write bench/baseline-best.tsv from this run
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { getLexicon, RATINGS, solveRoll, type SolvedRoll } from '../src/game/solver/index.ts';

const ROLLS = fileURLToPath(new URL('rolls.txt', import.meta.url));
const BASELINE = fileURLToPath(new URL('baseline-best.tsv', import.meta.url));
const STEP_NAMES = ['1k', '2k', '5k', '10k', '20k', '40k', 'ranked', 'all'];

const args = process.argv.slice(2);
const flag = (name: string) => args.includes(name);
const option = (name: string) => {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : undefined;
};
const repeat = Number(option('--repeat') ?? 1);
let rolls = option('--roll')
  ? [option('--roll')!.toUpperCase()]
  : readFileSync(ROLLS, 'utf8').trim().split('\n');
if (option('--rolls')) rolls = rolls.slice(0, Number(option('--rolls')));

getLexicon(); // build the word list before timing

interface Row {
  roll: string;
  result: SolvedRoll;
  ms: number;
}
const rows: Row[] = [];
for (const roll of rolls) {
  let best: Row | undefined;
  for (let k = 0; k < repeat; k++) {
    const t = performance.now();
    const result = solveRoll(roll);
    const ms = performance.now() - t;
    if (!best || ms < best.ms) best = { roll, result, ms };
  }
  rows.push(best!);
}

const pct = (xs: number[], p: number) => {
  const s = [...xs].sort((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.floor((p / 100) * s.length))];
};
const ms = (x: number) => (x >= 1000 ? `${(x / 1000).toFixed(2)} s` : `${x.toFixed(1)} ms`);
const fmt = (x: number) => Math.round(x).toLocaleString('en-US');
const times = rows.map((r) => r.ms);
const nodes = rows.map((r) => r.result.steps.reduce((a, s) => a + s.nodes, 0));

console.log(
  `node ${process.version}${process.execArgv.length ? ' ' + process.execArgv.join(' ') : ''}`
);
console.log(`rolls: ${rows.length}${repeat > 1 ? `, best of ${repeat}` : ''}`);
console.log(
  `per roll: p50 ${ms(pct(times, 50))}, p90 ${ms(pct(times, 90))}, p99 ${ms(pct(times, 99))}, max ${ms(Math.max(...times))}`
);
console.log(
  `nodes per roll: p50 ${fmt(pct(nodes, 50))}, p99 ${fmt(pct(nodes, 99))}, max ${fmt(Math.max(...nodes))}`
);
const floors = STEP_NAMES.map((_, i) => rows.filter((r) => r.result.floor === i).length);
const none = rows.filter((r) => r.result.floor === null).length;
console.log(
  `easiest solution's vocabulary: ${STEP_NAMES.map((n, i) => `${n} ${floors[i]}`).join(', ')}, none ${none}`
);
const rated = RATINGS.map((rating) => rows.filter((r) => r.result.rating === rating).length);
console.log(`ratings: ${RATINGS.map((r, i) => `${r} ${rated[i]}`).join(', ')}, none ${none}`);
const incomplete = rows.filter((r) => !r.result.complete);
if (incomplete.length) console.log(`hit a budget: ${incomplete.map((r) => r.roll).join(' ')}`);

if (rows.length === 1) {
  const r = rows[0].result;
  console.log(
    `\n${rows[0].roll}: ${r.rating ?? 'unsolvable'} (difficulty ${r.difficulty ?? '-'}; vocabularies for 1–5 solutions: ${r.vocabularies.join(', ') || '-'})`
  );
  for (const s of r.solutions) {
    console.log(`  [${STEP_NAMES[s.step]}] ${s.words.join(' ')}   (${s.rows.join(' / ')})`);
  }
} else {
  console.log(`\nslowest rolls:`);
  for (const r of [...rows].sort((a, b) => b.ms - a.ms).slice(0, 8)) {
    const steps = r.result.steps.map((s) => `${s.solutions}`).join('/');
    console.log(
      `  ${r.roll}  ${ms(r.ms).padStart(9)}  ${(r.result.rating ?? '-').padEnd(6)}  solutions per step ${steps}`
    );
  }
}

// Baseline: deterministic fields only.
const header = 'roll\trating\tdifficulty\tfloor\tfloor_solutions\tcomplete\tsteps\tnodes\tbest';
const line = (r: Row) =>
  [
    r.roll,
    r.result.rating ?? '-',
    r.result.difficulty ?? '-',
    r.result.floor ?? '-',
    r.result.floorSolutions,
    r.result.complete,
    r.result.steps.length,
    r.result.steps.reduce((a, s) => a + s.nodes, 0),
    r.result.solutions[0]?.words.join(' ') ?? '-',
  ].join('\t');
if (flag('--write-baseline')) {
  writeFileSync(BASELINE, `${header}\n${rows.map(line).join('\n')}\n`);
  console.log(`\nwrote ${BASELINE}`);
}
if (flag('--check')) {
  const want = new Map(
    readFileSync(BASELINE, 'utf8')
      .trim()
      .split('\n')
      .slice(1)
      .map((l) => [l.split('\t')[0], l])
  );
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
