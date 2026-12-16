# Quabble — Game Rules

This file is the source of truth for how Quabble plays. Read it before writing or changing any game logic (dice, board, validation, win detection). If code and this file disagree, this file wins — or ask the user to update it. Do not invent rules for anything listed under **Open Questions**; ask instead.

## Overview

Quabble is a solo word puzzle. The player rolls 12 lettered dice, then arranges all 12 letters into a single crossword-style grid of valid words. The round ends when the puzzle is solved, or when the player gives up and looks at the solutions.

## The Dice

There are exactly 12 dice, each with 6 faces. Letters are stored and displayed in **UPPERCASE**.

| Die | Faces    |
| --- | -------- |
| 1   | `CMTSCT` |
| 2   | `GRGLRD` |
| 3   | `EAEOAO` |
| 4   | `RFDLWL` |
| 5   | `MLBMLY` |
| 6   | `THHPWT` |
| 7   | `NRHRNH` |
| 8   | `IUEAOU` |
| 9   | `PFPKVG` |
| 10  | `YIIONN` |
| 11  | `XNBZSK` |
| 12  | `BCCTDJ` |

- Repeated letters on a die are intentional. They weight the odds of that letter coming up. Do not deduplicate them.
- Each face is a single letter. There is no `Qu` face or any other multi-letter face.
- Vowels are scarce **by design**. Only dice 3 and 8 are all vowels, and die 10 is half vowels. Do not "fix" the dice to add vowels.

## Rolling

- A roll gives each of the 12 dice one face, picked uniformly from its 6 faces.
- The rolled letter is fixed. The player cannot change, rotate or reroll a single die.
- About 1 roll in 140 has no solution. The game never deals one: it checks each roll with the solver (`src/game/puzzle.ts`, `rollPuzzle`) and rolls all 12 dice again until the roll has a solution.

## Difficulty

- Every roll is rated **easy**, **medium**, **hard** or **expert**. The rating shows above the board.
- The rating measures how far down a list of words, most common first, the player must know words to solve the roll. With V(k) the fewest such words that give the roll k different solutions (different sets of words), the roll's difficulty is √(V(1) × V(5)). Word commonness comes from wordfreq (`data/word-ranks.tsv`).
- The levels are percentiles of difficulty among the rolls the game deals: **easy** is the easiest 50%, **medium** the next 25% (to the 75th percentile), **hard** the next 15% (to the 90th), **expert** the hardest 10%.
- The same roll always gets the same rating, on every device. Changing the dice, the dictionary, the word ranks or the formula means measuring the percentiles again (`npm run ratings:calibrate`).
- Implementation: `src/game/solver/rating.ts`.

## Placing Tiles

- Each rolled die becomes one tile. All 12 tiles must be placed, each exactly once.
- Tiles go on a square grid, one tile per cell.
- Words read **left to right** (across) and **top to bottom** (down) only. No diagonals, no reversed reading.
- There is no fixed grid size limit in the rules. Any board size limit is a UI decision.

## What Makes a Solved Grid

A grid is solved when **all** of these are true:

1. **All 12 tiles are placed.**
2. **Every run is a word.** Any maximal run of 2 or more adjacent tiles, across or down, must be a valid word in the dictionary. A single invalid run makes the whole grid invalid, even if every tile is otherwise covered.
3. **Every tile is in a word of 3+ letters.** Each tile must belong to at least one valid word that is 3 or more letters long (across or down).
   - Valid two-letter words are allowed in the grid, but they **never** satisfy this rule on their own.
   - A tile that is in both a valid 2-letter word and a valid 3+ letter word is fine.
   - A tile whose only words are 2 letters long makes the grid unsolved.
4. **All tiles form one connected group.** Every tile must be reachable from every other tile through orthogonally adjacent tiles. No separate islands.

A "run" is a maximal sequence: it's bounded by empty cells or the grid edge on both ends. `CAT` inside the row `.CATS.` is not a run. `CATS` is.

## Worked Examples

`.` is an empty cell. All words below are checked against `words.db`.

**Valid.** `CAT` across, `TOE` down:

```
C A T
. . O
. . E
```

**Valid: a tile in both a 2-letter and a 3-letter word.** `CAT` across, `ANT` down. `A` is in both `CAT` and `ANT`:

```
C A T
. N .
. T .
```

**Invalid: a tile only in a 2-letter word.** `CAT` across, `AN` down. `AN` is a valid word and `A` is fine (it's in `CAT`), but `N` is only in `AN`, a 2-letter word:

```
C A T
. N .
```

**Invalid: a run that isn't a word.** Row 2 reads `NT` and column 3 reads `TT`, and neither is a word:

```
C A T
. N T
```

**Invalid: not connected.** `CAT` and `DOG` are each valid, but they form two separate islands:

```
C A T . D O G
```

## End of Round

- The round ends when the grid is solved, or when the player gives up by showing the solutions (see **Solutions**).
- There is no timer, no score and no partial credit.

## Solutions

- The player can look at the roll's best solutions: up to 5, best first. Best means its rarest word is in the most common band possible (the top 1,000 words, then 2,000, 5,000 and so on), then its longest word is as short as possible, then its words are the most common overall (`src/game/solver/best.ts`).
- Showing them ends the round: the player gives up. The game asks first, unless the round is already over (solved or given up), when they show straight away.
- The player's board stays as it was, but locked. Once the round is over, the player can switch between the solutions and their own board, then start a new roll.
- A solution too big for the board isn't shown. None has been seen yet: in 2,000 sampled rolls, every best solution fits 9×9.

## Dictionary

- File: `assets/data/words.db` (SQLite).
- Schema: `words(word TEXT PRIMARY KEY, definition TEXT)`, `WITHOUT ROWID`.
- About 196,601 entries. Words are 2 to 15 letters long, uppercase `A–Z` only.
- A word is valid if and only if it exists in this table. Match in uppercase.
- The `definition` column is available for display, for example to show what a word means. It plays no part in validation.

## Open Questions (not yet decided — ask the user, don't invent)

- **Hints.** It's not decided whether a stuck player can get a hint. (A new roll is in the menu, and giving up shows the solutions.)
- **Board size / UI limits.** The rules set no limit. The playable board size is a UI decision not yet made.
