import type { ReactNode } from 'react';
import { Text, View } from 'react-native';

import { makeStyles, spacing, type } from '@/theme';

/** A titled group of settings, with an optional hint underneath. */
export function SettingsSection({
  title,
  hint,
  children,
}: {
  title: string;
  hint?: string;
  children: ReactNode;
}) {
  const styles = useStyles();
  return (
    <View style={styles.section}>
      <Text accessibilityRole="header" style={styles.title}>
        {title.toUpperCase()}
      </Text>
      {children}
      {hint ? <Text style={styles.hint}>{hint}</Text> : null}
    </View>
  );
}

const useStyles = makeStyles((c) => ({
  section: { gap: spacing.sm },
  title: { ...type.caption, color: c.textMuted },
  hint: { ...type.body, fontSize: 14, color: c.textMuted },
}));
