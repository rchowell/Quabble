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
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { SettingsProvider } from '@/state/SettingsContext';
import { useColors, useScheme } from '@/theme';

export default function RootLayout() {
  // Keys become the font family names used in `fonts` (src/theme.ts).
  const [fontsLoaded, fontError] = useFonts({
    Nunito_600SemiBold,
    Nunito_700Bold,
    Nunito_800ExtraBold,
    Nunito_900Black,
  });

  // Hold the first frame until Nunito is ready so text never re-flows from the system font.
  // On a load error, carry on with system fonts rather than a blank screen.
  if (!fontsLoaded && !fontError) return null;

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <SettingsProvider>
          <AppStack />
        </SettingsProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

/** Lives inside SettingsProvider so the theme setting drives colours and the status bar. */
function AppStack() {
  const colors = useColors();
  const scheme = useScheme();

  // Keep the native root view in step with the theme so screen transitions and the keyboard
  // never flash the other scheme's background.
  useEffect(() => {
    SystemUI.setBackgroundColorAsync(colors.bg).catch(() => {});
  }, [colors.bg]);

  return (
    <>
      <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: colors.bg },
          animation: 'fade',
        }}>
        <Stack.Screen name="index" options={{ title: 'Quabble' }} />
        <Stack.Screen name="play" options={{ title: 'Play', gestureEnabled: false }} />
        <Stack.Screen
          name="how-to-play"
          options={{ title: 'How to Play', animation: 'slide_from_right' }}
        />
        <Stack.Screen
          name="settings"
          options={{ title: 'Settings', animation: 'slide_from_right' }}
        />
        <Stack.Screen name="about" options={{ title: 'About', animation: 'slide_from_right' }} />
      </Stack>
    </>
  );
}
