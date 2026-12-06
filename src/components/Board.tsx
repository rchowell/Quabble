import { Pressable, View } from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';

import { DraggableTile, useDrag } from '@/components/DragLayer';
import { BOARD_SIZE, posKey, type Pos } from '@/game/grid';
import type { Game } from '@/game/useGame';
import { makeStyles, radius, useColors } from '@/theme';

/** Inset between a cell's edge and its tile: a hairline gap keeps neighbouring dice distinct. */
const INSET = 1;
/** Size of an empty cell's marker, as a fraction of the cell. */
const MARKER = 0.4;
export const BOARD_PADDING = 4;

/** Width of one board cell for a board of the given outer width. */
export const cellSizeFor = (boardWidth: number) => (boardWidth - BOARD_PADDING * 2) / BOARD_SIZE;

/** Size of a tile sitting in a board cell, for a board of the given outer width. */
export const tileSizeFor = (boardWidth: number) => cellSizeFor(boardWidth) - INSET * 2;

interface Props {
  game: Game;
  /** Outer width (and height) of the board. */
  width: number;
}

/** The 9×9 play grid. Tap a cell to place the selected tile; tap or drag placed tiles to move them. */
export function Board({ game, width }: Props) {
  const styles = useStyles();
  const colors = useColors();
  const { hover, setBoardView } = useDrag();
  const cell = cellSizeFor(width);
  const tileSize = tileSizeFor(width);
  const marker = Math.round(cell * MARKER);
  /** What an empty cell shows; also drawn in place of a tile while it is picked up. */
  const emptyMarker = (
    <View style={[styles.empty, { width: marker, height: marker, borderRadius: marker * 0.3 }]} />
  );
  const diceById = new Map(game.dice.map((d) => [d.id, d]));

  const hoverStyle = useAnimatedStyle(() => {
    const h = hover.get();
    if (h < 0) return { opacity: 0 };
    return {
      opacity: 1,
      transform: [
        { translateX: (h % BOARD_SIZE) * cell },
        { translateY: Math.floor(h / BOARD_SIZE) * cell },
      ],
    };
  });

  const rows = Array.from({ length: BOARD_SIZE }, (_, row) => row);

  return (
    <View style={[styles.board, { width, height: width }]}>
      <View ref={setBoardView} style={styles.grid} collapsable={false}>
        <Animated.View
          pointerEvents="none"
          style={[
            styles.hover,
            { width: cell, height: cell, borderColor: colors.accent },
            hoverStyle,
          ]}
        />
        {rows.map((row) => (
          <View key={row} style={styles.row}>
            {rows.map((col) => {
              const pos: Pos = { row, col };
              const id = game.occupied.get(posKey(pos));
              const where = `Row ${row + 1}, column ${col + 1}`;
              if (id === undefined) {
                return (
                  <Pressable
                    key={col}
                    accessibilityRole="button"
                    accessibilityLabel={`${where}, empty`}
                    onPress={() => game.pressCell(pos)}
                    style={[styles.cell, { width: cell, height: cell }]}>
                    {emptyMarker}
                  </Pressable>
                );
              }
              const die = diceById.get(id)!;
              return (
                <View key={col} style={[styles.cell, { width: cell, height: cell }]}>
                  <DraggableTile
                    die={die}
                    size={tileSize}
                    pos={pos}
                    state={game.tileStates[id]}
                    selected={game.selected === id}
                    onTap={() => game.pressCell(pos)}
                    accessibilityLabel={`${where}, tile ${die.letter}`}
                    placeholder={emptyMarker}
                  />
                </View>
              );
            })}
          </View>
        ))}
      </View>
    </View>
  );
}

const useStyles = makeStyles((c) => ({
  board: {
    alignSelf: 'center',
    borderRadius: radius.md,
    backgroundColor: c.board,
    padding: BOARD_PADDING,
  },
  grid: { flex: 1 },
  row: { flexDirection: 'row' },
  cell: { padding: INSET, alignItems: 'center', justifyContent: 'center' },
  empty: { backgroundColor: c.boardMark },
  hover: { position: 'absolute', left: 0, top: 0, borderWidth: 2, borderRadius: 8 },
}));
