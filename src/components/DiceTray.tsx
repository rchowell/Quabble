import { useEffect, useState } from "react";
import { Animated, Platform, Pressable, StyleSheet, View } from "react-native";

import { DraggableTile, useDrag } from "@/components/DragLayer";
import type { RolledDie } from "@/game/dice";
import { makeStyles, radius, spacing } from "@/theme";

interface Props {
  dice: readonly RolledDie[];
  /** Changes on every roll; restarts the pop-in animation. */
  rollId: number;
  /** Ids of dice that are on the board: they leave an empty slot here. */
  placedIds: ReadonlySet<number>;
  selectedId: number | null;
  tileSize?: number;
  onTilePress: (die: RolledDie) => void;
  /** Tap on the tray itself (not a tile): used to send a selected board tile back. */
  onTrayPress: () => void;
}

const STAGGER_MS = 35;

/** The rolled dice, 6 per row, popping in one after another on each roll. */
export function DiceTray({
  dice,
  rollId,
  placedIds,
  selectedId,
  tileSize = 46,
  onTilePress,
  onTrayPress,
}: Props) {
  const styles = useStyles();
  const { registerSlot } = useDrag();
  const inTray = dice.filter((d) => !placedIds.has(d.id));
  return (
    <View
      style={[
        styles.tray,
        { maxWidth: 6 * tileSize + 5 * spacing.sm + 2 * spacing.sm },
      ]}
      accessibilityLabel={`Tray: ${inTray.map((d) => d.letter).join(" ") || "empty"}`}
    >
      <Pressable
        style={StyleSheet.absoluteFill}
        onPress={onTrayPress}
        accessibilityRole="button"
        accessibilityLabel="Tray. Tap to return the selected tile"
      />
      {dice.map((d, i) => (
        <PopIn key={`${rollId}-${d.id}`} delay={i * STAGGER_MS}>
          <View ref={(v) => registerSlot(d.id, v)} collapsable={false}>
            {placedIds.has(d.id) ? (
              <View
                pointerEvents="none"
                style={[styles.slot, { width: tileSize, height: tileSize }]}
              />
            ) : (
              <DraggableTile
                die={d}
                size={tileSize}
                selected={selectedId === d.id}
                onTap={() => onTilePress(d)}
              />
            )}
          </View>
        </PopIn>
      ))}
    </View>
  );
}

function PopIn({
  delay,
  children,
}: {
  delay: number;
  children: React.ReactNode;
}) {
  const [anim] = useState(() => new Animated.Value(0));
  useEffect(() => {
    Animated.spring(anim, {
      toValue: 1,
      delay,
      friction: 5,
      tension: 140,
      useNativeDriver: Platform.OS !== "web",
    }).start();
  }, [anim, delay]);
  return (
    <Animated.View style={{ opacity: anim, transform: [{ scale: anim }] }}>
      {children}
    </Animated.View>
  );
}

const useStyles = makeStyles((c) => ({
  tray: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "center",
    gap: spacing.sm,
    padding: spacing.sm,
    alignSelf: "center",
  },
  slot: {
    borderRadius: radius.sm,
    borderWidth: 1.5,
    borderStyle: "dashed",
    borderColor: c.border,
  },
}));
