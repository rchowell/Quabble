import Feather from '@expo/vector-icons/Feather';
import { Pressable, Text, View, type AccessibilityActionEvent } from 'react-native';

import { fonts, makeStyles, useColors } from '@/theme';

/** Large text grows the label only this far, so the pager keeps the footer's height. */
const MAX_FONT_SCALE = 1.3;

interface Props {
  /** The solution showing, from 0. */
  page: number;
  count: number;
  onChange: (page: number) => void;
}

/**
 * ‹ Solution 2 of 5 ›: steps through the solutions, in the footer while they show. VoiceOver
 * reads it as one adjustable element: swipe up or down to change the solution.
 */
export function SolutionPager({ page, count, onChange }: Props) {
  const styles = useStyles();
  const hasPrev = page > 0;
  const hasNext = page < count - 1;
  const onAction = (e: AccessibilityActionEvent) => {
    if (e.nativeEvent.actionName === 'increment' && hasNext) onChange(page + 1);
    if (e.nativeEvent.actionName === 'decrement' && hasPrev) onChange(page - 1);
  };
  return (
    <View
      style={styles.pager}
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel="Solution"
      accessibilityValue={{ text: `${page + 1} of ${count}` }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={onAction}>
      <RoundButton
        icon="chevron-left"
        label="Previous solution"
        disabled={!hasPrev}
        onPress={() => onChange(page - 1)}
      />
      <Text style={styles.label} numberOfLines={1} maxFontSizeMultiplier={MAX_FONT_SCALE}>
        Solution {page + 1} of {count}
      </Text>
      <RoundButton
        icon="chevron-right"
        label="Next solution"
        disabled={!hasNext}
        onPress={() => onChange(page + 1)}
      />
    </View>
  );
}

function RoundButton({
  icon,
  label,
  disabled,
  onPress,
}: {
  icon: 'chevron-left' | 'chevron-right';
  label: string;
  disabled: boolean;
  onPress: () => void;
}) {
  const styles = useStyles();
  const colors = useColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      hitSlop={6}
      style={({ pressed }) => [
        styles.button,
        pressed && styles.pressed,
        disabled && styles.disabled,
      ]}>
      <Feather name={icon} size={22} color={colors.text} />
    </Pressable>
  );
}

const useStyles = makeStyles((c) => ({
  pager: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    width: '100%',
    maxWidth: 400,
    height: 44,
    paddingHorizontal: 16,
  },
  label: { fontFamily: fonts.extraBold, fontSize: 17, color: c.text },
  button: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: c.border,
    backgroundColor: c.surfaceRaised,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: { opacity: 0.7, transform: [{ scale: 0.96 }] },
  disabled: { opacity: 0.3 },
}));
