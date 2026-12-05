import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { BackHandler, Text, View } from 'react-native';

import { BoardPlaceholder } from '@/components/BoardPlaceholder';
import { DiceTray } from '@/components/DiceTray';
import { MenuButton } from '@/components/MenuButton';
import { Overlay } from '@/components/Overlay';
import { Screen } from '@/components/Screen';
import { goBackOrHome, ScreenHeader } from '@/components/ScreenHeader';
import { rollDice, type RolledDie } from '@/game/dice';
import { useHaptics } from '@/hooks/useHaptics';
import { useSettings } from '@/state/SettingsContext';
import { makeStyles, radius, spacing, type, useColors } from '@/theme';

/**
 * Play screen. The board is a placeholder until gameplay is built (see RULES.md);
 * the roll, menu and solved flows are real.
 */
export default function PlayScreen() {
  const styles = useStyles();
  const colors = useColors();
  const haptics = useHaptics();
  const { showDefinitions } = useSettings();

  const [dice, setDice] = useState<RolledDie[]>(() => rollDice());
  const [rollId, setRollId] = useState(0);
  const [menuOpen, setMenuOpen] = useState(false);
  const [solved, setSolved] = useState(false);

  const newRoll = useCallback(() => {
    setDice(rollDice());
    setRollId((n) => n + 1);
    setMenuOpen(false);
    setSolved(false);
    haptics.select();
  }, [haptics]);

  const markSolved = () => {
    setSolved(true);
    haptics.success();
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
    }, [solved]),
  );

  return (
    <View style={styles.root}>
      <Screen>
        <ScreenHeader
          title="Quabble"
          left={{ label: 'Menu', icon: 'menu', onPress: () => setMenuOpen(true) }}
          right={null}
        />

        <View style={styles.playArea}>
          <BoardPlaceholder />
          <DiceTray dice={dice} rollId={rollId} onTilePress={haptics.tap} />
        </View>

        {__DEV__ ? (
          <MenuButton label="Mark Solved (dev)" variant="ghost" onPress={markSolved} />
        ) : null}
      </Screen>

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
        subtitle="Every letter, one grid."
      >
        {showDefinitions ? (
          <View style={styles.words}>
            <Text style={styles.wordsTitle}>YOUR WORDS</Text>
            <Text style={styles.wordsBody}>Definitions will appear here.</Text>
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
  playArea: { flex: 1, justifyContent: 'center', gap: spacing.lg },
  words: {
    backgroundColor: c.bg,
    borderRadius: radius.md,
    padding: spacing.md,
    gap: spacing.xs,
    marginBottom: spacing.sm,
  },
  wordsTitle: { ...type.caption, color: c.textMuted },
  wordsBody: { ...type.body, color: c.textMuted },
}));
