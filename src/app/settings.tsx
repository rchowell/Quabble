import { Platform } from 'react-native';

import { Screen } from '@/components/Screen';
import { ScreenHeader } from '@/components/ScreenHeader';
import { ScreenScroll } from '@/components/ScreenScroll';
import { SegmentedControl } from '@/components/SegmentedControl';
import { SettingsSection } from '@/components/SettingsSection';
import { ToggleRow } from '@/components/ToggleRow';
import { useSettings, type AccentPreference, type ThemePreference } from '@/state/SettingsContext';
import { makeStyles, spacing } from '@/theme';

const THEMES = [
  { value: 'system', label: 'System' },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
] as const satisfies readonly { value: ThemePreference; label: string }[];

const ACCENTS = [
  { value: 'terracotta', label: 'Terracotta' },
  { value: 'ink', label: 'Ink' },
] as const satisfies readonly { value: AccentPreference; label: string }[];

export default function SettingsScreen() {
  const styles = useStyles();
  const s = useSettings();

  return (
    <Screen>
      <ScreenHeader title="Settings" />
      <ScreenScroll contentContainerStyle={styles.content}>
        <SettingsSection title="Appearance" hint="System follows your device's light or dark mode.">
          <SegmentedControl
            accessibilityLabel="Theme"
            segments={THEMES}
            value={s.theme}
            onChange={s.setTheme}
          />
        </SettingsSection>

        <SettingsSection
          title="Accent"
          hint="Colours the Play button, the tile you've picked up and the board's grid.">
          <SegmentedControl
            accessibilityLabel="Accent"
            segments={ACCENTS}
            value={s.accent}
            onChange={s.setAccent}
          />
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
            hint="See what each word means as you play. Tapping a placed tile shows its word, so tiles move by dragging."
            value={s.showDefinitions}
            onChange={s.setShowDefinitions}
          />
          <ToggleRow
            label="Swap tiles"
            hint="Placing a tile on another swaps them. Off: it goes to the nearest empty cell."
            value={s.swapTiles}
            onChange={s.setSwapTiles}
          />
        </SettingsSection>
      </ScreenScroll>
    </Screen>
  );
}

const useStyles = makeStyles(() => ({
  content: { gap: spacing.xl, paddingBottom: spacing.xl },
}));
