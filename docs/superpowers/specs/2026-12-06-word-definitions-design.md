# Word definitions above the board

## Intent

The dictionary (`assets/data/words.db`) stores a definition for every word, but the game only showed them after solving, in a "Your Words" overlay (since removed). Definitions can now appear during play, behind the **Show definitions** setting (on by default since 2026-12-15).

1. **On play:** when a placement forms a new word, its definition appears in a strip above the board.
2. **On tap:** tapping a placed tile shows the definition of a word that tile is in. If the tile is in two words (across + down), tapping again cycles to the other.

Likely why: learning what the odd-but-valid words mean (QI, CAT "to hoist an anchor") as you play.

**Decided with the user:** with definitions on, **tap reads, drag moves** on the board: tapping a placed tile shows its word instead of picking it up, and placed tiles move by dragging. Tray tap-to-place is unchanged.

## Behaviour

- **Strip:** fixed height, directly above the board, aligned by eye with its wells (it starts a third of the corner radius inside the first well, 3pt on phones: flush with the straight side looked too far left, half the radius too far right), reserved in the layout so the board never jumps. Two lines, no background: the word (heading, 18pt), then its definition (15pt, muted) on one line that shrinks to fit (96% of entries fit; the longest are cut off). Empty until a word is played or tapped: no prompt.
- **New word:** a valid run of 3+ letters (direction + start cell + word) that wasn't on the board at the previous check. If one move forms several, the longest shows (ties: across first). CAT→CATS shows CATS. Opening a saved game, New Roll and Reset (replay) show nothing until the next play.
- **Two-letter words are never shown**, played or tapped: they never count on their own (RULES.md rule 3).
- **Tap:** cycles the tile's words of 3+ letters (at most two: across, down). If the strip already shows one of them, the tap moves to the next; otherwise it starts at the first. A tile in no such word leaves the strip as it is.
- **Strip clears** when its word is no longer on the board.
- **Tap while a tile is selected** (a tray tile, or one picked up via the accessibility action) places the selected tile, as before.
- **Accessibility:** "activate" reads (same as a tap); a custom action **"Pick up"** selects the tile, so screen-reader users can still move board tiles. Each change of the strip is announced.
- **Solved:** tiles stay tappable for definitions during and after the celebration.
- **Definition text:** the raw entry, lightly flattened. Each sense's `HEAD (pos)\nmeaning` becomes `HEAD (pos) meaning`, and senses are joined with `·` (RAN → `RIN (v) to run or melt · RUN (v) to move by rapid steps`).
- **Setting:** **Show definitions**, on by default (it was off until 2026-12-15; a saved choice is kept). Off: no strip (no space reserved) and tapping a placed tile picks it up, as before. On: everything above. How to Play shows the controls text that matches.
- **Layout:** on phones the space kept below the board (the lift) is given up only when the screen runs short, so the board sits high; on tablets, which are height-bound, the strip takes the lift's place before the board shrinks.

## Approaches considered for the strip

- **Reserved in `playLayout` (chosen):** the board stays put, and on iPad landscape the strip adds height to the board column only.
- **A floating overlay:** rejected, because there is no free space on small phones or in iPad landscape.
- **The header's empty title slot:** rejected as too narrow for definitions of up to ~200 characters.

## Structure

- `src/game/dictionary.tsx`: `lookup` fetches definitions along with the word check; `definitionOf(word)` reads them synchronously.
- `src/game/wordInfo.ts`: pure helpers (`runKey`, `newlyPlayed`, `nextTileRun`, `formatDefinition`).
- `src/game/useGame.ts`: owns the shown word (`reading`), the newly-played detection (in the check effect) and tap semantics (`pressCell`, `pickUp`).
- `src/components/WordStrip.tsx`: the strip; `src/components/playLayout.ts` reserves its space.
