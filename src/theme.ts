export const colors = {
  bg: '#0F1020',
  surface: '#1A1B33',
  surfaceRaised: '#25274A',
  border: '#34366066',
  text: '#F3F1FF',
  textMuted: '#9A98BF',
  accent: '#FFC857',
  x: '#FF6B6B',
  o: '#4ECDC4',
  scrim: '#06071399',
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
