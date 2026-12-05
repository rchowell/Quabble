import {
  Nunito_600SemiBold,
  Nunito_700Bold,
  Nunito_800ExtraBold,
  Nunito_900Black,
  useFonts,
} from '@expo-google-fonts/nunito';
import { Stack } from 'expo-router';
import { useEffect } from 'react';
import { StatusBar } from 'expo-status-bar';
import * as SystemUI from 'expo-system-ui';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { GameSettingsProvider } from '@/state/GameSettingsContext';
import { useColors } from '@/theme';

export default function RootLayout() {
  const colors = useColors();
  // Keys become the font family names used in `fonts` (src/theme.ts).
  const [fontsLoaded, fontError] = useFonts({
    Nunito_600SemiBold,
    Nunito_700Bold,
    Nunito_800ExtraBold,
    Nunito_900Black,
  });

  // Keep the native root view in step with the theme so screen transitions and the keyboard
  // never flash the other scheme's background.
  useEffect(() => {
    SystemUI.setBackgroundColorAsync(colors.bg).catch(() => {});
  }, [colors.bg]);

  // Hold the first frame until Nunito is ready so text never re-flows from the system font.
  // On a load error, carry on with system fonts rather than a blank screen.
  if (!fontsLoaded && !fontError) return null;

  return (
    <SafeAreaProvider>
      <GameSettingsProvider>
        <StatusBar style="auto" />
        <Stack
          screenOptions={{
            headerShown: false,
            contentStyle: { backgroundColor: colors.bg },
            animation: 'fade',
          }}
        >
          <Stack.Screen name="index" options={{ title: 'Quabble' }} />
          <Stack.Screen name="game" options={{ title: 'Play', gestureEnabled: false }} />
          <Stack.Screen name="settings" options={{ title: 'Settings', animation: 'slide_from_right' }} />
          <Stack.Screen name="how-to-play" options={{ title: 'How to Play', animation: 'slide_from_right' }} />
        </Stack>
      </GameSettingsProvider>
    </SafeAreaProvider>
  );
}
