import Feather from '@expo/vector-icons/Feather';
import { Pressable, type StyleProp, type ViewStyle } from 'react-native';

import { makeStyles, useColors } from '@/theme';

export type IconName = 'menu' | 'eye' | 'eye-off' | 'chevron-left' | 'chevron-right';

interface Props {
  icon: IconName;
  /** What VoiceOver reads. */
  label: string;
  onPress: () => void;
  /** Drawn faded, and doesn't respond. */
  disabled?: boolean;
  /** Draw the icon in the accent colour (a mode that's on) instead of muted. */
  tint?: 'accent';
  /** Size and placement; at least 44 pt square either way. */
  style?: StyleProp<ViewStyle>;
}

/**
 * A bare Feather glyph as a button, in the muted text colour (present but quiet) or the accent:
 * the header's menu and eye, and the solution pager's arrows.
 */
export function IconButton({ icon, label, onPress, disabled = false, tint, style }: Props) {
  const styles = useStyles();
  const colors = useColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      hitSlop={12}
      style={({ pressed }) => [
        styles.button,
        style,
        pressed && styles.pressed,
        disabled && styles.disabled,
      ]}>
      <Feather name={icon} size={22} color={tint === 'accent' ? colors.accent : colors.textMuted} />
    </Pressable>
  );
}

const useStyles = makeStyles(() => ({
  button: { minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  pressed: { opacity: 0.6 },
  disabled: { opacity: 0.35 },
}));
