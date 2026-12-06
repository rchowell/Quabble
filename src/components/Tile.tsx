import { Pressable, Text, View } from 'react-native';

import { makeStyles, type, useColors } from '@/theme';

export type TileState = 'idle' | 'valid' | 'invalid';

/** Corner radius of a tile of the given size (board wells match it). */
export const tileRadius = (size: number) => Math.round(size * 0.22);

/** Opacity of a placed tile that isn't part of any valid word. */
const DIM = 0.65;

interface Props {
  letter: string;
  size?: number;
  /**
   * Board check result. `valid` (in at least one word) draws at full opacity; `invalid` and `idle`
   * (in no word) draw dimmed. Omit for tiles off the board (tray, drag ghost, examples).
   */
  state?: TileState;
  /** Picked up for tap-to-place: drawn raised with an accent outline. */
  selected?: boolean;
  onPress?: () => void;
}

/** One letter tile: the face of a rolled die. */
export function Tile({ letter, size = 48, state, selected = false, onPress }: Props) {
  const styles = useStyles();
  const colors = useColors();
  const edge = selected ? colors.accent : colors.tileEdge;
  const box = {
    width: size,
    height: size,
    borderRadius: tileRadius(size),
    borderBottomWidth: Math.max(2, Math.round(size * 0.06)),
    borderColor: edge,
    opacity: state && state !== 'valid' ? DIM : 1,
  };
  const label = (
    <Text style={[styles.letter, { fontSize: Math.round(size * 0.6) }]} allowFontScaling={false}>
      {letter}
    </Text>
  );

  if (!onPress) {
    return (
      <View
        accessible
        accessibilityLabel={`Tile ${letter}`}
        style={[styles.tile, box, selected && styles.selected]}>
        {label}
      </View>
    );
  }
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Tile ${letter}`}
      accessibilityState={{ selected }}
      onPress={onPress}
      style={({ pressed }) => [
        styles.tile,
        box,
        selected && styles.selected,
        pressed && styles.pressed,
      ]}>
      {label}
    </Pressable>
  );
}

const useStyles = makeStyles((c) => ({
  tile: {
    backgroundColor: c.tile,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  selected: { borderWidth: 2, transform: [{ translateY: -3 }] },
  pressed: { transform: [{ translateY: 1 }, { scale: 0.96 }] },
  letter: { ...type.tile, color: c.tileInk, includeFontPadding: false },
}));
