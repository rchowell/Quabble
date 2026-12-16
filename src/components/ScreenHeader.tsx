import Feather from '@expo/vector-icons/Feather';
import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { Pressable, Text, View } from 'react-native';

import { fonts, makeStyles, spacing, type, useColors } from '@/theme';

export interface HeaderAction {
  /** Visible text, or the accessibility label when `icon` is set. */
  label: string;
  onPress: () => void;
  /** Show an icon (Feather) instead of the text label. */
  icon?: 'menu' | 'eye' | 'eye-off';
  /** Draw the icon in the accent colour (a mode that's on) instead of muted. */
  tint?: 'accent';
  /** Drawn faded, and doesn't respond. */
  disabled?: boolean;
}

interface Props {
  /** A string renders as the heading text; pass a node to draw it as-is, or null to leave it empty. */
  title: ReactNode;
  /** Defaults to a Back action that pops the stack. */
  left?: HeaderAction | null;
  right?: HeaderAction | null;
  children?: ReactNode;
}

export function goBackOrHome() {
  if (router.canGoBack()) router.back();
  else router.replace('/');
}

export function ScreenHeader({
  title,
  left = { label: '‹ Back', onPress: goBackOrHome },
  right,
}: Props) {
  const styles = useStyles();
  return (
    <View style={styles.header}>
      <HeaderButton action={left} align="left" />
      {typeof title === 'string' ? (
        <Text accessibilityRole="header" style={styles.title} numberOfLines={1}>
          {title}
        </Text>
      ) : (
        <View style={styles.titleNode}>{title}</View>
      )}
      <HeaderButton action={right} align="right" />
    </View>
  );
}

function HeaderButton({
  action,
  align,
}: {
  action?: HeaderAction | null;
  align: 'left' | 'right';
}) {
  const styles = useStyles();
  if (!action) return <View style={styles.side} />;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={action.label}
      accessibilityState={{ disabled: !!action.disabled }}
      disabled={action.disabled}
      onPress={action.onPress}
      hitSlop={12}
      style={({ pressed }) => [
        styles.side,
        { alignItems: align === 'left' ? 'flex-start' : 'flex-end' },
        pressed && { opacity: 0.6 },
        action.disabled && styles.disabled,
      ]}>
      {action.icon ? (
        <HeaderIcon name={action.icon} tint={action.tint} />
      ) : (
        <Text style={styles.action}>{action.label}</Text>
      )}
    </Pressable>
  );
}

/** A Feather glyph in the muted text colour (present but quiet), or the accent when tinted. */
function HeaderIcon({ name, tint }: { name: NonNullable<HeaderAction['icon']>; tint?: 'accent' }) {
  const colors = useColors();
  return (
    <Feather name={name} size={22} color={tint === 'accent' ? colors.accent : colors.textMuted} />
  );
}

const useStyles = makeStyles((c) => ({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 44,
    marginBottom: spacing.lg,
  },
  side: { width: 88, justifyContent: 'center' },
  title: { ...type.heading, color: c.text, flex: 1, textAlign: 'center' },
  titleNode: { flex: 1, alignItems: 'center' },
  action: { ...type.body, color: c.accent, fontFamily: fonts.bold },
  disabled: { opacity: 0.35 },
}));
