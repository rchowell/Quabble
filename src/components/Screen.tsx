import type { ReactNode } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useRoomy } from '@/hooks/useRoomy';
import { PHONE_COLUMN } from '@/layout';
import { makeStyles, spacing } from '@/theme';

/**
 * Full-screen safe-area container with the app background and the usual 24pt margin. On phones
 * it's a centred column; on tablets it spans the window, so headers sit at the screen's edges,
 * and each screen centres its own content.
 */
export function Screen({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const styles = useStyles();
  const roomy = useRoomy();
  return (
    <SafeAreaView style={styles.safe}>
      <View style={[styles.content, roomy && styles.contentRoomy, style]}>{children}</View>
    </SafeAreaView>
  );
}

const useStyles = makeStyles((c) => ({
  safe: { flex: 1, backgroundColor: c.bg },
  content: {
    flex: 1,
    width: '100%',
    maxWidth: PHONE_COLUMN,
    alignSelf: 'center',
    padding: spacing.lg,
  },
  contentRoomy: { maxWidth: '100%' },
}));
