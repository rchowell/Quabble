import { router, useFocusEffect, type ErrorBoundaryProps } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  BackHandler,
  Pressable,
  Text,
  View,
  type LayoutChangeEvent,
} from 'react-native';
import Animated, { FadeIn, FadeInDown } from 'react-native-reanimated';

import { Board, EmptyBoard } from '@/components/Board';
import { DiceTray, EmptyTray } from '@/components/DiceTray';
import { RATING_LABELS, DifficultyPill } from '@/components/DifficultyPill';
import { DragLayer } from '@/components/DragLayer';
import { MenuButton } from '@/components/MenuButton';
import { Overlay } from '@/components/Overlay';
import { playLayout } from '@/components/playLayout';
import { Screen } from '@/components/Screen';
import { goBackOrHome, ScreenHeader, type HeaderAction } from '@/components/ScreenHeader';
import { SolutionPager } from '@/components/SolutionPager';
import { WordStrip } from '@/components/WordStrip';
import { DICE } from '@/game/dice';
import { DictionaryProvider, useDictionary } from '@/game/dictionary';
import { BOARD_SIZE, type Pos } from '@/game/grid';
import { boardSolutions, cellId } from '@/game/solutions';
import { useGame } from '@/game/useGame';
import { formatDefinition, nextTileRun, runKey } from '@/game/wordInfo';
import { useHaptics } from '@/hooks/useHaptics';
import { useRoomy } from '@/hooks/useRoomy';
import { ROOMY_CARD_WIDTH } from '@/layout';
import { useSettings } from '@/state/SettingsContext';
import { makeStyles, radius, spacing, type } from '@/theme';

/** Play screen: opens the word list, then runs the round. */
export default function PlayScreen() {
  return (
    <DictionaryProvider fallback={<PlaySkeleton />}>
      <PlayGame />
    </DictionaryProvider>
  );
}

/**
 * Shown by Expo Router if the Play screen throws, most likely because words.db couldn't be
 * opened (for example on a web host without cross-origin isolation).
 */
export function ErrorBoundary({ error, retry }: ErrorBoundaryProps) {
  const styles = useStyles();
  if (__DEV__) console.warn('Play screen error', error);
  return (
    <View style={styles.root}>
      <Screen>
        <ScreenHeader title="Quabble" />
        <View style={styles.loading}>
          <Text style={styles.errorTitle}>Couldn’t open the word list</Text>
          <Text style={[styles.wordsBody, styles.center]}>
            The game needs its dictionary to check words. Try again, or restart the app.
          </Text>
          <MenuButton label="Try Again" variant="primary" onPress={() => void retry()} />
          <MenuButton label="Main Menu" variant="ghost" onPress={goBackOrHome} />
        </View>
      </Screen>
    </View>
  );
}

/**
 * The size of the play area (between the header and the footer), for `playLayout`: the board is
 * the largest that fits there with the tray (and the word strip above it), centred together.
 * Tablets get more room around the grid, and in landscape the tray moves beside it.
 */
function usePlayLayout() {
  const roomy = useRoomy();
  const { showDefinitions } = useSettings();
  const [area, setArea] = useState({ width: 0, height: 0 });
  const onPlayAreaLayout = useCallback((e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    setArea({ width, height });
  }, []);
  const layout = useMemo(
    () =>
      area.width > 0 ? playLayout(area, roomy, DICE.length, { strip: showDefinitions }) : null,
    [area, roomy, showDefinitions]
  );
  return { roomy, layout, onPlayAreaLayout };
}

const noop = () => {};

/**
 * The Play screen with nothing dealt: shown while the word list opens. It has the same header,
 * board and tray sizes as `PlayGame` dealing a roll, so a first launch shows one loading board.
 */
