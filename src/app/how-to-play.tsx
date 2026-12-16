import { Text, View, type StyleProp, type ViewStyle } from 'react-native';

import { RATING_LABELS, TrailSign } from '@/components/DifficultyPill';
import { MiniGrid } from '@/components/MiniGrid';
import { Screen } from '@/components/Screen';
import { ScreenHeader } from '@/components/ScreenHeader';
import { ScreenScroll } from '@/components/ScreenScroll';
import type { TileState } from '@/components/Tile';
import { RATINGS, type Rating } from '@/game/solver/rating';
import { useRoomy } from '@/hooks/useRoomy';
import { useSettings } from '@/state/SettingsContext';
import { fonts, makeStyles, radius, spacing, type, useColors } from '@/theme';

// Mirrors RULES.md. Update both together.
const RULES = [
  'Roll the 12 dice. Each one shows a single letter.',
  'Place every tile on the grid, each exactly once.',
  'Words read across (left to right) and down (top to bottom).',
  'Every line of two or more touching tiles must be a real word.',
  'Every tile must be part of a word at least three letters long. Two-letter words are allowed but never count on their own.',
  'All tiles must connect into a single group.',
  'Use every letter to solve the puzzle. No timer, no score.',
];

// Mirrors RULES.md, "Difficulty" and "Solutions".
const DIFFICULTY =
  'Every roll is rated by how common the words that solve it are, like a ski trail. The sign shows above the board.';
const LEVELS: Record<Rating, string> = {
  easy: 'The easiest half of rolls.',
  medium: 'The next quarter.',
  hard: 'The next 15%.',
  expert: 'The hardest 10%.',
};
const STUCK =
  'Start a new roll from the menu, or tap the eye to see the best solutions. Seeing them ends the round. Tap a tile of a solution to see what its word means.';

// How the board works in this app (UI, not rules). With Show definitions on, tapping a placed tile
// shows its word, so placed tiles move by dragging.
const PLACE = 'Tap a tile in the tray, then tap an empty square to place it. Or drag it there.';
const FADE =
  'A tile is solid when it is in a word of 3 or more letters and everything it spells is a word. Other tiles fade out.';
const CONTROLS_READ = [
  PLACE,
  'Drag a placed tile to move it. Dropping it on another tile swaps them.',
  'Tap a placed tile to see what its word means. Tap again for its other word.',
  'To send a tile back, drag it off the board.',
  FADE,
];
const CONTROLS_MOVE = [
  PLACE,
  'Tap or drag a placed tile to move it. Dropping it on another tile swaps them.',
  'To send a tile back, select it and tap the tray, or drag it off the board.',
  FADE,
];

interface Example {
  ok: boolean;
  title: string;
  text: string;
  rows: string[];
  marks?: Record<string, TileState>;
}

const EXAMPLES: Example[] = [
  { ok: true, title: 'Valid', text: 'CAT across and TOE down.', rows: ['CAT', '..O', '..E'] },
  {
    ok: true,
    title: 'Valid',
    text: 'A is in both CAT and ANT, so every tile is in a 3+ letter word.',
    rows: ['CAT', '.N.', '.T.'],
    marks: { '0,1': 'valid' },
  },
  {
    ok: false,
    title: 'Not solved',
    text: 'AN is a word, but N is only in a two-letter word.',
    rows: ['CAT', '.N.'],
    marks: { '1,1': 'invalid' },
  },
  {
    ok: false,
    title: 'Not solved',
    text: 'NT and TT are not words.',
    rows: ['CAT', '.NT'],
    marks: { '0,2': 'invalid', '1,1': 'invalid', '1,2': 'invalid' },
  },
  {
    ok: false,
    title: 'Not solved',
    text: 'CAT and DOG are separate islands.',
    rows: ['CAT.DOG'],
  },
];

/** Tablets show the examples two to a row. */
const EXAMPLE_PAIRS: Example[][] = [];
for (let i = 0; i < EXAMPLES.length; i += 2) EXAMPLE_PAIRS.push(EXAMPLES.slice(i, i + 2));

