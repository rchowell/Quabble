import { Text, View, type AccessibilityActionEvent } from 'react-native';

import { IconButton } from '@/components/IconButton';
import { fonts, makeStyles } from '@/theme';

/** Large text grows the label only this far, so the pager keeps the footer's height. */
const MAX_FONT_SCALE = 1.3;

interface Props {
  /** The solution showing, from 0. */
  page: number;
  count: number;
  /** The showing solution's words, read out with its number. */
  words: readonly string[];
  onChange: (page: number) => void;
}

/**
 * ‹ Solution 2 of 5 ›: steps through the solutions, in the footer while they show. The arrows look
 * like the header's buttons. VoiceOver reads it as one adjustable element: swipe up or down to
 * change the solution.
 */
export function SolutionPager({ page, count, words, onChange }: Props) {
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
      accessibilityValue={{ text: `${page + 1} of ${count}: ${words.join(', ')}` }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={onAction}>
      <IconButton
        icon="chevron-left"
        label="Previous solution"
        disabled={!hasPrev}
        onPress={() => onChange(page - 1)}
      />
      <Text style={styles.label} numberOfLines={1} maxFontSizeMultiplier={MAX_FONT_SCALE}>
        Solution {page + 1} of {count}
      </Text>
      <IconButton
        icon="chevron-right"
        label="Next solution"
        disabled={!hasNext}
        onPress={() => onChange(page + 1)}
      />
    </View>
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
}));
