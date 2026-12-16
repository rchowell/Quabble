import { StyleSheet, useColorScheme } from 'react-native';

import { useSettings, type AccentPreference } from '@/state/SettingsContext';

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
  scrim: string;
  /** Letter tiles (dice faces). */
  tile: string;
  tileInk: string;
  tileEdge: string;
  /** Feedback for valid / invalid examples. */
  valid: string;
  invalid: string;
  /**
   * An empty board cell's well (there is no board slab, so the wells alone draw the grid). Set per
   * accent, so the grid suits each palette.
   */
  gridWell: string;
  /**
   * Difficulty signs, after ski-trail markings: easy is a green circle, medium a blue square, hard
   * a black diamond (expert, two). `trailRim` outlines the black ones, so they show on dark grounds.
   */
  trailEasy: string;
  trailMedium: string;
  trailHard: string;
  trailRim: string;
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
  scrim: '#3B383366',
  tile: palette.value[2].bg,
  tileInk: palette.value[2].ink,
  tileEdge: palette.value[3].bg,
  valid: palette.state.hit.bg,
  invalid: '#B0544A',
  // Terracotta's grid (see `accents`).
  gridWell: '#F1E8DC',
  trailEasy: '#1A7A43',
  trailMedium: '#1F5FA8',
  trailHard: '#1C1B19',
  trailRim: '#1C1B19',
};

/** Linen night: warm near-black ground, lifted terracotta accent. */
export const darkColors: ThemeColors = {
  bg: palette.night.bg,
  surface: palette.night.board,
  surfaceRaised: palette.night.empty,
  border: palette.night.key,
  text: palette.night.ink,
  textMuted: '#A8A29A',
  accent: palette.value[4].bg,
  onAccent: palette.night.bg,
  scrim: '#0B0A0999',
  tile: palette.value[2].bg,
  tileInk: palette.value[2].ink,
  tileEdge: palette.value[3].bg,
  valid: '#72A37A',
  invalid: '#C47457',
  // Terracotta's grid (see `accents`).
  gridWell: '#26201B',
  // Green and blue lifted to read on the dark pill; black stays black, with a light rim.
  trailEasy: '#4FB37A',
  trailMedium: '#6A9EDC',
  trailHard: '#1C1B19',
  trailRim: '#EFECE7',
};

export type Scheme = 'light' | 'dark';

type AccentColors = Pick<ThemeColors, 'accent' | 'onAccent' | 'gridWell'>;

/**
 * Accent choices (the Accent setting). Each swaps the accent and the board grid's colours; the
 * rest of the scheme's palette is shared. Terracotta is the default, with a warm linen grid; Ink
 * uses the text colour, so the tiles carry all the colour, over a neutral warm-grey grid.
 */
export const accents: Record<AccentPreference, Record<Scheme, AccentColors>> = {
  terracotta: {
    light: {
      accent: lightColors.accent,
      onAccent: lightColors.onAccent,
      gridWell: lightColors.gridWell,
    },
    dark: {
      accent: darkColors.accent,
      onAccent: darkColors.onAccent,
      gridWell: darkColors.gridWell,
    },
  },
  ink: {
    light: {
      accent: palette.day.ink,
      onAccent: palette.day.bg,
      gridWell: '#EEEBE5',
    },
    dark: {
      accent: palette.night.ink,
      onAccent: palette.night.bg,
      gridWell: '#23211E',
    },
  },
};

const ACCENT_NAMES = Object.keys(accents) as AccentPreference[];
const SCHEMES: Scheme[] = ['light', 'dark'];

/** The full colour set for a scheme and accent. */
export function colorsFor(scheme: Scheme, accent: AccentPreference): ThemeColors {
  return { ...(scheme === 'dark' ? darkColors : lightColors), ...accents[accent][scheme] };
}

type ThemeKey = `${Scheme}-${AccentPreference}`;

/** Every scheme × accent colour set, built once. */
const themes = Object.fromEntries(
  SCHEMES.flatMap((scheme) => ACCENT_NAMES.map((a) => [`${scheme}-${a}`, colorsFor(scheme, a)]))
) as Record<ThemeKey, ThemeColors>;

/** The active colour scheme: the Theme setting, or the system scheme when set to System. */
export function useScheme(): Scheme {
  const system = useColorScheme();
  const { theme } = useSettings();
  if (theme !== 'system') return theme;
  return system === 'dark' ? 'dark' : 'light';
}

function useThemeKey(): ThemeKey {
  const scheme = useScheme();
  const { accent } = useSettings();
  return `${scheme}-${accent}`;
}

/** Colours for the active theme and accent. Re-renders when either setting or the system scheme changes. */
export function useColors(): ThemeColors {
  return themes[useThemeKey()];
}

type NamedStyles = Parameters<typeof StyleSheet.create>[0];

/**
 * Build a stylesheet hook from a colour-dependent factory. Every scheme × accent variant is
 * created once at module load, so switching themes never re-creates styles.
 */
export function makeStyles<S extends NamedStyles>(factory: (c: ThemeColors) => S & NamedStyles) {
  const sheets = Object.fromEntries(
    (Object.keys(themes) as ThemeKey[]).map((k) => [k, StyleSheet.create(factory(themes[k]))])
  ) as Record<ThemeKey, ReturnType<typeof StyleSheet.create<S & NamedStyles>>>;
  return function useStyles() {
    return sheets[useThemeKey()];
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
  /** Letter tiles. */
  tile: { fontFamily: fonts.black },
};
