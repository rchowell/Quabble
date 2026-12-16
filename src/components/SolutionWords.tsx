import { useRef } from 'react';
import { ScrollView, Text, View, type ScrollViewInstance } from 'react-native';

import { fonts, makeStyles, spacing } from '@/theme';

/** Large text grows the list only this far; past it, the list scrolls. */
const MAX_FONT_SCALE = 1.6;

interface Props {
  /** The solution's words, each with what it means ('' until looked up, or if it has none). */
  entries: { word: string; definition: string }[];
  /**
   * The tray stands beside the board (iPad landscape), so its space is narrow: each word sits
   * above its definition instead of beside it.
   */
  stacked: boolean;
}

/**
 * The words of the solution on the board, each with its definition: shown in the tray's space
 * while solutions show. Scrolls when the words don't fit.
 */
export function SolutionWords({ entries, stacked }: Props) {
  const styles = useStyles();
  const scroll = useRef<ScrollViewInstance>(null);
  return (
    <ScrollView
      ref={scroll}
      contentContainerStyle={styles.content}
      // Hint that there's more below when the words don't all fit.
      onContentSizeChange={() => scroll.current?.flashScrollIndicators()}>
      {entries.map(({ word, definition }, i) => (
        <View
          key={i}
          style={stacked ? styles.stacked : styles.row}
          accessible
          accessibilityLabel={definition ? `${word}: ${definition}` : word}>
          <Text
            style={[styles.word, !stacked && styles.wordColumn]}
            numberOfLines={1}
            maxFontSizeMultiplier={MAX_FONT_SCALE}>
            {word}
          </Text>
          <Text
            style={[styles.definition, !stacked && styles.definitionBeside]}
            numberOfLines={stacked ? 3 : 1}
            maxFontSizeMultiplier={MAX_FONT_SCALE}>
            {definition}
          </Text>
        </View>
      ))}
    </ScrollView>
  );
}

const useStyles = makeStyles((c) => ({
  content: { paddingVertical: spacing.xs, paddingHorizontal: spacing.sm, gap: 2 },
  row: { flexDirection: 'row', alignItems: 'baseline', gap: 10, paddingVertical: 1 },
  stacked: { paddingVertical: spacing.xs },
  word: { fontFamily: fonts.extraBold, fontSize: 15, lineHeight: 20, color: c.text },
  /** Words line up in a column, with their definitions beside them. */
  wordColumn: { minWidth: 52 },
  definition: { fontFamily: fonts.semiBold, fontSize: 13, lineHeight: 18, color: c.textMuted },
  definitionBeside: { flex: 1 },
}));
