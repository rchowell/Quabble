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
import { CELL_INSET, tileRadius, type BoardMetrics } from '@/components/playLayout';
import { Tile } from '@/components/Tile';
import { BOARD_SIZE, posKey, type Pos } from '@/game/grid';
import type { BoardLetters } from '@/game/solutions';
import type { Game } from '@/game/useGame';
import { usePulse } from '@/hooks/usePulse';
import { makeStyles, useColors } from '@/theme';

/** Celebration wave: delay between one diagonal of tiles and the next. */
const WAVE_STEP_MS = 70;
/** How long one tile's hop lasts, start to settle. */
const HOP_MS = 420;
/** Pause after the wave before `onCelebrated` fires, so the finished grid gets a beat on its own. */
const WAVE_TAIL_MS = 250;

interface Props {
  game: Game;
  /** Size of the board, its cells and its frame (see `boardMetrics`). */
  metrics: BoardMetrics;
  /**
   * The puzzle is solved: tiles are locked in place (no tap or drag) and hop in a wave from the
   * top-left corner to the bottom-right.
   */
  celebrate?: boolean;
  /** Called once the celebration wave has finished (at once when Reduce Motion is on). */
  onCelebrated?: () => void;
  /** A roll is being dealt: the board is empty, and its wells pulse. */
  dealing?: boolean;
  /**
   * The round is over (solved, after the celebration, or given up): tiles stay put, with nothing
   * to drag or select. Tapping a tile still shows its word when taps read (`game.tapReads`).
   */
  locked?: boolean;
  /**
   * Letters to draw instead of the game (a solution), as plain tiles. Without `onShownPress` the
   * board reads to VoiceOver as one element, `shownLabel`.
   */
  shown?: BoardLetters | null;
  shownLabel?: string;
  /** Tapping one of `shown`'s tiles: shows its word, as on the player's board when taps read. */
  onShownPress?: (pos: Pos) => void;
}

const ROWS = Array.from({ length: BOARD_SIZE }, (_, row) => row);

/**
 * The 9×9 play grid. Tap a cell to place the selected tile; drag placed tiles to move them. Tapping
 * a placed tile shows its word (`game.tapReads`, also once the round is over) or picks it up to
 * move it. It can also show a solution instead (`shown`).
 */
export function Board({
  game,
  metrics,
  celebrate = false,
  onCelebrated,
  dealing = false,
  locked = false,
  shown = null,
  shownLabel,
  onShownPress,
}: Props) {
  const styles = useStyles();
  const pulse = usePulse(dealing);
  const reduceMotion = useReducedMotion();
  const colors = useColors();
  const { hover, setBoardView } = useDrag();
  const { cell, tile: tileSize } = metrics;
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
    <View
      style={[
        styles.board,
        { width: metrics.width, height: metrics.width, padding: metrics.padding },
      ]}>
      <View ref={setBoardView} style={styles.grid} collapsable={false}>
        <Animated.View
          pointerEvents="none"
          style={[
            styles.hover,
            {
              width: cell,
              height: cell,
              borderColor: colors.accent,
              borderRadius: tileRadius(cell),
              borderWidth: Math.max(2, Math.round(cell * 0.035)),
            },
            hoverStyle,
          ]}
        />
        <Animated.View
          style={pulse}
          accessible={!!shown && !onShownPress}
          accessibilityLabel={shown && !onShownPress ? shownLabel : undefined}>
          {ROWS.map((row) => (
            <View key={row} style={styles.row}>
              {ROWS.map((col) => {
                const pos: Pos = { row, col };
                const key = posKey(pos);
                if (shown) {
                  const letter = shown.get(key);
                  return (
                    <View key={col} style={[styles.cell, { width: cell, height: cell }]}>
                      {letter ? (
                        <Tile
                          letter={letter}
                          size={tileSize}
                          onPress={onShownPress ? () => onShownPress(pos) : undefined}
                        />
                      ) : (
                        emptyMarker
                      )}
                    </View>
                  );
                }
                const id = game.occupied.get(key);
                const where = `Row ${row + 1}, column ${col + 1}`;
                if (id === undefined) {
                  return (
                    <Pressable
                      key={col}
                      accessibilityRole="button"
                      accessibilityLabel={`${where}, empty`}
                      onPress={() => game.pressCell(pos)}
                      disabled={celebrate || locked}
                      style={[styles.cell, { width: cell, height: cell }]}>
                      {emptyMarker}
                    </Pressable>
                  );
                }
                const die = diceById.get(id)!;
                if (locked && !celebrate) {
                  return (
                    <View key={col} style={[styles.cell, { width: cell, height: cell }]}>
                      <Tile
                        letter={die.letter}
                        size={tileSize}
                        state={game.tileStates[id]}
                        onPress={game.tapReads ? () => game.pressCell(pos) : undefined}
                      />
                    </View>
                  );
                }
                if (celebrate) {
                  return (
                    <View key={col} style={[styles.cell, { width: cell, height: cell }]}>
                      <Hop delay={(row + col - firstDiagonal) * WAVE_STEP_MS} height={tileSize}>
                        <Tile
                          letter={die.letter}
                          size={tileSize}
                          state="valid"
                          onPress={game.tapReads ? () => game.pressCell(pos) : undefined}
                        />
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
                      onPickUp={game.tapReads ? () => game.pickUp(id) : undefined}
                      accessibilityLabel={`${where}, tile ${die.letter}`}
                      placeholder={emptyMarker}
                    />
                  </View>
                );
              })}
            </View>
          ))}
        </Animated.View>
      </View>
    </View>
  );
}

/**
 * The board with nothing on it, its wells pulsing: the loading screen's board while the word
 * list opens, before there is a game (or a drag layer) to draw `Board` with.
 */
export function EmptyBoard({ metrics }: { metrics: BoardMetrics }) {
  const styles = useStyles();
  const pulse = usePulse(true);
  const { cell, tile } = metrics;
  return (
    <View
      style={[
        styles.board,
        { width: metrics.width, height: metrics.width, padding: metrics.padding },
      ]}
      accessible
      accessibilityLabel="Board, empty">
      <Animated.View style={[styles.grid, pulse]}>
        {ROWS.map((row) => (
          <View key={row} style={styles.row}>
            {ROWS.map((col) => (
              <View key={col} style={[styles.cell, { width: cell, height: cell }]}>
                <View
                  style={[
                    styles.well,
                    { width: tile, height: tile, borderRadius: tileRadius(tile) },
                  ]}
                />
              </View>
            ))}
          </View>
        ))}
      </Animated.View>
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
  board: { alignSelf: 'center' },
  grid: { flex: 1 },
  row: { flexDirection: 'row' },
  cell: { padding: CELL_INSET, alignItems: 'center', justifyContent: 'center' },
  well: { backgroundColor: c.gridWell },
  hover: { position: 'absolute', left: 0, top: 0 },
}));
