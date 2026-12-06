import { useEffect, type ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

import { DraggableTile, useDrag } from '@/components/DragLayer';
import { Tile, tileRadius } from '@/components/Tile';
import { BOARD_SIZE, posKey, type Pos } from '@/game/grid';
import type { Game } from '@/game/useGame';
import { makeStyles, useColors } from '@/theme';

/** Inset between a cell's edge and its tile: a hairline gap keeps neighbouring dice distinct. */
const INSET = 1;
export const BOARD_PADDING = 4;

/** Celebration wave: delay between one diagonal of tiles and the next. */
const WAVE_STEP_MS = 70;
/** How long one tile's hop lasts, start to settle. */
const HOP_MS = 420;
/** Pause after the wave before `onCelebrated` fires, so the finished grid gets a beat on its own. */
const WAVE_TAIL_MS = 250;

/** Width of one board cell for a board of the given outer width. */
export const cellSizeFor = (boardWidth: number) => (boardWidth - BOARD_PADDING * 2) / BOARD_SIZE;

/** Size of a tile sitting in a board cell, for a board of the given outer width. */
export const tileSizeFor = (boardWidth: number) => cellSizeFor(boardWidth) - INSET * 2;

interface Props {
  game: Game;
  /** Outer width (and height) of the board. */
  width: number;
  /**
   * The puzzle is solved: tiles are locked in place (no tap or drag) and hop in a wave from the
   * top-left corner to the bottom-right.
   */
  celebrate?: boolean;
  /** Called once the celebration wave has finished (at once when Reduce Motion is on). */
  onCelebrated?: () => void;
}

/** The 9×9 play grid. Tap a cell to place the selected tile; tap or drag placed tiles to move them. */
export function Board({ game, width, celebrate = false, onCelebrated }: Props) {
  const styles = useStyles();
  const reduceMotion = useReducedMotion();
  const colors = useColors();
  const { hover, setBoardView } = useDrag();
  const cell = cellSizeFor(width);
  const tileSize = tileSizeFor(width);
  /**
   * What an empty cell shows: a flat, tile-sized well with a tile's corners. There is no board
   * slab, so the wells alone draw the grid. Also shown in place of a tile while it is picked up.
   */
  const emptyMarker = (
    <View
      style={[
        styles.well,
        { width: tileSize, height: tileSize, borderRadius: tileRadius(tileSize) },
      ]}
    />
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

  // The wave runs along the diagonals (row + col), starting from the first one holding a tile.
  const diagonals = [...game.occupied.keys()].map((k) => {
    const [r, c] = k.split(',').map(Number);
    return r + c;
  });
  const firstDiagonal = diagonals.length ? Math.min(...diagonals) : 0;
  const lastDiagonal = diagonals.length ? Math.max(...diagonals) : 0;
  const waveMs = (lastDiagonal - firstDiagonal) * WAVE_STEP_MS + HOP_MS + WAVE_TAIL_MS;

  useEffect(() => {
    if (!celebrate || !onCelebrated) return;
    const t = setTimeout(onCelebrated, reduceMotion ? 0 : waveMs);
    return () => clearTimeout(t);
    // waveMs is fixed once solved: the board is locked.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [celebrate, reduceMotion]);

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
                    disabled={celebrate}
                    style={[styles.cell, { width: cell, height: cell }]}>
                    {emptyMarker}
                  </Pressable>
                );
              }
              const die = diceById.get(id)!;
              if (celebrate) {
                return (
                  <View key={col} style={[styles.cell, { width: cell, height: cell }]}>
                    <Hop delay={(row + col - firstDiagonal) * WAVE_STEP_MS} height={tileSize}>
                      <Tile letter={die.letter} size={tileSize} state="valid" />
                    </Hop>
                  </View>
                );
              }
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

/** One tile's part in the celebration wave: a quick hop and squash, after `delay` ms. */
function Hop({ delay, height, children }: { delay: number; height: number; children: ReactNode }) {
  const t = useSharedValue(0);
  useEffect(() => {
    const up = HOP_MS * 0.4;
    t.set(
      withDelay(
        delay,
        withSequence(
          withTiming(1, { duration: up, easing: Easing.out(Easing.quad) }),
          withSpring(0, { duration: HOP_MS - up, dampingRatio: 0.45 })
        )
      )
    );
  }, [t, delay]);
  const style = useAnimatedStyle(() => ({
    transform: [{ translateY: -t.get() * height * 0.28 }, { scale: 1 + t.get() * 0.12 }],
  }));
  return <Animated.View style={style}>{children}</Animated.View>;
}

const useStyles = makeStyles((c) => ({
  board: {
    alignSelf: 'center',
    padding: BOARD_PADDING,
  },
  grid: { flex: 1 },
  row: { flexDirection: 'row' },
  cell: { padding: INSET, alignItems: 'center', justifyContent: 'center' },
  well: { backgroundColor: c.gridWell },
  hover: { position: 'absolute', left: 0, top: 0, borderWidth: 2, borderRadius: 8 },
}));
