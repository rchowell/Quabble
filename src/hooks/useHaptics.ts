import * as Haptics from 'expo-haptics';
import { useMemo } from 'react';
import { Platform } from 'react-native';

import { useSettings } from '@/state/SettingsContext';

const noop = () => {};

/** Haptic feedback that respects the Haptics setting. Silent on web and when switched off. */
export function useHaptics() {
  const { haptics } = useSettings();
  return useMemo(() => {
    if (!haptics || Platform.OS === 'web') return { tap: noop, select: noop, success: noop };
    return {
      tap: () => void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(noop),
      select: () => void Haptics.selectionAsync().catch(noop),
      success: () =>
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(noop),
    };
  }, [haptics]);
}
