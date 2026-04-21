// Design tokens for Kissan AI — derived from design_guidelines.json
export const colors = {
  primary: '#15803D',
  primaryLight: '#DCFCE7',
  primaryDark: '#14532D',
  secondary: '#84CC16',
  background: '#F4F4F5',
  surface: '#FFFFFF',
  textPrimary: '#18181B',
  textSecondary: '#52525B',
  textTertiary: '#A1A1AA',
  warning: '#F59E0B',
  danger: '#EF4444',
  info: '#0EA5E9',
  border: '#E4E4E7',
  // priority palette for smart tasks
  priority: {
    alert: '#EF4444',
    warn: '#F59E0B',
    good: '#15803D',
    info: '#0EA5E9',
  },
  // gradient / weather
  weatherStart: '#E0F2FE',
  weatherEnd: '#FEF3C7',
};

export const radius = { sm: 8, md: 12, lg: 16, xl: 20, pill: 999 };
export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 };

export const shadows = {
  soft: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 20,
    elevation: 2,
  },
  medium: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.08,
    shadowRadius: 30,
    elevation: 4,
  },
  floating: {
    shadowColor: colors.primary,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.25,
    shadowRadius: 20,
    elevation: 8,
  },
};

export const font = {
  h1: { fontSize: 28, fontWeight: '700' as const, color: colors.textPrimary, letterSpacing: -0.5 },
  h2: { fontSize: 22, fontWeight: '700' as const, color: colors.textPrimary, letterSpacing: -0.3 },
  h3: { fontSize: 18, fontWeight: '600' as const, color: colors.textPrimary },
  body: { fontSize: 15, color: colors.textPrimary },
  bodySmall: { fontSize: 13, color: colors.textSecondary },
  caption: { fontSize: 11, color: colors.textTertiary, letterSpacing: 0.5, textTransform: 'uppercase' as const, fontWeight: '600' as const },
};
