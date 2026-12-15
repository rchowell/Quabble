import { router, useFocusEffect, type ErrorBoundaryProps } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AccessibilityInfo,
  ActivityIndicator,
  BackHandler,
  Pressable,
  Text,
  View,
  type LayoutChangeEvent,
} from 'react-native';
import Animated, { FadeIn, FadeInDown } from 'react-native-reanimated';

import { Board } from '@/components/Board';
import { DiceTray } from '@/components/DiceTray';
import { DragLayer } from '@/components/DragLayer';
import { MenuButton } from '@/components/MenuButton';
import { Overlay } from '@/components/Overlay';
import { playLayout } from '@/components/playLayout';
import { Screen } from '@/components/Screen';
import { goBackOrHome, ScreenHeader } from '@/components/ScreenHeader';
import { WordStrip } from '@/components/WordStrip';
import { DictionaryProvider } from '@/game/dictionary';
import { BOARD_SIZE } from '@/game/grid';
import { useGame } from '@/game/useGame';
import { useHaptics } from '@/hooks/useHaptics';
import { useRoomy } from '@/hooks/useRoomy';
import { ROOMY_CARD_WIDTH } from '@/layout';
import { useSettings } from '@/state/SettingsContext';
import { makeStyles, radius, spacing, type, useColors } from '@/theme';

/** Play screen: opens the word list, then runs the round. */
export default function PlayScreen() {
  return (
    <DictionaryProvider fallback={<Loading />}>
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

function Loading() {
  const styles = useStyles();
  const colors = useColors();
  return (
    <View style={styles.root}>
      <Screen>
        <ScreenHeader title="Quabble" />
        <View style={styles.loading}>
          <ActivityIndicator color={colors.accent} />
          <Text style={styles.wordsBody}>Opening the word list…</Text>
        </View>
      </Screen>
    </View>
  );
}

function PlayGame() {
  const styles = useStyles();
  const haptics = useHaptics();
  const { showDefinitions, swapTiles } = useSettings();
  const game = useGame(BOARD_SIZE, { swapTiles, tapReads: showDefinitions });
  // The board is the largest that fits with the tray (and the word strip above it), in the space
  // between the header and the Reset button; they're centred together there. Tablets get more room
  // around the grid, and in landscape the tray moves beside it (see `playLayout`).
  const roomy = useRoomy();
  const [area, setArea] = useState({ width: 0, height: 0 });
  const onPlayAreaLayout = useCallback((e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    setArea({ width, height });
  }, []);
  const slots = game.tray.length;
  const layout = useMemo(
    () => (area.width > 0 ? playLayout(area, roomy, slots, { strip: showDefinitions }) : null),
    [area, roomy, slots, showDefinitions]
  );

  const {
    solved,
    reading,
    newRoll: resetRound,
    restart: restartRound,
    clearBoard: clearTiles,
    shuffleTray,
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
    if (allInTray) shuffleTray();
    else clearTiles();
    haptics.select();
  };

  const quitToMenu = () => {
    setMenuOpen(false);
    goBackOrHome();
  };

  // Android hardware back toggles the menu instead of abandoning the puzzle.
  useFocusEffect(
    useCallback(() => {
      const sub = BackHandler.addEventListener('hardwareBackPress', () => {
        setMenuOpen((p) => !p);
        return true;
      });
      return () => sub.remove();
    }, [])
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
        onDragStart={haptics.select}>
        <Screen style={[styles.screen, roomy && styles.screenRoomy]}>
          {/* Title left empty: space reserved for future header content. */}
          <View style={!roomy && styles.header}>
            <ScreenHeader
              title={null}
              left={{ label: 'Menu', icon: 'menu', onPress: () => setMenuOpen(true) }}
              right={null}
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
                  {layout.strip ? <WordStrip {...layout.strip} reading={reading} /> : null}
                  <Board
                    game={game}
                    metrics={layout.board}
                    celebrate={solved}
                    onCelebrated={onCelebrated}
                  />
                  {/* Floats over the board's bottom edge so showing it doesn't resize the board. */}
                  {game.checkFailed ? (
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
                  Once solved, the (empty) tray stays laid out but invisible, so the board doesn't
                  move, and the result panel takes its place.
                */}
                <View>
                  <View
                    style={solved && styles.hidden}
                    pointerEvents={solved ? 'none' : 'auto'}
                    importantForAccessibility={solved ? 'no-hide-descendants' : 'auto'}
                    accessibilityElementsHidden={solved}>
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
                  {revealed ? (
                    <Animated.View
                      entering={FadeInDown.springify().damping(14)}
                      style={styles.result}
                      accessibilityLiveRegion="polite">
                      <Text accessibilityRole="header" style={styles.resultTitle}>
                        Solved!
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

          {/* Kept apart from the tray at the bottom of the screen so it isn't hit by accident. */}
          {solved ? (
            // Same spot as Reset, so the layout doesn't shift; empty until the result shows.
            <View style={styles.clear}>
              {revealed ? (
                <Animated.View entering={FadeIn.delay(150)}>
                  <MenuButton
                    label="Reset"
                    variant="ghost"
                    onPress={restart}
                    style={styles.clearButton}
                  />
                </Animated.View>
              ) : null}
            </View>
          ) : (
            <MenuButton
              label={allInTray ? 'Shuffle' : 'Reset'}
              variant="ghost"
              onPress={resetOrShuffle}
              style={styles.clear}
            />
          )}
        </Screen>
      </DragLayer>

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
  clear: { alignSelf: 'center', minHeight: 44 },
  /** The solved screen's Reset (same roll, empty board) sits in Reset's spot, at its height. */
  clearButton: { minHeight: 44 },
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
