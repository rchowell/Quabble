import { View } from 'react-native';

import { Tile, type TileState } from '@/components/Tile';
import { makeStyles } from '@/theme';

interface Props {
  /** One string per row; '.' is an empty cell. e.g. ['CAT', '.N.', '.T.'] */
  rows: readonly string[];
  /** Cells to highlight, as "row,col" keys. */
  marks?: Readonly<Record<string, TileState>>;
  cell?: number;
}

const GAP = 3;

/** A small static crossword grid, for rule examples. */
export function MiniGrid({ rows, marks = {}, cell = 30 }: Props) {
  const styles = useStyles();
  return (
    <View
      style={styles.grid}
      accessible
      accessibilityLabel={`Grid: ${rows.map((r) => r.replace(/\./g, ' blank ')).join(', next row, ')}`}
    >
      {rows.map((row, r) => (
        <View key={r} style={styles.row}>
          {[...row].map((ch, c) =>
            ch === '.' ? (
              <View key={c} style={[styles.empty, { width: cell, height: cell }]} />
            ) : (
              <Tile key={c} letter={ch} size={cell} state={marks[`${r},${c}`]} />
            ),
          )}
        </View>
      ))}
    </View>
  );
}

const useStyles = makeStyles(() => ({
  grid: { gap: GAP, alignSelf: 'flex-start' },
  row: { flexDirection: 'row', gap: GAP },
  empty: {},
}));
