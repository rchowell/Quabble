import { useEffect } from 'react';
import { AccessibilityInfo, Text, View } from 'react-native';

import { STRIP_DEFINITION_LINE, STRIP_LINE_GAP, STRIP_WORD_LINE } from '@/components/playLayout';
import { makeStyles, type } from '@/theme';

interface Props {
  /**
   * Size of the strip and the space under it, from `playLayout`. The space is negative on tablets,
   * where the strip tucks into the board's empty top margin.
   */
  width: number;
  height: number;
  gap: number;
  /** The word last played or tapped, and what it means; null for nothing yet (the strip is empty). */
  reading: { word: string; definition: string } | null;
  /**
   * Draw nothing, keeping the strip's space (while a solution shows). Pass the same `reading`
   * meanwhile, so it isn't announced again when the strip comes back.
   */
  hidden?: boolean;
}

/** Above the board: the word last played or tapped, and what it means underneath. */
export function WordStrip({ width, height, gap, reading, hidden = false }: Props) {
  const styles = useStyles();
  const word = reading?.word;
  const definition = reading?.definition;

  useEffect(() => {
    if (word)
      AccessibilityInfo.announceForAccessibility(definition ? `${word}: ${definition}` : word);
  }, [word, definition]);

  return (
    <View style={[styles.strip, { width, height, marginBottom: gap }]}>
      {word && !hidden ? (
        <>
          <Text style={styles.word} numberOfLines={1}>
            {word}
          </Text>
          <Text
            style={styles.definition}
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.75}>
            {definition}
          </Text>
        </>
      ) : null}
    </View>
  );
}

const useStyles = makeStyles((c) => ({
  strip: { alignSelf: 'center', justifyContent: 'flex-end', gap: STRIP_LINE_GAP },
  word: { ...type.heading, lineHeight: STRIP_WORD_LINE, color: c.text },
  definition: {
    ...type.body,
    fontSize: 15,
    lineHeight: STRIP_DEFINITION_LINE,
    color: c.textMuted,
  },
}));
