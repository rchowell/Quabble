import { View } from 'react-native';

import { Tile } from '@/components/Tile';

const LETTERS = [...'QUABBLE'];

interface Props {
  /** Width the wordmark may fill, including room for the tiles' tilt. */
  maxWidth: number;
  /** Largest tile size; the wordmark shrinks below this to fit `maxWidth` but never grows past it. */
  maxTile: number;
}

/** "QUABBLE" spelled in tilted letter tiles. */
export function Wordmark({ maxWidth, maxTile }: Props) {
  const gap = Math.max(3, Math.round(maxTile * 0.13));
  const available = maxWidth - 8; // room for the tilt
  const size = Math.min(
    maxTile,
    Math.floor((available - (LETTERS.length - 1) * gap) / LETTERS.length)
  );

  return (
    <View
      style={{ flexDirection: 'row', gap }}
      accessible
      accessibilityRole="header"
      accessibilityLabel="Quabble">
      {LETTERS.map((ch, i) => (
        <View key={i} style={{ transform: [{ rotate: `${i % 2 === 0 ? -4 : 3}deg` }] }}>
          <Tile letter={ch} size={size} />
        </View>
      ))}
    </View>
  );
}
