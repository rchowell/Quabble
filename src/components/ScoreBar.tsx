import { StyleSheet, Text, View } from 'react-native';

import type { Score } from '@/state/GameSettingsContext';
import { colors, radius, spacing, type } from '@/theme';

export function ScoreBar({ score }: { score: Score }) {
  const items = [
    { label: 'WINS', value: score.wins, color: colors.o },
    { label: 'DRAWS', value: score.draws, color: colors.textMuted },
    { label: 'LOSSES', value: score.losses, color: colors.x },
  ];
  return (
    <View
      style={styles.bar}
      accessibilityLabel={`Session score: ${score.wins} wins, ${score.draws} draws, ${score.losses} losses`}
    >
      {items.map((it) => (
        <View key={it.label} style={styles.item}>
          <Text style={[styles.value, { color: it.color }]}>{it.value}</Text>
          <Text style={styles.label}>{it.label}</Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    paddingVertical: spacing.sm,
  },
  item: { flex: 1, alignItems: 'center' },
  value: { fontSize: 24, fontWeight: '800' },
  label: { ...type.caption, color: colors.textMuted },
});
