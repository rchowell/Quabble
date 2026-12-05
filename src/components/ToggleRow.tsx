import { Switch, Text, View } from 'react-native';

import { makeStyles, radius, spacing, type, useColors } from '@/theme';

interface Props {
  label: string;
  hint?: string;
  value: boolean;
  onChange: (value: boolean) => void;
}

/** A labelled on/off switch on a raised card. */
export function ToggleRow({ label, hint, value, onChange }: Props) {
  const styles = useStyles();
  const colors = useColors();
  return (
    <View style={styles.row}>
      <View style={styles.text}>
        <Text style={styles.label}>{label}</Text>
        {hint ? <Text style={styles.hint}>{hint}</Text> : null}
      </View>
      <Switch
        accessibilityLabel={label}
        accessibilityHint={hint}
        value={value}
        onValueChange={onChange}
        trackColor={{ false: colors.border, true: colors.accent }}
        thumbColor={colors.surfaceRaised}
        ios_backgroundColor={colors.border}
      />
    </View>
  );
}

const useStyles = makeStyles((c) => ({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    backgroundColor: c.surfaceRaised,
    borderWidth: 1,
    borderColor: c.border,
    borderRadius: radius.md,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.md,
  },
  text: { flex: 1, gap: 2 },
  label: { ...type.heading, color: c.text },
  hint: { ...type.body, fontSize: 14, color: c.textMuted },
}));