function PlaySkeleton() {
  const styles = useStyles();
  const { roomy, layout, onPlayAreaLayout } = usePlayLayout();
  return (
    <View style={styles.root}>
      <Screen style={[styles.screen, roomy && styles.screenRoomy]}>
        <View style={!roomy && styles.header}>
          <ScreenHeader
            title={<DifficultyPill rating={null} />}
            left={{ label: 'Menu', icon: 'menu', onPress: noop, disabled: true }}
            right={{ label: 'Show solutions', icon: 'eye', onPress: noop, disabled: true }}
          />
        </View>
        <View
          style={[styles.playArea, layout && { paddingBottom: layout.lift }]}
          onLayout={onPlayAreaLayout}>
          {layout && layout.board.width > 0 ? (
            <View
              style={[
                styles.group,
                { flexDirection: layout.side ? 'row' : 'column', gap: layout.gap },
              ]}>
              <View>
                {layout.strip ? <WordStrip {...layout.strip} reading={null} /> : null}
                <EmptyBoard metrics={layout.board} />
              </View>
              <EmptyTray
                slots={DICE.length}
                tileSize={layout.tray.tile}
                gap={layout.tray.gap}
                vertical={layout.tray.vertical}
              />
            </View>
          ) : null}
        </View>
        <View style={styles.footer} />
      </Screen>
    </View>
  );
}

/**
 * Which roll's solutions are showing (or were last shown, `open` false), which one, and the word
 * of it in the strip (`runKey`), if a tile was tapped.
 */
interface Peek {
  roll: number;
  page: number;
  open: boolean;
  read: string | null;
}

