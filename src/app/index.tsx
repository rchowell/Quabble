import { router } from 'expo-router';
import { Text, useWindowDimensions, View } from 'react-native';

import { MenuButton } from '@/components/MenuButton';
import { Screen } from '@/components/Screen';
import { Tile } from '@/components/Tile';
import { makeStyles, spacing, type } from '@/theme';

const WORDMARK = [...'QUABBLE'];
const WORDMARK_GAP = 5;
const WORDMARK_MAX_TILE = 38;
/** Screen's horizontal padding plus room for the tiles' tilt. */
const WORDMARK_INSET = spacing.lg * 2 + 8;

export default function MainMenu() {
  const styles = useStyles();
  const { width } = useWindowDimensions();
  // Shrink the wordmark to fit narrow screens (e.g. 320pt phones); never grow past the design size.
  const available = Math.min(width, 480) - WORDMARK_INSET;
  const tileSize = Math.min(
    WORDMARK_MAX_TILE,
    Math.floor((available - (WORDMARK.length - 1) * WORDMARK_GAP) / WORDMARK.length),
  );

  return (
    <Screen style={styles.container}>
      <View style={styles.hero}>
        <View style={styles.wordmark} accessible accessibilityRole="header" accessibilityLabel="Quabble">
          {WORDMARK.map((ch, i) => (
            <View key={i} style={{ transform: [{ rotate: `${i % 2 === 0 ? -4 : 3}deg` }] }}>
              <Tile letter={ch} size={tileSize} />
            </View>
          ))}
        </View>
        <Text style={styles.tagline}>Twelve dice. One grid. Every letter.</Text>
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
  container: { justifyContent: 'space-between' },
  hero: { flex: 1, justifyContent: 'center', alignItems: 'center', gap: spacing.lg },
  wordmark: { flexDirection: 'row', gap: WORDMARK_GAP },
  tagline: { ...type.body, color: c.textMuted, textAlign: 'center' },
  menu: { gap: spacing.md, marginBottom: spacing.lg },
}));
