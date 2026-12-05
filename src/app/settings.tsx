import { ScrollView, Text, View } from 'react-native';

import { MenuButton } from '@/components/MenuButton';
import { Screen } from '@/components/Screen';
import { ScreenHeader } from '@/components/ScreenHeader';
import { ScoreBar } from '@/components/ScoreBar';
import { SegmentedControl } from '@/components/SegmentedControl';
import type { Difficulty, Player } from '@/game/types';
import { useGameSettings, type FirstMove } from '@/state/GameSettingsContext';
import { makeStyles, spacing, type } from '@/theme';

const DIFFICULTIES = [
  { value: 'easy', label: 'Easy' },
  { value: 'medium', label: 'Medium' },
  { value: 'hard', label: 'Hard' },
] as const satisfies readonly { value: Difficulty; label: string }[];

const MARKS = [
  { value: 'X', label: 'X' },
  { value: 'O', label: 'O' },
] as const satisfies readonly { value: Player; label: string }[];

const FIRST_MOVES = [
  { value: 'human', label: 'You' },
  { value: 'cpu', label: 'CPU' },
  { value: 'alternate', label: 'Alternate' },
] as const satisfies readonly { value: FirstMove; label: string }[];

const DIFFICULTY_HINT: Record<Difficulty, string> = {
  easy: 'Mostly random. Takes a win if it sees one.',
  medium: 'Never misses a win or block, but not perfect.',
  hard: 'Perfect play. The best you can do is draw.',
};

export default function SettingsScreen() {
  const styles = useStyles();
  const s = useGameSettings();
  const played = s.score.wins + s.score.losses + s.score.draws;

  return (
    <Screen>
      <ScreenHeader title="Settings" />
      <ScrollView contentContainerStyle={styles.content}>
        <Section title="CPU difficulty" hint={DIFFICULTY_HINT[s.difficulty]}>
          <SegmentedControl
            accessibilityLabel="CPU difficulty"
            segments={DIFFICULTIES}
            value={s.difficulty}
            onChange={s.setDifficulty}
          />
        </Section>

        <Section title="Your mark" hint="Changing this starts a new game.">
          <SegmentedControl
            accessibilityLabel="Your mark"
            segments={MARKS}
            value={s.humanMark}
            onChange={s.setHumanMark}
          />
        </Section>

        <Section title="First move" hint="Who opens each game. Changing this starts a new game.">
          <SegmentedControl
            accessibilityLabel="First move"
            segments={FIRST_MOVES}
            value={s.firstMove}
            onChange={s.setFirstMove}
          />
        </Section>

        <Section title="Session score">
          <ScoreBar score={s.score} />
          <MenuButton
            label="Reset score"
            variant="ghost"
            disabled={played === 0}
            onPress={s.resetScore}
          />
        </Section>
      </ScrollView>
    </Screen>
  );
}

function Section({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  const styles = useStyles();
  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>{title.toUpperCase()}</Text>
      {children}
      {hint ? <Text style={styles.hint}>{hint}</Text> : null}
    </View>
  );
}

const useStyles = makeStyles((c) => ({
  content: { gap: spacing.xl, paddingBottom: spacing.xl },
  section: { gap: spacing.sm },
  sectionTitle: { ...type.caption, color: c.textMuted },
  hint: { ...type.body, fontSize: 14, color: c.textMuted },
}));
