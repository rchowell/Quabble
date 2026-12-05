# Handoff: implement Quabble gameplay

Date: 2026-12-05. For the next agent picking up this repo.

## Your job

Build the actual game on the Play screen. The player places the 12 rolled tiles onto a board. The app checks the grid against the rules and the dictionary, and the round ends when the grid is solved.

**`RULES.md` is the source of truth.** Read it in full before you write anything. If code and `RULES.md` disagree, `RULES.md` wins. Anything it lists under **Open Questions** is the user's decision: ask them, don't invent it.

Also read `AGENTS.md`. Expo changes every SDK release (this is SDK 58), so check the versioned docs before you touch any Expo API.

## What already exists (don't rebuild it)

The full app shell is built and tested on web and on the user's iPhone. Only the board itself is a placeholder.

| Area | File | Notes |
|---|---|---|
| Dice | `src/game/dice.ts` | `DICE` (12 face strings, exact copy of `RULES.md`), `rollDice(random?)` → `RolledDie[]` `{ id, die, letter }`. Real logic; reuse it. |
| Play screen | `src/app/play.tsx` | Holds `dice`, `rollId`, `menuOpen` and `solved`. It has a header menu icon, a Menu overlay (Resume / New Roll / How to Play / Settings / Quit) and a Solved overlay. **This is where the game goes.** |
| Board stand-in | `src/components/BoardPlaceholder.tsx` | A dashed 7×7 decorative grid. **Replace it** with the real board. |
| Tiles | `src/components/Tile.tsx` | One letter tile. Props: `size`, `state` (`'idle'`, `'valid'` or `'invalid'`), `onPress`. Use it on the board too. |
| Tray | `src/components/DiceTray.tsx` | The rolled tiles in rows of 6, with a staggered pop-in keyed on `rollId`. Has an `onTilePress(die)` callback. |
| Example grids | `src/components/MiniGrid.tsx` | A static grid drawn from rows like `['CAT', '.N.']`. Used on How to Play. |
| Overlays | `src/components/Overlay.tsx` | An in-screen modal card. Children go below the title. |
| Settings | `src/state/SettingsContext.tsx` | `theme`, `haptics` and `showDefinitions`, saved between launches through `src/state/storage.ts` (kv-store on native, `storage.web.ts` with localStorage on web). |
| Haptics | `src/hooks/useHaptics.ts` | `tap` / `select` / `success`. Already respects the setting and does nothing on web. Use `tap` when placing a tile and `success` on solve. |
| Theme | `src/theme.ts` | Use `makeStyles`, `useColors`, `spacing`, `radius` and `type`. The colours include `tile`, `tileInk`, `tileEdge`, `valid` and `invalid`. Pick font weights with `fontFamily: fonts.*`, never `fontWeight`. |
| Rules UI | `src/app/how-to-play.tsx` | Repeats `RULES.md` in plain language. **Update it together with `RULES.md`.** |
| Dictionary | `assets/data/words.db` | SQLite, `words(word TEXT PRIMARY KEY, definition TEXT) WITHOUT ROWID`. 196,601 rows, uppercase A–Z only, 2–15 letters. **Not loaded anywhere yet.** |

## Where the game plugs in (`src/app/play.tsx`)

1. Replace `<BoardPlaceholder />` with the real board.
2. Wire `DiceTray`'s `onTilePress` (currently just `haptics.tap`) into placement.
3. Replace the dev-only **"Mark Solved (dev)"** button (`__DEV__`) with real solve detection. Set `solved` when the grid validates. It may be worth keeping a dev shortcut; ask the user.
4. The Solved overlay has a **"Your words"** placeholder ("Definitions will appear here."), shown only when `showDefinitions` is on. Fill it with each word in the solved grid and its `definition` from `words.db`.
5. `newRoll()` must also clear the board.

## Suggested design for the logic (proposal, confirm with the user)

Keep the rules pure and testable, separate from the UI:

- **`src/game/grid.ts`**: board model. For example a sparse `Map<"r,c", RolledDie>`, or placements `{ dieId, row, col }[]`. Sparse fits RULES.md's "no fixed grid size".
- **`src/game/validate.ts`**: `validateGrid(placements, isWord) → { solved, runs, problems }`, with the dictionary passed in so it can be tested.
  1. All 12 tiles are placed.
  2. Find every **maximal** run across and down. Every run of 2 or more letters must satisfy `isWord`.
  3. Every tile is in at least one valid run of **3 or more** letters. Two-letter words never count toward this.
  4. All tiles are one orthogonally connected group (breadth-first search).
  5. Return enough detail per tile to colour invalid tiles with `Tile state="invalid"`.
