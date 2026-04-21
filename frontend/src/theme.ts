// Design tokens for Kissan AI — light + dark modes
type Palette = {
  primary: string;
  primaryLight: string;
  primaryDark: string;
  secondary: string;
  background: string;
  surface: string;
  surfaceAlt: string;
  textPrimary: string;
  textSecondary: string;
  textTertiary: string;
  warning: string;
  danger: string;
  info: string;
  border: string;
  weatherStart: string;
  weatherEnd: string;
  priority: { alert: string; warn: string; good: string; info: string };
  // dark-aware images/overlay
  overlay: string;
};

export const lightPalette: Palette = {
  primary: '#15803D',
  primaryLight: '#DCFCE7',
  primaryDark: '#14532D',
  secondary: '#84CC16',
  background: '#F4F4F5',
  surface: '#FFFFFF',
  surfaceAlt: '#F9FAFB',
  textPrimary: '#18181B',
  textSecondary: '#52525B',
  textTertiary: '#A1A1AA',
  warning: '#F59E0B',
  danger: '#EF4444',
  info: '#0EA5E9',
  border: '#E4E4E7',
  weatherStart: '#E0F2FE',
  weatherEnd: '#FEF3C7',
  priority: { alert: '#EF4444', warn: '#F59E0B', good: '#15803D', info: '#0EA5E9' },
  overlay: 'rgba(0,0,0,0.45)',
};

export const darkPalette: Palette = {
  primary: '#22C55E',
  primaryLight: '#064E3B',
  primaryDark: '#10B981',
  secondary: '#A3E635',
  background: '#0B0F14',
  surface: '#141B22',
  surfaceAlt: '#1B242D',
  textPrimary: '#F4F4F5',
  textSecondary: '#A1A1AA',
  textTertiary: '#71717A',
  warning: '#FBBF24',
  danger: '#F87171',
  info: '#38BDF8',
  border: '#262F3A',
  weatherStart: '#1E3A5F',
  weatherEnd: '#3A2E1E',
  priority: { alert: '#F87171', warn: '#FBBF24', good: '#22C55E', info: '#38BDF8' },
  overlay: 'rgba(0,0,0,0.7)',
};

// Mutable singleton. Screens import `colors` and read from it. StyleSheet values
// are captured at module-load, so to apply a new theme we mutate in place + force
// remount of the navigation tree via a `key` on the root layout.
export const colors: Palette = { ...lightPalette };

export function applyTheme(mode: 'light' | 'dark') {
  const target = mode === 'dark' ? darkPalette : lightPalette;
  Object.assign(colors, target);
}

export const radius = { sm: 8, md: 12, lg: 16, xl: 20, pill: 999 };
export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 };

export const shadows = {
  soft: { shadowColor: '#000', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.05, shadowRadius: 20, elevation: 2 },
  medium: { shadowColor: '#000', shadowOffset: { width: 0, height: 8 }, shadowOpacity: 0.08, shadowRadius: 30, elevation: 4 },
  floating: { shadowColor: '#000', shadowOffset: { width: 0, height: 8 }, shadowOpacity: 0.25, shadowRadius: 20, elevation: 8 },
};

export const font = {
  get h1() { return { fontSize: 28, fontWeight: '700' as const, color: colors.textPrimary, letterSpacing: -0.5 }; },
  get h2() { return { fontSize: 22, fontWeight: '700' as const, color: colors.textPrimary, letterSpacing: -0.3 }; },
  get h3() { return { fontSize: 18, fontWeight: '600' as const, color: colors.textPrimary }; },
  get body() { return { fontSize: 15, color: colors.textPrimary }; },
  get bodySmall() { return { fontSize: 13, color: colors.textSecondary }; },
  get caption() { return { fontSize: 11, color: colors.textTertiary, letterSpacing: 0.5, textTransform: 'uppercase' as const, fontWeight: '600' as const }; },
};
