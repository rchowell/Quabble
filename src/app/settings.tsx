import { Platform, ScrollView } from 'react-native';

import { Screen } from '@/components/Screen';
import { ScreenHeader } from '@/components/ScreenHeader';
import { SegmentedControl } from '@/components/SegmentedControl';
import { SettingsSection } from '@/components/SettingsSection';
import { ToggleRow } from '@/components/ToggleRow';
import { useSettings, type ThemePreference } from '@/state/SettingsContext';
import { makeStyles, spacing } from '@/theme';

const THEMES = [
  { value: 'system', label: 'System' },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
] as const satisfies readonly { value: ThemePreference; label: string }[];

export default function SettingsScreen() {
  const styles = useStyles();
  const s = useSettings();

  return (
    <Screen>
      <ScreenHeader title="Settings" />
      <ScrollView contentContainerStyle={styles.content}>
        <SettingsSection title="Appearance" hint="System follows your device's light or dark mode.">
          <SegmentedControl accessibilityLabel="Theme" segments={THEMES} value={s.theme} onChange={s.setTheme} />
        </SettingsSection>

        {Platform.OS !== 'web' ? (
          <SettingsSection title="Feedback">
            <ToggleRow
              label="Haptics"
              hint="Vibrate when you roll, place tiles and solve."
              value={s.haptics}
              onChange={s.setHaptics}
            />
          </SettingsSection>
        ) : null}

        <SettingsSection title="Gameplay">
          <ToggleRow
            label="Show definitions"
            hint="After solving, see what each word in your grid means."
            value={s.showDefinitions}
            onChange={s.setShowDefinitions}
          />
        </SettingsSection>
      </ScrollView>
    </Screen>
  );
}

const useStyles = makeStyles(() => ({
  content: { gap: spacing.xl, paddingBottom: spacing.xl },
}));
