import { Pressable, Text, View } from 'react-native';

import { makeStyles, type, useColors } from '@/theme';

export type TileState = 'idle' | 'valid' | 'invalid';

interface Props {
  letter: string;
  size?: number;
  state?: TileState;
  onPress?: () => void;
}

/** One letter tile: the face of a rolled die. */
export function Tile({ letter, size = 48, state = 'idle', onPress }: Props) {
  const styles = useStyles();
  const colors = useColors();
  const edge = state === 'valid' ? colors.valid : state === 'invalid' ? colors.invalid : colors.tileEdge;
  const box = {
    width: size,
    height: size,
    borderRadius: Math.round(size * 0.22),
    borderBottomWidth: Math.max(2, Math.round(size * 0.08)),
    borderColor: edge,
  };
  const label = (
    <Text style={[styles.letter, { fontSize: Math.round(size * 0.52) }]} allowFontScaling={false}>
      {letter}
    </Text>
  );

  if (!onPress) {
    return (
      <View accessible accessibilityLabel={`Tile ${letter}`} style={[styles.tile, box]}>
        {label}
      </View>
    );
  }
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Tile ${letter}`}
      onPress={onPress}
      style={({ pressed }) => [styles.tile, box, pressed && styles.pressed]}
    >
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
  pressed: { transform: [{ translateY: 1 }, { scale: 0.96 }] },
  letter: { ...type.tile, color: c.tileInk, includeFontPadding: false },
}));
