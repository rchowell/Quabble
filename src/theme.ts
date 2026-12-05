import { StyleSheet, useColorScheme } from 'react-native';

/**
 * Quabble palette: "Parlor Linen".
 * Wordle-style hit / near / miss feedback plus a 2048-style warm ramp,
 * where a tile's colour follows its letter value.
 */
export const palette = {
  day: { bg: '#FAF8F4', board: '#E2DCD2', empty: '#EFEBE4', ink: '#3B3833', key: '#E6E0D6' },
  night: { bg: '#1A1918', board: '#262422', empty: '#33302D', ink: '#EFECE7', key: '#45413C' },
  state: {
    hit: { bg: '#5B8A62', ink: '#FFFFFF' },
    near: { bg: '#A88433', ink: '#FFFFFF' },
    miss: { bg: '#86817A', ink: '#FFFFFF' },
  },
  /** Tile colour by letter value. */
  value: {
    1: { bg: '#EFE9DF', ink: '#3B3833' },
    2: { bg: '#E6D7BE', ink: '#3B3833' },
    3: { bg: '#E0B897', ink: '#3B3833' },
    4: { bg: '#C98863', ink: '#3B3833' },
    5: { bg: '#B0644A', ink: '#FFFFFF' },
    8: { bg: '#8D4A3C', ink: '#FFFFFF' },
    10: { bg: '#C9A443', ink: '#2E2410' },
  },
} as const;

export type LetterValue = keyof typeof palette.value;

export interface ThemeColors {
  bg: string;
  surface: string;
  surfaceRaised: string;
  border: string;
  text: string;
  textMuted: string;
  accent: string;
  /** Text and icons drawn on top of `accent`. */
  onAccent: string;
  x: string;
  o: string;
  scrim: string;
}

/** Linen day: pale linen ground, white raised surfaces, deeper ink tones for text contrast. */
export const lightColors: ThemeColors = {
  bg: palette.day.bg,
  surface: '#ECE7DF',
  surfaceRaised: '#FFFFFF',
  border: '#D9D2C6',
  text: palette.day.ink,
  textMuted: '#676159',
  accent: '#9E5236',
  onAccent: '#FFFFFF',
  x: '#9E4F37',
  o: '#47744E',
  scrim: '#3B383366',
};

/** Linen night: warm near-black ground, lifted terracotta and sage for marks. */
export const darkColors: ThemeColors = {
  bg: palette.night.bg,
  surface: palette.night.board,
  surfaceRaised: palette.night.empty,
  border: palette.night.key,
  text: palette.night.ink,
  textMuted: '#A8A29A',
  accent: palette.value[4].bg,
  onAccent: palette.night.bg,
  x: '#C47457',
  o: '#72A37A',
  scrim: '#0B0A0999',
};

export type Scheme = 'light' | 'dark';

/** The system colour scheme, defaulting to light when the platform reports none. */
export function useScheme(): Scheme {
  return useColorScheme() === 'dark' ? 'dark' : 'light';
}

/** Colours for the current system theme. Re-renders when the user switches light/dark. */
export function useColors(): ThemeColors {
  return useScheme() === 'dark' ? darkColors : lightColors;
}

type NamedStyles = Parameters<typeof StyleSheet.create>[0];

/**
 * Build a stylesheet hook from a colour-dependent factory. Both variants are created once
 * at module load, so switching themes never re-creates styles.
 */
export function makeStyles<S extends NamedStyles>(factory: (c: ThemeColors) => S & NamedStyles) {
  const sheets = {
    light: StyleSheet.create(factory(lightColors)),
    dark: StyleSheet.create(factory(darkColors)),
  };
  return function useStyles() {
    return sheets[useScheme()];
  };
}

export const spacing = { xs: 4, sm: 8, md: 16, lg: 24, xl: 32, xxl: 48 } as const;

export const radius = { sm: 8, md: 14, lg: 22 } as const;

/**
 * Typography: "Soft serve", Nunito throughout. Each weight is loaded as its own family
 * (see the root layout), so pick weights with `fontFamily`, never `fontWeight`.
 */
export const fonts = {
  semiBold: 'Nunito_600SemiBold',
  bold: 'Nunito_700Bold',
  extraBold: 'Nunito_800ExtraBold',
  black: 'Nunito_900Black',
} as const;

export const type = {
  display: { fontFamily: fonts.black, fontSize: 56, letterSpacing: -1 },
  title: { fontFamily: fonts.black, fontSize: 28 },
  heading: { fontFamily: fonts.bold, fontSize: 18 },
  body: { fontFamily: fonts.semiBold, fontSize: 16 },
  caption: { fontFamily: fonts.extraBold, fontSize: 13, letterSpacing: 0.6 },
  /** Letter tiles and board marks. */
  tile: { fontFamily: fonts.black },
};

export const markColor = (c: ThemeColors, mark: 'X' | 'O') => (mark === 'X' ? c.x : c.o);
