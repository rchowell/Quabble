import { router } from 'expo-router';
import { Text, View } from 'react-native';

import { MenuButton } from '@/components/MenuButton';
import { Screen } from '@/components/Screen';
import { ScoreBar } from '@/components/ScoreBar';
import { useGameSettings } from '@/state/GameSettingsContext';
import { makeStyles, spacing, type, useColors } from '@/theme';

const DIFFICULTY_LABEL = { easy: 'Easy', medium: 'Medium', hard: 'Hard' } as const;

export default function MainMenu() {
  const styles = useStyles();
  const colors = useColors();
  const { score, difficulty, humanMark } = useGameSettings();
  const played = score.wins + score.losses + score.draws;

  return (
    <Screen style={styles.container}>
      <View style={styles.hero}>
        <Text accessibilityRole="header" style={styles.title}>
          Quabble
        </Text>
        <Text style={styles.tagline}>
          Three in a row. Beat the <Text style={{ color: colors.accent }}>CPU</Text>.
        </Text>
        <Text style={styles.meta}>
          {DIFFICULTY_LABEL[difficulty]} · You play {humanMark}
        </Text>
      </View>

      <View style={styles.menu}>
        <MenuButton label="Play" variant="primary" onPress={() => router.push('/game')} />
        <MenuButton label="Settings" onPress={() => router.push('/settings')} />
        <MenuButton label="How to Play" onPress={() => router.push('/how-to-play')} />
      </View>

      {played > 0 ? <ScoreBar score={score} /> : <View style={styles.scorePlaceholder} />}
    </Screen>
  );
}

const useStyles = makeStyles((c) => ({
  container: { justifyContent: 'space-between' },
  hero: { flex: 1, justifyContent: 'center', alignItems: 'center', gap: spacing.sm },
  title: { ...type.display, color: c.text },
  tagline: { ...type.body, color: c.textMuted },
  meta: { ...type.caption, color: c.textMuted, marginTop: spacing.md },
  menu: { gap: spacing.md, marginBottom: spacing.xl },
  scorePlaceholder: { height: 62 },
}));
