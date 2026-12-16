import { useEffect, useState } from 'react';
import { Animated, Platform, Pressable, StyleSheet, View } from 'react-native';
import Reanimated, { useAnimatedStyle } from 'react-native-reanimated';

import { DraggableTile, useDrag } from '@/components/DragLayer';
import { tileRadius, TRAY_TILE } from '@/components/playLayout';
import type { RolledDie } from '@/game/dice';
import { TRAY_COLS, type Tray } from '@/game/tray';
import { makeStyles, spacing, useColors } from '@/theme';

interface Props {
  dice: readonly RolledDie[];
  /** What each fixed slot holds: a die id, or null for an empty slot (see `tray.ts`). */
  tray: Tray;
  /** Changes on every roll; restarts the pop-in animation. */
  rollId: number;
  selectedId: number | null;
  tileSize?: number;
  /** Space between slots, and around them. */
  gap?: number;
  /**
   * Lay the slots out in columns of `TRAY_COLS` (the tray stands beside the board) instead of
   * rows. The grid is the row layout transposed, so every slot keeps the same neighbours.
   */
  vertical?: boolean;
  onTilePress: (die: RolledDie) => void;
  /** Tap on an empty slot: move the selected tile into it. */
  onSlotPress: (slot: number) => void;
  /** Tap on the tray itself (not a tile): used to send a selected board tile back. */
  onTrayPress: () => void;
}

const STAGGER_MS = 35;

/**
 * The tray: fixed slots, 6 per row (or column), that never move. Each holds a tile or is empty;
 * any tile can go in any slot. Tiles pop in one after another on each roll.
 */
export function DiceTray({
  dice,
  tray,
  rollId,
  selectedId,
  tileSize = TRAY_TILE,
  gap = spacing.sm,
  vertical = false,
  onTilePress,
  onSlotPress,
  onTrayPress,
}: Props) {
  const styles = useStyles();
  const { registerSlot } = useDrag();
  const diceById = new Map(dice.map((d) => [d.id, d]));
  /** An empty slot's look; also drawn in place of a tile while it is picked up. */
  const emptySlot = [
    styles.slot,
    { width: tileSize, height: tileSize, borderRadius: tileRadius(tileSize) },
  ];
  const letters = tray.flatMap((id) => (id === null ? [] : (diceById.get(id)?.letter ?? [])));
  const lines = trayLines(tray.length);
  const renderSlot = (slot: number) => {
    const id = tray[slot];
    const d = id === null ? undefined : diceById.get(id);
    return (
      <PopIn key={`${rollId}-${slot}`} delay={slot * STAGGER_MS} still={!d}>
        <View ref={(v) => registerSlot(slot, v)} collapsable={false}>
          {d ? (
            <DraggableTile
              key={d.id}
              die={d}
              size={tileSize}
              slot={slot}
              selected={selectedId === d.id}
              onTap={() => onTilePress(d)}
              placeholder={<View style={emptySlot} />}
            />
          ) : (
            <Pressable
              onPress={() => onSlotPress(slot)}
              accessibilityRole="button"
              accessibilityLabel="Empty tray slot"
              style={emptySlot}
            />
          )}
          <SlotHighlight slot={slot} radius={tileRadius(tileSize)} />
        </View>
      </PopIn>
    );
  };

  return (
    <View
      style={[styles.tray, { gap, padding: gap, flexDirection: vertical ? 'row' : 'column' }]}
      accessibilityLabel={`Tray: ${letters.join(' ') || 'empty'}`}>
      <Pressable
        style={StyleSheet.absoluteFill}
        onPress={onTrayPress}
        accessibilityRole="button"
        accessibilityLabel="Tray. Tap to return the selected tile"
      />
      {lines.map((line, i) => (
        // box-none: taps between slots fall through to the tray's Pressable.
        <View
          key={i}
          pointerEvents="box-none"
          style={{ gap, flexDirection: vertical ? 'column' : 'row' }}>
          {line.map((slot) => renderSlot(slot))}
        </View>
      ))}
    </View>
  );
}

/** Slot indices in lines of `TRAY_COLS`: rows, or columns when vertical. */
function trayLines(slots: number): number[][] {
  return Array.from({ length: Math.ceil(slots / TRAY_COLS) }, (_, i) =>
    Array.from({ length: Math.min(TRAY_COLS, slots - i * TRAY_COLS) }, (_, j) => i * TRAY_COLS + j)
  );
}

/**
 * The tray with every slot empty: the loading screen's tray while the word list opens, before
 * there is a game (or a drag layer) to draw `DiceTray` with. Same size as the real one.
 */
export function EmptyTray({
  slots,
  tileSize,
  gap,
  vertical,
}: {
  slots: number;
  tileSize: number;
  gap: number;
  vertical: boolean;
}) {
  const styles = useStyles();
  const slot = [
    styles.slot,
    { width: tileSize, height: tileSize, borderRadius: tileRadius(tileSize) },
  ];
  return (
    <View
      style={[styles.tray, { gap, padding: gap, flexDirection: vertical ? 'row' : 'column' }]}
      accessible
      accessibilityLabel="Tray: empty">
      {trayLines(slots).map((line, i) => (
        <View key={i} style={{ gap, flexDirection: vertical ? 'column' : 'row' }}>
          {line.map((n) => (
            <View key={n} style={slot} />
          ))}
        </View>
      ))}
    </View>
  );
}

/** A ring over the slot a dragged tile would drop into. */
function SlotHighlight({ slot, radius }: { slot: number; radius: number }) {
  const styles = useStyles();
  const colors = useColors();
  const { trayHover } = useDrag();
  const style = useAnimatedStyle(() => ({
    opacity: trayHover.get() === slot ? 1 : 0,
  }));
  return (
    <Reanimated.View
      pointerEvents="none"
      style={[styles.highlight, { borderColor: colors.accent, borderRadius: radius + 3 }, style]}
    />
  );
}

/**
 * A tile popping into its slot, `delay` ms after the roll arrives. A slot that's empty at the
 * time (`still`), as while a roll is dealt, just shows: the pop is for the tiles.
 */
function PopIn({
  delay,
  still,
  children,
}: {
  delay: number;
  still: boolean;
  children: React.ReactNode;
}) {
  const [anim] = useState(() => new Animated.Value(still ? 1 : 0));
  useEffect(() => {
    if (still) return;
    Animated.spring(anim, {
      toValue: 1,
      delay,
      friction: 5,
      tension: 140,
      useNativeDriver: Platform.OS !== 'web',
    }).start();
    // Only the first render's `still` counts: a slot that empties later doesn't pop again.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [anim, delay]);
  return (
    <Animated.View style={{ opacity: anim, transform: [{ scale: anim }] }}>
      {children}
    </Animated.View>
  );
}

const useStyles = makeStyles((c) => ({
  tray: { alignSelf: 'center' },
  slot: {
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: c.border,
  },
  highlight: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    margin: -3,
    borderWidth: 2,
  },
}));
