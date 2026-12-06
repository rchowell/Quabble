import { router, useFocusEffect, type ErrorBoundaryProps } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  BackHandler,
  Pressable,
  ScrollView,
  Text,
  View,
  type LayoutChangeEvent,
} from 'react-native';

import { Board, cellSizeFor, tileSizeFor } from '@/components/Board';
import { DiceTray, TRAY_TILE } from '@/components/DiceTray';
import { DragLayer } from '@/components/DragLayer';
import { MenuButton } from '@/components/MenuButton';
import { Overlay } from '@/components/Overlay';
import { Screen } from '@/components/Screen';
import { goBackOrHome, ScreenHeader } from '@/components/ScreenHeader';
import { DictionaryProvider, type Definition } from '@/game/dictionary';
import { BOARD_SIZE } from '@/game/grid';
import { useGame } from '@/game/useGame';
import { useHaptics } from '@/hooks/useHaptics';
import { useSettings } from '@/state/SettingsContext';
import { makeStyles, radius, spacing, type, useColors } from '@/theme';

/** Space between the board and the tray. */
const TRAY_GAP = spacing.sm;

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
  const colors = useColors();
  const haptics = useHaptics();
  const { showDefinitions, swapTiles } = useSettings();
  // The board is the largest square that fits above the tray, in the space between the header
  // and the Reset button. The board and tray are centred together in that space.
  const [area, setArea] = useState({ width: 0, height: 0 });
  const [trayHeight, setTrayHeight] = useState(0);
  const onPlayAreaLayout = useCallback((e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    setArea({ width, height });
  }, []);
  const onTrayLayout = useCallback((e: LayoutChangeEvent) => {
    setTrayHeight(e.nativeEvent.layout.height);
  }, []);
  const measured = area.width > 0 && trayHeight > 0;
  const boardWidth = measured
    ? Math.floor(Math.min(area.width, area.height - trayHeight - TRAY_GAP))
    : 0;

  const game = useGame(BOARD_SIZE, { swapTiles });
  const { solved, words, define, newRoll: resetRound, clearBoard: clearTiles, shuffleTray } = game;
  const [menuOpen, setMenuOpen] = useState(false);
  const [definitions, setDefinitions] = useState<Definition[] | null>(null);

  const placedIds = useMemo(
    () => new Set(game.dice.filter((d) => game.placements[d.id]).map((d) => d.id)),
    [game.dice, game.placements]
  );

  // Celebrate the solve and fetch the words' definitions for the Solved card.
  useEffect(() => {
    if (!solved) return;
    haptics.success();
    if (!showDefinitions) return;
    let cancelled = false;
    define(words)
      .then((d) => !cancelled && setDefinitions(d))
      .catch((e) => console.warn('Definition lookup failed', e));
    return () => {
      cancelled = true;
    };
  }, [solved, showDefinitions, words, define, haptics]);

  const newRoll = useCallback(() => {
    resetRound();
    setDefinitions(null);
    setMenuOpen(false);
    haptics.select();
  }, [resetRound, haptics]);

  // Reset sends invalid tiles back to the tray (all tiles if none are invalid); with all tiles
  // already there, it shuffles the tray.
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
        if (solved) return false;
        setMenuOpen((p) => !p);
        return true;
      });
      return () => sub.remove();
    }, [solved])
  );

  return (
    <View style={styles.root}>
      <DragLayer
        boardSize={BOARD_SIZE}
        ghostSize={Math.max(cellSizeFor(boardWidth), TRAY_TILE)}
        boardTileSize={tileSizeFor(boardWidth)}
        onDrop={game.drop}
        blocked={swapTiles ? null : game.blocked}
        trayBlocked={swapTiles ? null : game.trayBlocked}
        onDragStart={haptics.select}>
        <Screen style={styles.screen}>
          {/* Title left empty: space reserved for future header content. */}
          <View style={styles.header}>
            <ScreenHeader
              title={null}
              left={{ label: 'Menu', icon: 'menu', onPress: () => setMenuOpen(true) }}
              right={null}
            />
          </View>

          <View style={styles.playArea} onLayout={onPlayAreaLayout}>
            <View>
              {boardWidth > 0 ? <Board game={game} width={boardWidth} /> : null}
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
            <View onLayout={onTrayLayout}>
              <DiceTray
                dice={game.dice}
                tray={game.tray}
                rollId={game.rollId}
                selectedId={game.selected}
                onTilePress={(d) => game.pressTrayTile(d.id)}
                onSlotPress={game.pressTraySlot}
                onTrayPress={game.pressTray}
              />
            </View>
          </View>

          {/* Kept apart from the tray at the bottom of the screen so it isn't hit by accident. */}
          <MenuButton
            label={allInTray ? 'Shuffle' : 'Reset'}
            variant="ghost"
            onPress={resetOrShuffle}
            style={styles.clear}
          />
        </Screen>
      </DragLayer>

      <Overlay visible={menuOpen && !solved} title="Menu">
        <MenuButton label="Resume" variant="primary" onPress={() => setMenuOpen(false)} />
        <MenuButton label="New Roll" onPress={newRoll} />
        <MenuButton label="How to Play" onPress={() => router.push('/how-to-play')} />
        <MenuButton label="Settings" onPress={() => router.push('/settings')} />
        <MenuButton label="Quit to Menu" variant="ghost" onPress={quitToMenu} />
      </Overlay>

      <Overlay
        visible={solved}
        title="Solved!"
        titleColor={colors.valid}
        subtitle="Every letter, one grid.">
        {showDefinitions ? (
          <View style={styles.words}>
            <Text style={styles.wordsTitle}>YOUR WORDS</Text>
            <ScrollView style={styles.wordsList} contentContainerStyle={styles.wordsListContent}>
              {(definitions ?? words.map((word) => ({ word, definition: '' }))).map((d) => (
                <Text key={d.word} style={styles.wordsBody}>
                  <Text style={styles.word}>{d.word}</Text>
                  {d.definition ? ` — ${d.definition}` : ''}
                </Text>
              ))}
            </ScrollView>
          </View>
        ) : null}
        <MenuButton label="Play Again" variant="primary" onPress={newRoll} />
        <MenuButton label="Main Menu" variant="ghost" onPress={quitToMenu} />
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
  /** Puts the header back at the usual 24pt from the screen edge. */
  header: { paddingHorizontal: spacing.lg - spacing.sm },
  playArea: { flex: 1, justifyContent: 'center', gap: TRAY_GAP },
  loading: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: spacing.md },
  center: { textAlign: 'center' },
  clear: { alignSelf: 'center', minHeight: 44 },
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
  words: {
    backgroundColor: c.bg,
    borderRadius: radius.md,
    padding: spacing.md,
    gap: spacing.xs,
    marginBottom: spacing.sm,
  },
  wordsTitle: { ...type.caption, color: c.textMuted },
  wordsList: { maxHeight: 220 },
  wordsListContent: { gap: spacing.sm },
  wordsBody: { ...type.body, color: c.textMuted },
  word: { ...type.body, color: c.text },
}));
