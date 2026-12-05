import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { GameSettingsProvider } from '@/state/GameSettingsContext';
import { colors } from '@/theme';

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <GameSettingsProvider>
        <StatusBar style="light" />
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