function PlayGame() {
  const styles = useStyles();
  const haptics = useHaptics();
  const dictionary = useDictionary();
  const { showDefinitions, swapTiles } = useSettings();
  const game = useGame(BOARD_SIZE, { swapTiles, tapReads: showDefinitions });
  const { roomy, layout, onPlayAreaLayout } = usePlayLayout();

  const {
    solved,
    reading,
    newRoll: resetRound,
    restart: restartRound,
    clearBoard: clearTiles,
    shuffleTray,
    deselect,
    giveUp,
  } = game;
  const [menuOpen, setMenuOpen] = useState(false);
  /**
   * The roll whose celebration has finished. The result panel shows only then, so the finished
   * grid gets its moment first; a new roll changes `rollId`, which hides the panel again.
   */
  const [revealedRoll, setRevealedRoll] = useState<number | null>(null);
  const revealed = solved && revealedRoll === game.rollId;
  const { rollId } = game;
  const onCelebrated = useCallback(() => {
    setRevealedRoll(rollId);
    AccessibilityInfo.announceForAccessibility('Solved! Every letter, one grid.');
  }, [rollId]);

  const placedIds = useMemo(
    () => new Set(game.dice.filter((d) => game.placements[d.id]).map((d) => d.id)),
    [game.dice, game.placements]
  );

  useEffect(() => {
    if (solved) haptics.success();
  }, [solved, haptics]);

  // Say how hard a roll is once it's rated (the pill changes silently otherwise). A game opened
  // with its rating already known isn't announced.
  const { rating } = game;
  const hadRating = useRef(rating !== null);
  useEffect(() => {
    if (rating === null) hadRating.current = false;
    else if (!hadRating.current) {
      hadRating.current = true;
      AccessibilityInfo.announceForAccessibility(`New roll. Difficulty: ${RATING_LABELS[rating]}`);
    }
  }, [rating]);

  // Solutions (RULES.md, "Solutions"): the best ways to solve the roll, drawn on the board one at a
  // time. Their tiles read like the player's: tap one for its word in the strip above the board.
  // Showing them ends the round, so they ask first, unless the round is already over.
  const solutions = useMemo(() => boardSolutions(game.solutions), [game.solutions]);
  const [confirmOpen, setConfirmOpen] = useState(false);
  /** Keyed by roll, so a new roll or a replay closes the solutions with no clean-up. */
  const [peek, setPeek] = useState<Peek | null>(null);
  const showing =
    !!peek && peek.open && peek.roll === rollId && !game.dealing && solutions.length > 0;
  const page = showing ? Math.min(peek.page, solutions.length - 1) : 0;
  const solution = showing ? solutions[page] : null;
  /** Bumped when the solutions' definitions arrive, to draw them. */
  const [, setDefined] = useState(0);
  /** A tile is being dragged: the solutions can't open under it. */
  const [dragging, setDragging] = useState(false);

  const showSolutions = useCallback(() => {
    // Back to the solution last shown for this roll, or the best one.
    const at = peek?.roll === rollId ? Math.min(peek.page, solutions.length - 1) : 0;
    deselect();
    setPeek({ roll: rollId, page: at, open: true, read: null });
    haptics.select();
    AccessibilityInfo.announceForAccessibilityWithOptions(
      `Showing solution ${at + 1} of ${solutions.length}`,
      { queue: true }
    );
    dictionary
      .lookup([...new Set(solutions.flatMap((s) => s.words))])
      .then(() => setDefined((n) => n + 1))
      .catch((e) => console.warn('Dictionary lookup failed', e));
  }, [peek, deselect, rollId, haptics, solutions, dictionary]);

  const hideSolutions = useCallback(() => {
    setPeek((p) => p && { ...p, open: false });
    haptics.select();
  }, [haptics]);

  /** Giving up: the round ends, then the solutions show. */
  const confirmShow = useCallback(() => {
    setConfirmOpen(false);
    giveUp();
    showSolutions();
  }, [giveUp, showSolutions]);

  const turnPage = useCallback(
    (next: number) => {
      setPeek((p) => p && { ...p, page: next, read: null });
      haptics.select();
    },
    [haptics]
  );

  /** Over and done with: solved (once the celebration ends) or given up. */
  const finished = revealed || game.gaveUp;
  /** The round is over (solutions only show then): the tray gives its space to the result. */
  const trayHidden = game.over || showing;
  const eye: HeaderAction | null = showing
    ? { label: 'Hide solutions', icon: 'eye-off', tint: 'accent', onPress: hideSolutions }
    : rating !== null && solutions.length === 0
      ? null // no solution fits the board: nothing to show
      : {
          label: 'Show solutions',
          icon: 'eye',
          onPress: finished ? showSolutions : () => setConfirmOpen(true),
          disabled: rating === null || dragging || (solved && !revealed),
        };

  /** Tap a solution's tile: its next word goes in the strip, as on the player's board. */
  const read = peek?.read ?? null;
  const readSolutionTile = useCallback(
    (pos: Pos) => {
      if (!solution) return;
      const run = nextTileRun(solution.runs, cellId(pos), read);
      if (!run) return;
      setPeek((p) => p && { ...p, read: runKey(run) });
      haptics.select();
    },
    [solution, read, haptics]
  );
  const solutionRun = solution?.runs.find((r) => runKey(r) === read);
  const solutionReading = solutionRun
    ? {
        word: solutionRun.word,
        definition: formatDefinition(dictionary.definitionOf(solutionRun.word) ?? ''),
      }
    : null;

  const newRoll = useCallback(() => {
    resetRound();
    setMenuOpen(false);
    haptics.select();
  }, [resetRound, haptics]);

  /** Replay the same roll from an empty board (the solved screen's Reset). */
  const restart = useCallback(() => {
    restartRound();
    setMenuOpen(false);
    haptics.select();
  }, [restartRound, haptics]);

  // Reset sends tiles in no valid 3+ letter word back to the tray (all tiles if there are none);
  // with all tiles already there, it shuffles the tray.
  const allInTray = placedIds.size === 0;
  const resetOrShuffle = () => {
    if (game.dealing) return;
    if (allInTray) shuffleTray();
    else clearTiles();
    haptics.select();
  };

  const quitToMenu = () => {
    setMenuOpen(false);
    goBackOrHome();
  };

  // Android hardware back closes the solutions question, or toggles the menu, instead of
  // abandoning the puzzle.
  useFocusEffect(
    useCallback(() => {
      const sub = BackHandler.addEventListener('hardwareBackPress', () => {
        if (confirmOpen) setConfirmOpen(false);
        else setMenuOpen((p) => !p);
        return true;
      });
      return () => sub.remove();
    }, [confirmOpen])
  );

  return (
    <View style={styles.root}>
      <DragLayer
        boardSize={BOARD_SIZE}
        ghostSize={layout ? Math.max(layout.board.cell, layout.tray.tile) : 0}
        boardTileSize={layout?.board.tile ?? 0}
        onDrop={game.drop}
        blocked={swapTiles ? null : game.blocked}
        trayBlocked={swapTiles ? null : game.trayBlocked}
        onDragStart={() => {
          setDragging(true);
          haptics.select();
        }}
        onDragEnd={() => setDragging(false)}>
        <Screen style={[styles.screen, roomy && styles.screenRoomy]}>
          <View style={!roomy && styles.header}>
            <ScreenHeader
              title={<DifficultyPill rating={rating} />}
              left={{ label: 'Menu', icon: 'menu', onPress: () => setMenuOpen(true) }}
              right={eye}
            />
          </View>

          <View
            style={[styles.playArea, layout && { paddingBottom: layout.lift }]}
            onLayout={onPlayAreaLayout}>
            {layout && layout.board.width > 0 ? (
              <View
                style={[
                  styles.group,
                  { flexDirection: layout.side ? 'row' : 'column', gap: layout.gap },
                ]}>
                <View>
                  {layout.strip ? (
                    <WordStrip
                      {...layout.strip}
                      reading={showing ? solutionReading : reading}
                      board={showing ? 'solution' : 'play'}
                    />
                  ) : null}
                  <Board
                    game={game}
                    metrics={layout.board}
                    celebrate={solved && !revealed}
                    onCelebrated={onCelebrated}
                    dealing={game.dealing}
                    locked={finished}
                    shown={solution?.cells}
                    shownLabel={
                      solution
                        ? `Solution ${page + 1} of ${solutions.length}: ${solution.words.join(', ')}`
                        : undefined
                    }
                    // Taps read only where there's a strip to read in (Show definitions).
                    onShownPress={game.tapReads ? readSolutionTile : undefined}
                  />
                  {/* Floats over the board's bottom edge so showing it doesn't resize the board. */}
                  {game.checkFailed && !showing ? (
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel="Couldn't check your words. Tap to try again."
                      onPress={game.retryCheck}
                      style={styles.banner}>
                      <Text style={styles.bannerText}>
                        Couldn’t check your words. Tap to try again.
                      </Text>
                    </Pressable>
                  ) : null}
                </View>
                {/*
                  Once the round is over, the tray stays laid out but invisible, so the board
                  doesn't move, and the result takes its place: the same whether the board shows
                  the player's grid or a solution.
                */}
                <View>
                  <View
                    style={trayHidden && styles.hidden}
                    pointerEvents={trayHidden ? 'none' : 'auto'}
                    importantForAccessibility={trayHidden ? 'no-hide-descendants' : 'auto'}
                    accessibilityElementsHidden={trayHidden}>
                    <DiceTray
                      dice={game.dice}
                      tray={game.tray}
                      rollId={game.rollId}
                      selectedId={game.selected}
                      tileSize={layout.tray.tile}
                      gap={layout.tray.gap}
                      vertical={layout.tray.vertical}
                      onTilePress={(d) => game.pressTrayTile(d.id)}
                      onSlotPress={game.pressTraySlot}
                      onTrayPress={game.pressTray}
                    />
                  </View>
                  {finished ? (
                    <Animated.View
                      entering={FadeInDown.springify().damping(14)}
                      style={styles.result}
                      accessibilityLiveRegion="polite">
                      <Text
                        accessibilityRole="header"
                        style={[styles.resultTitle, game.gaveUp && styles.resultTitleOver]}>
                        {game.gaveUp ? 'Round over' : 'Solved!'}
                      </Text>
                      {/* Stacked when the tray stands beside the board: its footprint is narrow. */}
                      <View
                        style={[
                          styles.resultActions,
                          roomy && styles.resultActionsRoomy,
                          layout.side && styles.resultActionsColumn,
                        ]}>
                        <MenuButton
                          label="Play Again"
                          variant="primary"
                          onPress={newRoll}
                          style={!layout.side && styles.resultPrimary}
                        />
                      </View>
                    </Animated.View>
                  ) : null}
                </View>
              </View>
            ) : null}
          </View>

          {/*
            Kept apart from the tray at the bottom of the screen so it isn't hit by accident. Its
            height is fixed, whatever it holds, so the board never changes size.
          */}
          <View style={styles.footer}>
            {showing ? (
              <SolutionPager
                page={page}
                count={solutions.length}
                words={solution?.words ?? []}
                onChange={turnPage}
              />
            ) : game.gaveUp ? null : solved ? (
              // The solved screen's Reset (same roll, empty board), once the result shows.
              revealed ? (
                <Animated.View entering={FadeIn.delay(150)}>
                  <MenuButton
                    label="Reset"
                    variant="ghost"
                    onPress={restart}
                    style={styles.footerButton}
                  />
                </Animated.View>
              ) : null
            ) : (
              <MenuButton
                label={allInTray ? 'Shuffle' : 'Reset'}
                variant="ghost"
                onPress={resetOrShuffle}
                style={styles.footerButton}
              />
            )}
          </View>
        </Screen>
      </DragLayer>

      <Overlay
        visible={confirmOpen}
        title="Show solutions?"
        subtitle="This ends the round. See the best ways to solve this roll, most common words first.">
        <MenuButton label="Show Solutions" variant="primary" onPress={confirmShow} />
        <MenuButton label="Keep Playing" onPress={() => setConfirmOpen(false)} />
      </Overlay>

      <Overlay visible={menuOpen} title="Menu">
        <MenuButton label="Resume" variant="primary" onPress={() => setMenuOpen(false)} />
        <MenuButton label="New Roll" onPress={newRoll} />
        <MenuButton label="How to Play" onPress={() => router.push('/how-to-play')} />
        <MenuButton label="Settings" onPress={() => router.push('/settings')} />
        <MenuButton label="Quit to Menu" variant="ghost" onPress={quitToMenu} />
      </Overlay>
    </View>
  );
}

