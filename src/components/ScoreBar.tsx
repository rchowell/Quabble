import { Text, View } from 'react-native';

import type { Score } from '@/state/GameSettingsContext';
import { fonts, makeStyles, radius, spacing, type, useColors } from '@/theme';

export function ScoreBar({ score }: { score: Score }) {
  const styles = useStyles();
  const colors = useColors();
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

const useStyles = makeStyles((c) => ({
  bar: {
    flexDirection: 'row',
    backgroundColor: c.surface,
    borderRadius: radius.md,
    paddingVertical: spacing.sm,
  },
  item: { flex: 1, alignItems: 'center' },
  value: { fontFamily: fonts.extraBold, fontSize: 24 },
  label: { ...type.caption, color: c.textMuted },
}));