export default function HowToPlay() {
  const styles = useStyles();
  const controls = useSettings().showDefinitions ? CONTROLS_READ : CONTROLS_MOVE;
  const roomy = useRoomy();
  return (
    <Screen>
      <ScreenHeader title="How to Play" />
      <ScreenScroll contentContainerStyle={styles.content}>
        <Text accessibilityRole="header" style={styles.heading}>
          Rules
        </Text>
        {RULES.map((r, i) => (
          <View key={i} style={styles.rule}>
            <Text style={styles.bullet}>{i + 1}</Text>
            <Text style={styles.body}>{r}</Text>
          </View>
        ))}

        <Text accessibilityRole="header" style={[styles.heading, { marginTop: spacing.lg }]}>
          Difficulty
        </Text>
        <Text style={styles.body}>{DIFFICULTY}</Text>
        {RATINGS.map((r) => (
          <View
            key={r}
            style={styles.level}
            accessible
            accessibilityLabel={`${RATING_LABELS[r]}: ${LEVELS[r]}`}>
            <View style={styles.sign}>
              <TrailSign rating={r} />
            </View>
            <Text style={styles.levelName}>{RATING_LABELS[r]}</Text>
            <Text style={styles.body}>{LEVELS[r]}</Text>
          </View>
        ))}
        <Text style={styles.body}>
          <Text style={styles.lead}>Stuck? </Text>
          {STUCK}
        </Text>

        <Text accessibilityRole="header" style={[styles.heading, { marginTop: spacing.lg }]}>
          Placing Tiles
        </Text>
        {controls.map((r, i) => (
          <View key={i} style={styles.rule}>
            <Text style={styles.bullet}>•</Text>
            <Text style={styles.body}>{r}</Text>
          </View>
        ))}

        <Text accessibilityRole="header" style={[styles.heading, { marginTop: spacing.lg }]}>
          Examples
        </Text>
        {roomy
          ? EXAMPLE_PAIRS.map((pair, i) => (
              <View key={i} style={styles.exampleRow}>
                {pair.map((ex, j) => (
                  <ExampleCard key={j} example={ex} style={styles.exampleCell} />
                ))}
                {/* Keeps a lone last card at half width. */}
                {pair.length === 1 ? <View style={styles.exampleCell} /> : null}
              </View>
            ))
          : EXAMPLES.map((ex, i) => <ExampleCard key={i} example={ex} />)}
      </ScreenScroll>
    </Screen>
  );
}

function ExampleCard({ example: ex, style }: { example: Example; style?: StyleProp<ViewStyle> }) {
  const styles = useStyles();
  const colors = useColors();
  const tint = ex.ok ? colors.valid : colors.invalid;
  return (
    <View style={[styles.example, style]}>
      <View style={styles.exampleHead}>
        <Text style={[styles.badge, { color: tint }]}>{ex.ok ? '✓' : '✗'}</Text>
        <Text style={[styles.exampleTitle, { color: tint }]}>{ex.title}</Text>
      </View>
      <MiniGrid rows={ex.rows} marks={ex.marks} />
      <Text style={styles.body}>{ex.text}</Text>
    </View>
  );
}

const useStyles = makeStyles((c) => ({
  content: { gap: spacing.md, paddingBottom: spacing.xl },
  heading: { ...type.title, color: c.text },
  rule: { flexDirection: 'row', gap: spacing.md, alignItems: 'flex-start' },
  bullet: { ...type.heading, color: c.accent, width: 20 },
  level: { flexDirection: 'row', gap: spacing.md, alignItems: 'center' },
  /** Wide enough for the double diamond, so the names line up. */
  sign: { width: 28, alignItems: 'center' },
  levelName: { ...type.heading, color: c.text, minWidth: 72 },
  lead: { fontFamily: fonts.extraBold, color: c.text },
  body: { ...type.body, color: c.textMuted, flex: 1, lineHeight: 23 },
  example: {
    backgroundColor: c.surface,
    borderRadius: radius.md,
    padding: spacing.md,
    gap: spacing.sm,
  },
  /** Tablets: two examples side by side, matching heights. */
  exampleRow: { flexDirection: 'row', gap: spacing.md },
  exampleCell: { flex: 1 },
  exampleHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  badge: { fontFamily: fonts.black, fontSize: 18 },
  exampleTitle: { ...type.heading, fontFamily: fonts.extraBold },
}));
