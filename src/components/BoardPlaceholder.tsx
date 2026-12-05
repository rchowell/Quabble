import { Text, View } from 'react-native';

import { makeStyles, radius, spacing, type } from '@/theme';

const LINES = 7;

/**
 * Stand-in for the real game board (see RULES.md). Replace this component when gameplay lands.
 */
export function BoardPlaceholder() {
  const styles = useStyles();
  return (
    <View style={styles.board} accessibilityLabel="Game board, coming soon">
      <View style={styles.grid} pointerEvents="none">
        {Array.from({ length: LINES }, (_, r) => (
          <View key={r} style={styles.row}>
            {Array.from({ length: LINES }, (_, c) => (
              <View key={c} style={styles.cell} />
            ))}
          </View>
        ))}
      </View>
      <Text style={styles.caption}>BOARD COMING SOON</Text>
    </View>
  );
}

const useStyles = makeStyles((c) => ({
  board: {
    width: '100%',
    maxWidth: 380,
    aspectRatio: 1,
    alignSelf: 'center',
    borderRadius: radius.lg,
    borderWidth: 2,
    borderStyle: 'dashed',
    borderColor: c.border,
    backgroundColor: c.surface,
    padding: spacing.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  grid: { position: 'absolute', top: spacing.sm, left: spacing.sm, right: spacing.sm, bottom: spacing.sm, gap: 4 },
  row: { flex: 1, flexDirection: 'row', gap: 4 },
  cell: { flex: 1, borderRadius: 6, backgroundColor: c.bg, opacity: 0.55 },
  caption: {
    ...type.caption,
    color: c.textMuted,
    backgroundColor: c.surface,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: radius.sm,
    overflow: 'hidden',
  },
}));
