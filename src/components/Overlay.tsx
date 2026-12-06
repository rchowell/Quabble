import { useEffect, useState, type ReactNode } from 'react';
import { Animated, Platform, StyleSheet, Text, View } from 'react-native';

import { useRoomy } from '@/hooks/useRoomy';
import { ROOMY_CARD_WIDTH } from '@/layout';
import { makeStyles, radius, spacing, type, useColors } from '@/theme';

interface Props {
  visible: boolean;
  title: string;
  titleColor?: string;
  subtitle?: string;
  children: ReactNode;
}

/** In-screen modal card over a dimmed scrim. Rendered inline so it works the same on every platform. */
export function Overlay({ visible, title, titleColor, subtitle, children }: Props) {
  const styles = useStyles();
  const colors = useColors();
  const roomy = useRoomy();
  const [anim] = useState(() => new Animated.Value(0));

  useEffect(() => {
    if (!visible) {
      anim.setValue(0);
      return;
    }
    Animated.spring(anim, {
      toValue: 1,
      useNativeDriver: Platform.OS !== 'web',
      friction: 7,
      tension: 80,
    }).start();
  }, [visible, anim]);

  if (!visible) return null;

  return (
    <Animated.View style={[StyleSheet.absoluteFill, styles.scrim, { opacity: anim }]}>
      <Animated.View
        accessibilityViewIsModal
        style={[
          styles.card,
          roomy && styles.cardRoomy,
          {
            transform: [{ scale: anim.interpolate({ inputRange: [0, 1], outputRange: [0.9, 1] }) }],
          },
        ]}>
        <Text
          accessibilityRole="header"
          style={[styles.title, { color: titleColor ?? colors.text }]}>
          {title}
        </Text>
        {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
        <View style={styles.actions}>{children}</View>
      </Animated.View>
    </Animated.View>
  );
}

const useStyles = makeStyles((c) => ({
  scrim: {
    backgroundColor: c.scrim,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.lg,
  },
  card: {
    width: '100%',
    maxWidth: 360,
    backgroundColor: c.surface,
    borderRadius: radius.lg,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: c.border,
  },
  cardRoomy: { maxWidth: ROOMY_CARD_WIDTH },
  title: { ...type.title, textAlign: 'center' },
  subtitle: { ...type.body, color: c.textMuted, textAlign: 'center', marginTop: spacing.sm },
  actions: { marginTop: spacing.lg, gap: spacing.sm },
}));
