# Difficulty and solutions on the Play screen

## Intent

The solver deals a solvable roll, rates it and finds its best 5 solutions (`rollPuzzle`, `src/game/puzzle.ts`). The Play screen now uses all three:

1. **Every roll is solvable.** The game deals with `rollPuzzle`, which rolls again when a roll has no solution.
2. **The rating shows in the header**, centered above the board, as a ski-trail sign.
3. **A stuck player can give up and see the solutions,** drawn on the board one at a time with what their words mean.

Designs (claude.ai design canvases): header variations https://claude.ai/artifact/9AWU4AoQtuLYZ9psTsQyN1 (pill A chosen), solution layouts https://claude.ai/artifact/Rvkg2Q58zDM2HkQJBT4Tim (dialog and variant C chosen).

## Decided with the user

- **Pill A:** a pill with a border, centered in the header: a ski-trail symbol and the level. It has no fill of its own, so it takes the screen's background (changed from white after trying it on a phone). Easy is a green circle, medium a blue square, hard a black diamond, expert a double black diamond.
- **Eye at the top right** opens the solutions. A confirmation comes first.
- **Variant C:** the solution is drawn on the board. ‹ › arrows and "Solution N of 5" replace Reset at the bottom. The arrows are bare icons like the header's menu and eye (the round, bordered buttons of the mock were dropped after trying them on a phone). The header stays, except that the eye becomes an eye-off ("Hide solutions").
- **Definitions as in play, not a list** (changed after trying a list of words and definitions in the tray's space on a phone): tapping a solution's tile shows its word and definition in the strip above the board, as on the player's board. That frees the tray's space for the same result panel and Play Again as after a solve, so viewing solutions looks almost the same as a finished round.
- **Showing the solutions ends the round** (giving up).
- **After a solve,** the eye shows the solutions without asking.
- **While a roll is dealt and rated,** the screen shows a loading board rather than preparing the next roll ahead of time.

## Behaviour

- **Dealing:** New Roll, Play Again and a first launch empty the board and tray (the wells pulse) and the pill reads "Rating…". After that frame is on screen, `rollPuzzle` runs on the JS thread, typically in about 0.1 s on a phone and rarely over a second. The pulse runs on the UI thread, so it keeps moving while the solver blocks JS. Then the dice pop into the tray. With Reduce Motion on, the wells stay still.
- **Cold start:** while words.db opens, the Suspense fallback draws the same loading board, so the first launch shows one continuous loading screen.
- **Saved games:** the rating and the best solutions are saved with the game (`puzzle` in `quabble.game.v1`). A save from before this feature keeps its tiles and is rated just after the board appears. If such a roll turns out to have no solution, a new roll is dealt.
- **Eye:** disabled while dealing or rating, and during the solve celebration. It stays live during a drag, like the menu; a tile still held when the round ends goes back where it was. Hidden if no solution fits the 9×9 board.
- **Confirmation:** "Show solutions?" with "This ends the round. See the best ways to solve this roll, most common words first." The buttons are Show Solutions and Keep Playing. Keep Playing changes nothing.
- **Solutions mode:**
  - The board shows the solution centered, as plain tiles. VoiceOver reads it as one element, e.g. "Solution 2 of 5: BILL, HELD, HIT, KING".
  - Tapping a tile shows its word and definition in the strip above the board; tapping it again shows its other word (across, then down), exactly as on the player's board (`nextTileRun` over the solution's runs). The strip starts empty for each solution. The strip is always there while solutions show, even with the Show definitions setting off (decided with the user): then, while they show, the board is a little smaller on tablets (929 to 906 pt on a 13" iPad) and sits a little lower on phones, where it has height to spare.
  - The tray's space shows the round's result, the same as when the player's board shows: "Solved!" or "Round over", with Play Again.
  - The footer pager is one adjustable element for VoiceOver ("Solution, 2 of 5: BILL, HELD, HIT, KING"). The solution's tiles are buttons, as on the player's board, so the pager is where the solution's words are read out together.
  - Leaving and coming back returns to the solution last shown for that roll.
- **Round over:** after giving up, eye-off shows the player's own board, locked, with a "Round over" panel and Play Again in the tray's space. After a solve it shows the solved board and its "Solved!" panel, without replaying the celebration. In both cases the eye goes back to the solutions without asking. A round that is over isn't saved, so the next visit deals a new roll.
- **Footer:** one fixed 44-pt container for Shuffle/Reset, the solved screen's Reset and the pager, so the board never changes size between modes.

## Structure

- `src/game/savedGame.ts`: the saved game, its parsing, and the rating and solutions saved with it (pure).
- `src/game/solutions.ts`: placing a solution on the board, with its words as runs to read (pure).
- `src/game/useGame.ts`: dealing, rating older saves, giving up.
- `src/components/DifficultyPill.tsx`, `SolutionPager.tsx`, `IconButton.tsx`.
- `src/app/play.tsx`: the eye, the confirmation, which solution shows, and `PlaySkeleton` (the loading board while words.db opens).
- `src/app/how-to-play.tsx`: the difficulty legend and a "Stuck?" line, mirroring RULES.md.
- `src/components/Board.tsx`: `dealing` (pulse), `shown` (a solution), `locked` (a finished round).
