import { useEffect, useState } from 'react';
import { Animated, Platform, Pressable, View } from 'react-native';

import { BOARD_SIZE } from '@/game/rules';
import type { Board as BoardModel, Cell as CellValue } from '@/game/types';
import { makeStyles, markColor, radius, spacing, type, useColors } from '@/theme';

interface Props {
  board: BoardModel;
  winningLine: readonly number[] | null;
  disabled: boolean;
  onPlay: (index: number) => void;
}

export function Board({ board, winningLine, disabled, onPlay }: Props) {
  const styles = useStyles();
  const rows = Array.from({ length: BOARD_SIZE }, (_, r) =>
    Array.from({ length: BOARD_SIZE }, (_, c) => r * BOARD_SIZE + c),
  );
  return (
    <View style={styles.board} accessibilityLabel="Game board">
      {rows.map((row, r) => (
        <View key={r} style={styles.row}>
          {row.map((i) => (
            <Cell
              key={i}
              index={i}
              value={board[i]}
              highlighted={winningLine?.includes(i) ?? false}
              dimmed={winningLine !== null && !winningLine.includes(i)}
              disabled={disabled || board[i] !== null}
              onPress={onPlay}
            />
          ))}
        </View>
      ))}
    </View>
  );
}

interface CellProps {
  index: number;
  value: CellValue;
  highlighted: boolean;
  dimmed: boolean;
  disabled: boolean;
  onPress: (index: number) => void;
}

function Cell({ index, value, highlighted, dimmed, disabled, onPress }: CellProps) {
  const styles = useStyles();
  const colors = useColors();
  const [pop] = useState(() => new Animated.Value(value ? 1 : 0));

  useEffect(() => {
    if (value) {
      pop.setValue(0);
      Animated.spring(pop, {
        toValue: 1,
        friction: 5,
        tension: 140,
        useNativeDriver: Platform.OS !== 'web',
      }).start();
    } else {
      pop.setValue(0);
    }
  }, [value, pop]);

  const row = Math.floor(index / BOARD_SIZE) + 1;
  const col = (index % BOARD_SIZE) + 1;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Row ${row}, column ${col}, ${value ?? 'empty'}`}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={() => onPress(index)}
      style={({ pressed }) => [
        styles.cell,
        highlighted && value && { backgroundColor: markColor(colors, value) + '33', borderColor: markColor(colors, value) },
        pressed && styles.cellPressed,
      ]}
    >
      {value ? (
        <Animated.Text
          style={[
            styles.mark,
            { color: markColor(colors, value), opacity: dimmed ? 0.35 : 1, transform: [{ scale: pop }] },
          ]}
        >
          {value}
        </Animated.Text>
      ) : null}
    </Pressable>
  );
}

const useStyles = makeStyles((c) => ({
  board: {
    width: '100%',
    maxWidth: 380,
    aspectRatio: 1,
    gap: spacing.sm,
  },
  row: { flex: 1, flexDirection: 'row', gap: spacing.sm },
  cell: {
    flex: 1,
    backgroundColor: c.surface,
    borderRadius: radius.md,
    borderWidth: 2,
    borderColor: 'transparent',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cellPressed: { backgroundColor: c.surfaceRaised },
  mark: { ...type.tile, fontSize: 64, includeFontPadding: false },
}));
