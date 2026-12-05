import { useEffect, useState } from 'react';
import { Animated, Platform, View } from 'react-native';

import { Tile } from '@/components/Tile';
import type { RolledDie } from '@/game/dice';
import { makeStyles, spacing } from '@/theme';

interface Props {
  dice: readonly RolledDie[];
  /** Changes on every roll; restarts the pop-in animation. */
  rollId: number;
  tileSize?: number;
  onTilePress?: (die: RolledDie) => void;
}

const STAGGER_MS = 35;
const TILES_PER_ROW = 6;

/** The rolled dice, 6 per row, popping in one after another on each roll. */
export function DiceTray({ dice, rollId, tileSize = 46, onTilePress }: Props) {
  const styles = useStyles();
  const maxWidth = TILES_PER_ROW * tileSize + (TILES_PER_ROW - 1) * spacing.sm;
  return (
    <View style={[styles.tray, { maxWidth }]} accessibilityLabel={`Rolled tiles: ${dice.map((d) => d.letter).join(' ')}`}>
      {dice.map((d, i) => (
        <PopIn key={`${rollId}-${d.id}`} delay={i * STAGGER_MS}>
          <Tile letter={d.letter} size={tileSize} onPress={onTilePress && (() => onTilePress(d))} />
        </PopIn>
      ))}
    </View>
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
  return <Animated.View style={{ opacity: anim, transform: [{ scale: anim }] }}>{children}</Animated.View>;
}

const useStyles = makeStyles(() => ({
  tray: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: spacing.sm,
    alignSelf: 'center',
  },
}));
