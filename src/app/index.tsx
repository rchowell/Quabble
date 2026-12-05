import { router } from 'expo-router';
import { Text, useWindowDimensions, View } from 'react-native';

import { MenuButton } from '@/components/MenuButton';
import { Screen } from '@/components/Screen';
import { Wordmark } from '@/components/Wordmark';
import { makeStyles, spacing, type } from '@/theme';


export default function MainMenu() {
  const styles = useStyles();
  const { width } = useWindowDimensions();

  return (
    <Screen>
      <View style={styles.hero}>
        {/* Shrinks to fit narrow screens (e.g. 320pt phones); never grows past the design size. */}
        <Wordmark maxWidth={Math.min(width, 480) - spacing.lg * 2} maxTile={38} />
        <Text style={styles.tagline}>A twelve-dice word puzzle.</Text>
      </View>

      <View style={styles.menu}>
        <MenuButton label="Play" variant="primary" onPress={() => router.push('/play')} />
        <MenuButton label="How to Play" onPress={() => router.push('/how-to-play')} />
        <MenuButton label="Settings" onPress={() => router.push('/settings')} />
        <MenuButton label="About" variant="ghost" onPress={() => router.push('/about')} />
      </View>
    </Screen>
  );
}

const useStyles = makeStyles((c) => ({
  hero: { flex: 1, justifyContent: 'center', alignItems: 'center', gap: spacing.lg },
  tagline: { ...type.body, color: c.textMuted, textAlign: 'center' },
  menu: { gap: spacing.md, marginBottom: spacing.lg },
}));
