import { ActivityIndicator, Text, View } from 'react-native';

import type { Rating } from '@/game/solver/rating';
import { fonts, makeStyles, useColors } from '@/theme';

export const RATING_LABELS: Record<Rating, string> = {
  easy: 'Easy',
  medium: 'Medium',
  hard: 'Hard',
  expert: 'Expert',
};

/** Large text grows the pill only this far, so it fits between the header's buttons. */
const MAX_FONT_SCALE = 1.4;

/**
 * The roll's difficulty, as a ski-trail sign and its name, in a pill: easy, medium, hard or expert
 * (RULES.md, "Difficulty"). Null while the roll is dealt or rated: "Rating…" with a spinner, which
 * is native, so it keeps turning while the solver blocks the JS thread.
 */
export function DifficultyPill({ rating }: { rating: Rating | null }) {
  const styles = useStyles();
  const colors = useColors();
  return (
    <View
      style={styles.pill}
      accessible
      accessibilityLabel={rating ? `Difficulty: ${RATING_LABELS[rating]}` : 'Rating this roll'}>
      <View style={styles.sign}>
        {rating ? (
          <TrailSign rating={rating} />
        ) : (
          <ActivityIndicator size="small" color={colors.textMuted} style={styles.spinner} />
        )}
      </View>
      <Text
        style={[styles.label, !rating && styles.labelMuted]}
        maxFontSizeMultiplier={MAX_FONT_SCALE}
        numberOfLines={1}>
        {rating ? RATING_LABELS[rating] : 'Rating…'}
      </Text>
    </View>
  );
}

/** A ski-trail marking: green circle, blue square, black diamond, double black diamond. */
export function TrailSign({ rating }: { rating: Rating }) {
  const styles = useStyles();
  switch (rating) {
    case 'easy':
      return <View style={styles.circle} />;
    case 'medium':
      return <View style={styles.square} />;
    case 'hard':
      return <Diamond />;
    case 'expert':
      return (
        <View style={styles.double}>
          <Diamond />
          <Diamond second />
        </View>
      );
  }
}

/** A square turned 45°: 11pt sides span about 15.5pt corner to corner. */
function Diamond({ second = false }: { second?: boolean }) {
  const styles = useStyles();
  return (
    <View style={[styles.diamondBox, second && styles.secondDiamond]}>
      <View style={styles.diamond} />
    </View>
  );
}

const useStyles = makeStyles((c) => ({
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    minHeight: 32,
    paddingLeft: 11,
    paddingRight: 14,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: c.border,
    backgroundColor: c.surfaceRaised,
  },
  /** Holds the sign or the spinner at the same height, so the label doesn't move. */
  sign: { minWidth: 16, height: 16, alignItems: 'center', justifyContent: 'center' },
  spinner: { transform: [{ scale: 0.7 }] },
  label: { fontFamily: fonts.extraBold, fontSize: 15, color: c.text },
  labelMuted: { color: c.textMuted },
  circle: { width: 13, height: 13, borderRadius: 6.5, backgroundColor: c.trailEasy },
  square: { width: 12, height: 12, borderRadius: 1.5, backgroundColor: c.trailMedium },
  double: { flexDirection: 'row' },
  diamondBox: { width: 16, height: 16, alignItems: 'center', justifyContent: 'center' },
  secondDiamond: { marginLeft: -2 },
  diamond: {
    width: 11,
    height: 11,
    borderRadius: 1,
    borderWidth: 1,
    borderColor: c.trailRim,
    backgroundColor: c.trailHard,
    transform: [{ rotate: '45deg' }],
  },
}));
