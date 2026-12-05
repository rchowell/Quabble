import { ScrollView, Text, View } from 'react-native';

import { Screen } from '@/components/Screen';
import { ScreenHeader } from '@/components/ScreenHeader';
import { fonts, makeStyles, spacing, type, useColors } from '@/theme';

const RULES = [
  'You and the CPU take turns placing your mark on a 3×3 grid.',
  'Get three of your marks in a row (across, down, or diagonally) to win.',
  'If all nine squares fill up with no row of three, the game is a draw.',
  'Use Restart to start the current game over, or Pause for more options.',
];

const LEVELS = [
  { name: 'Easy', text: 'Plays mostly at random. A good warm-up.' },
  { name: 'Medium', text: 'Always takes a win and blocks yours, but leaves openings.' },
  { name: 'Hard', text: 'Searches every possible game. It never loses.' },
];

export default function HowToPlay() {
  const styles = useStyles();
  const colors = useColors();
  return (
    <Screen>
      <ScreenHeader title="How to Play" />
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.heading}>Rules</Text>
        {RULES.map((r, i) => (
          <View key={i} style={styles.rule}>
            <Text style={styles.bullet}>{i + 1}</Text>
            <Text style={styles.body}>{r}</Text>
          </View>
        ))}
        <Text style={[styles.heading, { marginTop: spacing.lg }]}>CPU levels</Text>
        {LEVELS.map((l) => (
          <Text key={l.name} style={styles.body}>
            <Text style={{ color: colors.text, fontFamily: fonts.extraBold }}>{l.name}: </Text>
            {l.text}
          </Text>
        ))}
      </ScrollView>
    </Screen>
  );
}

const useStyles = makeStyles((c) => ({
  content: { gap: spacing.md, paddingBottom: spacing.xl },
  heading: { ...type.title, color: c.text },
  rule: { flexDirection: 'row', gap: spacing.md, alignItems: 'flex-start' },
  bullet: { ...type.heading, color: c.accent, width: 20 },
  body: { ...type.body, color: c.textMuted, flex: 1, lineHeight: 23 },
}));
