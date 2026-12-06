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
  /** Slot indices in lines of `TRAY_COLS`: rows, or columns when vertical. */
  const lines = Array.from({ length: Math.ceil(tray.length / TRAY_COLS) }, (_, i) =>
    Array.from(
      { length: Math.min(TRAY_COLS, tray.length - i * TRAY_COLS) },
      (_, j) => i * TRAY_COLS + j
    )
  );
  const renderSlot = (slot: number) => {
    const id = tray[slot];
    const d = id === null ? undefined : diceById.get(id);
    return (
      <PopIn key={`${rollId}-${slot}`} delay={slot * STAGGER_MS}>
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

function PopIn({ delay, children }: { delay: number; children: React.ReactNode }) {
  const [anim] = useState(() => new Animated.Value(0));
  useEffect(() => {
    Animated.spring(anim, {
      toValue: 1,
      delay,
      friction: 5,
      tension: 140,
      useNativeDriver: Platform.OS !== 'web',
    }).start();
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
