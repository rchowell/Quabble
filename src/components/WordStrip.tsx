import { useEffect, useRef } from 'react';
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
   * Which board `reading` belongs to: the player's or a solution's. A reading that changes along
   * with it isn't announced, since no word was just played or tapped.
   */
  board?: 'play' | 'solution';
}

/** Above the board: the word last played or tapped, and what it means underneath. */
export function WordStrip({ width, height, gap, reading, board = 'play' }: Props) {
  const styles = useStyles();
  const word = reading?.word;
  const definition = reading?.definition;

  const lastBoard = useRef(board);
  useEffect(() => {
    const switched = lastBoard.current !== board;
    lastBoard.current = board;
    if (word && !switched)
      AccessibilityInfo.announceForAccessibility(definition ? `${word}: ${definition}` : word);
  }, [word, definition, board]);

  return (
    <View style={[styles.strip, { width, height, marginBottom: gap }]}>
      {word ? (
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
