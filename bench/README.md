# Solver benchmarks

Two benchmarks share a fixed set of 200 rolls (`rolls.txt`, rolled from the real dice with seed 1):

- **`best.bench.ts`** times the path the app uses: `solveRoll` (src/game/solver/index.ts), each roll's best 5 solutions and its rating. Baseline: `baseline-best.tsv`.
- **`solver.bench.ts`** times the raw search (`solve`, src/game/solver/solve.ts) on every word with a node budget: the code's speed in nodes per second. Baseline: `baseline.tsv`.

```sh
npm run bench:best                            # the app's path, all 200 rolls (~2 s)
npm run bench:best -- --roll CGORLTHAKYKJ     # one roll, with its rating and best solutions
npm run bench:best -- --check                 # fail if any result differs from the baseline

npm run bench:solver                          # raw search, 500k-node budget per roll (~45 s)
npm run bench:solver -- --check
npm run bench:solver -- --roll CROFMHREKINT --max-nodes 0     # one roll, to the end
npm run bench:solver:profile -- --rolls 20    # also write a CPU profile to bench/profiles/
```

Open a `.cpuprofile` in Chrome DevTools (Performance tab, load profile) or at https://www.speedscope.app.

## Optimizing safely

Both benchmarks record only deterministic results in their baselines, so they catch a change that alters what the search finds:

1. Run both with `--check` before the change (they should pass).
2. Make the change. Run `npx jest src/game/solver`: it cross-checks `solve` against a brute-force solver and `findBest` against ranking a full solve.
3. Run both with `--check` again. A speed-up that keeps the search's moves and their order must match every roll.
4. A change that reorders moves changes which grids a capped roll reaches, so capped rows of `baseline.tsv` may differ; complete rows must still match exactly, since a full search can't depend on move order. A pruning change alters `nodes`/`expanded`/`leaves` but never `solutions` on a complete row. Once satisfied, rewrite the baseline with `--write-baseline` and say why in the commit.

## Reading the numbers

- **nodes**: moves that passed every check, seeds included. The unit of search effort; `nodes/s` is the speed of the code, independent of the roll mix.
- **budget** (raw search): a roll that hits `--max-nodes` stops early, marked `(budget)`. About half the rolls do: that benchmark measures speed, not solve time.
- **floor** (best path): the smallest vocabulary with a solution (1k = the 1,000 most common words, ... `ranked` = every word with a frequency, `all` = every word).

## Phones are slower: no JIT

These numbers come from V8 with its JIT. Hermes, on the phone, interprets bytecode. `node --jitless` approximates that. Node then can't strip TypeScript (that needs WebAssembly), so bundle to plain JS first, e.g. with Bun:

```sh
bun build bench/best.bench.ts --target=node --outfile=bench/profiles/best.mjs
cp bench/rolls.txt bench/profiles/ && node --jitless bench/profiles/best.mjs
```

## Rating cut points

`npm run ratings:calibrate` deals 10,000 puzzles as the game does and writes the difficulty percentiles that separate easy, medium, hard and expert to `src/game/solver/ratingCuts.generated.ts` (about 90 s). `npm run ratings:check` fails if they are stale. The baseline of `best.bench.ts` records each roll's difficulty and rating, so `--check` catches a change to either.

## Results so far (Apple M3, Node 24)

|                                          | JIT                            | `--jitless`                                 |
| ---------------------------------------- | ------------------------------ | ------------------------------------------- |
| Raw search speed                         | 1.64M nodes/s                  | 107k nodes/s                                |
| Word list build                          | 10 ms                          | 140 ms                                      |
| `solveRoll` (best 5 + rating), 200 rolls | p50 6 ms, p99 73 ms, max 74 ms | p50 87 ms, p90 361 ms, p99 1.1 s, max 1.2 s |

`solveRoll` on 5,000 rolls (JIT): p50 5 ms, p90 22 ms, p99 63 ms, max 309 ms; 24 rolls have no solution. Solving with every word instead (first 40 rolls, no budget): p50 0.6 s, p90 7 s, 2 still running after 20 s; median 17k solutions per roll.
