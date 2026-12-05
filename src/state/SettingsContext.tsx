import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Appearance, Platform } from 'react-native';

import { loadJSON, saveJSON } from '@/state/storage';

export type ThemePreference = 'system' | 'light' | 'dark';

export interface Settings {
  theme: ThemePreference;
  haptics: boolean;
  showDefinitions: boolean;
}

interface SettingsValue extends Settings {
  setTheme: (t: ThemePreference) => void;
  setHaptics: (on: boolean) => void;
  setShowDefinitions: (on: boolean) => void;
}

const STORAGE_KEY = 'quabble.settings.v1';

export const DEFAULT_SETTINGS: Settings = {
  theme: 'system',
  haptics: true,
  showDefinitions: true,
};

const THEMES: readonly ThemePreference[] = ['system', 'light', 'dark'];

/**
 * Accept only well-formed stored values; anything missing or invalid falls back to the default.
 * A bad stored theme would otherwise break every stylesheet lookup on every launch.
 */
export function sanitizeSettings(raw: unknown): Settings {
  const o = raw !== null && typeof raw === 'object' && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {};
  return {
    theme: THEMES.includes(o.theme as ThemePreference) ? (o.theme as ThemePreference) : DEFAULT_SETTINGS.theme,
    haptics: typeof o.haptics === 'boolean' ? o.haptics : DEFAULT_SETTINGS.haptics,
    showDefinitions:
      typeof o.showDefinitions === 'boolean' ? o.showDefinitions : DEFAULT_SETTINGS.showDefinitions,
  };
}

/**
 * Make native UI (keyboard, switches, alerts) follow the in-app theme, not just our JS views.
 * Called before the render that uses the new theme, so `useColorScheme` is already in step.
 */
function applyNativeScheme(theme: ThemePreference) {
  if (Platform.OS === 'web') return;
  Appearance.setColorScheme(theme === 'system' ? 'auto' : theme);
}

const SettingsContext = createContext<SettingsValue | null>(null);

/** User preferences, loaded synchronously at startup (so the theme never flashes) and saved on change. */
export function SettingsProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<Settings>(() => {
    const loaded = sanitizeSettings(loadJSON<unknown>(STORAGE_KEY, null));
    applyNativeScheme(loaded.theme);
    return loaded;
  });

  useEffect(() => {
    saveJSON(STORAGE_KEY, settings);
  }, [settings]);

  const value = useMemo<SettingsValue>(
    () => ({
      ...settings,
      setTheme: (theme) => {
        applyNativeScheme(theme);
        setSettings((s) => ({ ...s, theme }));
      },
      setHaptics: (haptics) => setSettings((s) => ({ ...s, haptics })),
      setShowDefinitions: (showDefinitions) => setSettings((s) => ({ ...s, showDefinitions })),
    }),
    [settings],
  );

  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>;
}

export function useSettings(): SettingsValue {
  const ctx = useContext(SettingsContext);
  if (!ctx) throw new Error('useSettings must be used inside <SettingsProvider>');
  return ctx;
}
