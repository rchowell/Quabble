import type { ReactNode } from 'react';
import { ScrollView, type StyleProp, type ViewStyle } from 'react-native';

import { useRoomy } from '@/hooks/useRoomy';
import { READING_WIDTH } from '@/layout';
import { makeStyles, spacing } from '@/theme';

/**
 * The scrolling body of a screen under a `ScreenHeader` (Settings, About, How to Play). On tablets
 * it spans the window, so the margins scroll too, and centres its content in a reading column.
 */
export function ScreenScroll({
  children,
  contentContainerStyle,
}: {
  children: ReactNode;
  contentContainerStyle?: StyleProp<ViewStyle>;
}) {
  const styles = useStyles();
  const roomy = useRoomy();
  return (
    <ScrollView
      style={roomy && styles.bleed}
      contentContainerStyle={[contentContainerStyle, roomy && styles.column]}
      showsVerticalScrollIndicator={false}>
      {children}
    </ScrollView>
  );
}

const useStyles = makeStyles(() => ({
  /** Undoes `Screen`'s side margin, so the scroll view reaches the window's edges. */
  bleed: { marginHorizontal: -spacing.lg },
  /** The reading column, with the margin back inside it. */
  column: {
    width: '100%',
    maxWidth: READING_WIDTH + spacing.lg * 2,
    paddingHorizontal: spacing.lg,
    alignSelf: 'center',
  },
}));
