export const Colors = {
  bg: '#0a0e1a',
  bgCard: '#111827',
  bgElevated: '#1a2235',
  border: '#1e2d47',
  accent: '#6c63ff',
  accentLight: '#8b85ff',
  accentGlow: 'rgba(108,99,255,0.18)',
  green: '#10b981',
  greenLight: '#34d399',
  red: '#ef4444',
  amber: '#f59e0b',
  text: '#f0f4ff',
  textSec: '#94a3b8',
  textMuted: '#4a5a75',
  white: '#ffffff',
} as const;

export const Spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
} as const;

export const Radius = {
  sm: 8,
  md: 12,
  lg: 16,
  full: 999,
} as const;

export const Typography = {
  heading: { fontSize: 24, fontWeight: '700' as const, color: Colors.text, letterSpacing: -0.3 },
  subheading: { fontSize: 18, fontWeight: '600' as const, color: Colors.text },
  body: { fontSize: 15, fontWeight: '400' as const, color: Colors.textSec },
  caption: { fontSize: 12, fontWeight: '500' as const, color: Colors.textMuted, textTransform: 'uppercase' as const, letterSpacing: 0.6 },
  label: { fontSize: 13, fontWeight: '500' as const, color: Colors.textSec },
  number: { fontSize: 28, fontWeight: '700' as const, color: Colors.text, letterSpacing: -0.5 },
} as const;