- **Dictionary access** (`src/game/dictionary.ts`):
  - Open `words.db` with `expo-sqlite` (already installed). Either use `SQLiteProvider` with `assetSource={{ assetId: require('@/../assets/data/words.db') }}`, or open it directly.
  - Validation only checks a few runs at a time, so `SELECT word FROM words WHERE word IN (...)` is enough. Don't load all 196k words into memory unless profiling shows a need.
  - **Metro needs `db` in `resolver.assetExts`.** No `metro.config.js` exists yet, so create it.
  - **Web:** `expo-sqlite` on web also needs `wasm` in `assetExts`, plus `Cross-Origin-Embedder-Policy: credentialless` and `Cross-Origin-Opener-Policy: same-origin` headers. The exact snippet is in `node_modules/expo-sqlite/skills/expo-sqlite/references/web-and-config.md`. If you add it, check that settings still save on web.
- The checker you write is also the core of the solver the user wants later (`RULES.md` Open Questions). Keep it fast and free of side effects.

## Decisions that belong to the user (ask before building)

These are the user's calls, not yours. Ask them early, ideally one at a time, each with a recommendation:

- **Placing tiles:** tap a tray tile then tap a cell, drag and drop, or both. How a placed tile goes back to the tray, and whether tiles can be moved between cells.
- **Board size and viewport:** RULES.md sets no limit. Decide on a fixed visible grid (for example 7×7 or 9×9), a pannable or zoomable board, or a board that grows to fit.
- **Live feedback:** whether the board checks as you go (colouring valid and invalid runs) or only when every tile is placed. `palette.state.hit/near/miss` and `colors.valid/invalid` already exist.
- **Unsolvable rolls / getting stuck:** still open in RULES.md. The menu already has New Roll, which may be enough for now; confirm.
- **Testing:** there's no test framework yet. Recommend adding `jest-expo` for `validate.ts`, with the five RULES.md examples as the first cases, and ask before adding it.
- **Keeping a game in progress:** whether a half-finished board should survive leaving the screen or restarting the app. Nothing is saved yet.

## Conventions and things that will bite you

- **Use `npx expo install <pkg>`**, never `npm install`, to get SDK-compatible versions. This project uses npm (`package-lock.json`).
- **The shell rewrites some commands.** A hook rewrites shell commands through `rtk`. If `npx expo …` fails with `npm error Missing script: "expo"`, run it as `rtk proxy npx expo …`.
- **Typed routes** (`experiments.typedRoutes`): new routes cause type errors until the dev server regenerates `.expo/types`. Run `npx expo start` once, then typecheck again.
- **`ios/` is generated and gitignored.** Never edit it by hand. Native changes go through `app.json` and config plugins. Any new native dependency needs a new dev build.
- Routes live in `src/app/`. Keep game logic in `src/game/` and components in `src/components/`.
- Keep How to Play and RULES.md in step.
- Accessibility: existing components set `accessibilityRole` and `accessibilityLabel`. The board needs labels like "Row 3, column 4, tile R" or "empty".

## How to verify

1. `npx tsc --noEmit` and `npx expo lint` pass. AGENTS.md requires both before calling anything done.
2. **Web:** `npx expo start --web`.
   - Playwright drove the app well last session: launch it with `executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'` and a 390×844 viewport.
   - Match buttons with `getByRole('button', { name, exact: true })`, because "Play" also matches "How to Play".
   - Plain `chrome --headless --screenshot` cuts off the right edge at phone widths. Use Playwright instead.
3. **iPhone:** the user tests on a physical iPhone 12.
   - Find its UDID with `xcrun devicectl list devices`, then run `npx expo run:ios --device <UDID>`.
   - Later JS changes reload over Metro while that server keeps running.
4. Check every RULES.md worked example against `validateGrid`. All five should give the documented result.

## Current repo state

- All of this work is **uncommitted** on `main`. It includes `RULES.md`, the app shell, and `expo-sqlite`/`expo-haptics` in `package.json` and `app.json`. Don't commit unless the user asks.
- Tic-tac-toe has been fully removed. If you find anything about a CPU, X/O, or `GameSettings`, it's stale; delete it.