const useStyles = makeStyles((c) => ({
  root: { flex: 1, backgroundColor: c.bg },
  /**
   * Narrower side padding than other screens, so the board can use more of the width, and no
   * bottom padding, so Reset sits at the bottom (the safe area still clears the home indicator).
   */
  screen: { paddingHorizontal: spacing.sm, paddingBottom: 0 },
  /**
   * Tablets: back to the usual 24pt side margin (`Screen` already spans the window; the board's
   * frame brings its own padding).
   */
  screenRoomy: { paddingHorizontal: spacing.lg },
  /** Puts the header back at the usual 24pt from the screen edge. */
  header: { paddingHorizontal: spacing.lg - spacing.sm },
  playArea: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  /** The board and tray, centred together; a row when the tray stands beside the board. */
  group: { alignItems: 'center' },
  loading: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: spacing.md },
  center: { textAlign: 'center' },
  /** The bottom row: Reset or Shuffle, the solved screen's Reset. */
  footer: { height: 44, alignSelf: 'stretch', alignItems: 'center', justifyContent: 'center' },
  footerButton: { minHeight: 44 },
  hidden: { opacity: 0 },
  /** Fills the tray's footprint exactly (the tray stays laid out underneath). */
  result: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: spacing.md,
    right: spacing.md,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
  },
  resultTitle: { ...type.title, color: c.valid },
  resultTitleOver: { color: c.text },
  resultActions: {
    flexDirection: 'row',
    gap: spacing.sm,
    alignSelf: 'center',
    width: '100%',
    maxWidth: 360,
  },
  resultActionsRoomy: { maxWidth: ROOMY_CARD_WIDTH },
  resultActionsColumn: { flexDirection: 'column' },
  resultPrimary: { flex: 1 },
  errorTitle: { ...type.heading, color: c.text },
  banner: {
    position: 'absolute',
    bottom: spacing.sm,
    alignSelf: 'center',
    backgroundColor: c.surface,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: c.invalid,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  bannerText: { ...type.body, color: c.invalid },
  wordsBody: { ...type.body, color: c.textMuted },
}));
