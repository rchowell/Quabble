import Constants from 'expo-constants';
import { ScrollView, Text, View } from 'react-native';

import { Screen } from '@/components/Screen';
import { ScreenHeader } from '@/components/ScreenHeader';
import { SettingsSection } from '@/components/SettingsSection';
import { Tile } from '@/components/Tile';
import { makeStyles, radius, spacing, type } from '@/theme';

const VERSION = Constants.expoConfig?.version ?? '—';

const FACTS = [
  { label: 'Version', value: VERSION },
  { label: 'Dictionary', value: '196,601 words, bundled' },
  { label: 'License', value: 'MIT' },
];

export default function AboutScreen() {
  const styles = useStyles();
  return (
    <Screen>
      <ScreenHeader title="About" />
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.hero}>
          <Tile letter="Q" size={72} />
          <Text style={styles.name}>Quabble</Text>
          <Text style={styles.body}>
            A solo word puzzle. Roll twelve lettered dice and fit every letter into one connected
            crossword grid.
          </Text>
        </View>

        <SettingsSection title="Details">
          <View style={styles.card}>
            {FACTS.map((f, i) => (
              <View key={f.label} style={[styles.fact, i > 0 && styles.factDivider]}>
                <Text style={styles.factLabel}>{f.label}</Text>
                <Text style={styles.factValue}>{f.value}</Text>
              </View>
            ))}
          </View>
        </SettingsSection>

        <SettingsSection title="Credits">
          <Text style={styles.body}>Typeface: Nunito by Vernon Adams, via Google Fonts (OFL).</Text>
          <Text style={styles.body}>Built with Expo and React Native.</Text>
        </SettingsSection>
      </ScrollView>
    </Screen>
  );
}

const useStyles = makeStyles((c) => ({
  content: { gap: spacing.xl, paddingBottom: spacing.xl },
  hero: { alignItems: 'center', gap: spacing.sm },
  name: { ...type.title, color: c.text, marginTop: spacing.sm },
  body: { ...type.body, color: c.textMuted, lineHeight: 23, textAlign: 'left' },
  card: {
    backgroundColor: c.surfaceRaised,
    borderWidth: 1,
    borderColor: c.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
  },
  fact: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: spacing.md, gap: spacing.md },
  factDivider: { borderTopWidth: 1, borderTopColor: c.border },
  factLabel: { ...type.body, color: c.textMuted },
  factValue: { ...type.body, color: c.text, flexShrink: 1, textAlign: 'right' },
}));
