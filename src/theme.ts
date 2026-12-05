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

/** App UI colours. The app runs in dark mode, so these use Linen's night surfaces. */
export const colors = {
  bg: palette.night.bg,
  surface: palette.night.board,
  surfaceRaised: palette.night.empty,
  border: palette.night.key,
  text: palette.night.ink,
  textMuted: '#A8A29A',
  accent: palette.value[4].bg,
  // Lifted versions of terracotta and sage so marks stay readable on dark surfaces.
  x: '#C47457',
  o: '#72A37A',
  scrim: '#0B0A0999',
} as const;

export const spacing = { xs: 4, sm: 8, md: 16, lg: 24, xl: 32, xxl: 48 } as const;

export const radius = { sm: 8, md: 14, lg: 22 } as const;

export const type = {
  display: { fontSize: 56, fontWeight: '900' as const, letterSpacing: -1 },
  title: { fontSize: 28, fontWeight: '800' as const },
  heading: { fontSize: 18, fontWeight: '700' as const },
  body: { fontSize: 16, fontWeight: '500' as const },
  caption: { fontSize: 13, fontWeight: '600' as const, letterSpacing: 0.6 },
};

export const markColor = (mark: 'X' | 'O') => (mark === 'X' ? colors.x : colors.o);
