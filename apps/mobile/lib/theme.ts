import { useColorScheme } from 'react-native';

// ─── Color Tokens ───────────────────────────────────────────────────────────

export const colors = {
  primary: {
    50: '#E6F7EA',
    100: '#C3EBC9',
    200: '#8FD99B',
    300: '#5EC76E',
    400: '#40C057',
    500: '#2B8A3E',
    600: '#237032',
    700: '#1B5E20',
    800: '#134016',
    900: '#0B260D',
  },
  neutral: {
    0: '#FFFFFF',
    50: '#F9FAFB',
    100: '#F3F4F6',
    200: '#E5E7EB',
    300: '#D1D5DB',
    400: '#9CA3AF',
    500: '#6B7280',
    600: '#4B5563',
    700: '#374151',
    800: '#1F2937',
    900: '#111827',
    950: '#0F172A',
  },
  success: '#10B981',
  warning: '#F59E0B',
  destructive: '#DC2626',
  priceDown: '#059669',
  priceUp: '#DC2626',
  priceStable: '#F59E0B',
} as const;

export type ThemeMode = 'light' | 'dark';

export interface Theme {
  mode: ThemeMode;
  colors: {
    primary: string;
    primaryLight: string;
    primaryDark: string;
    background: string;
    surface: string;
    surfaceHover: string;
    text: string;
    textSecondary: string;
    textTertiary: string;
    border: string;
    borderLight: string;
    icon: string;
    iconMuted: string;
    success: string;
    warning: string;
    destructive: string;
    priceDown: string;
    priceUp: string;
    priceStable: string;
    tabBarBackground: string;
    tabBarBorder: string;
    tabBarActive: string;
    tabBarInactive: string;
    skeleton: string;
    overlay: string;
  };
}

export const lightTheme: Theme = {
  mode: 'light',
  colors: {
    primary: colors.primary[500],
    primaryLight: colors.primary[400],
    primaryDark: colors.primary[700],
    background: colors.neutral[0],
    surface: colors.neutral[50],
    surfaceHover: colors.neutral[100],
    text: colors.neutral[900],
    textSecondary: colors.neutral[500],
    textTertiary: colors.neutral[400],
    border: colors.neutral[200],
    borderLight: colors.neutral[100],
    icon: colors.neutral[700],
    iconMuted: colors.neutral[400],
    success: colors.success,
    warning: colors.warning,
    destructive: colors.destructive,
    priceDown: colors.priceDown,
    priceUp: colors.priceUp,
    priceStable: colors.priceStable,
    tabBarBackground: colors.neutral[0],
    tabBarBorder: colors.neutral[200],
    tabBarActive: colors.primary[500],
    tabBarInactive: colors.neutral[400],
    skeleton: colors.neutral[200],
    overlay: 'rgba(0, 0, 0, 0.5)',
  },
};

export const darkTheme: Theme = {
  mode: 'dark',
  colors: {
    primary: colors.primary[400],
    primaryLight: colors.primary[300],
    primaryDark: colors.primary[500],
    background: colors.neutral[950],
    surface: '#1E293B',
    surfaceHover: '#334155',
    text: colors.neutral[50],
    textSecondary: colors.neutral[400],
    textTertiary: colors.neutral[500],
    border: '#334155',
    borderLight: '#1E293B',
    icon: colors.neutral[300],
    iconMuted: colors.neutral[500],
    success: '#34D399',
    warning: '#FBBF24',
    destructive: '#F87171',
    priceDown: '#34D399',
    priceUp: '#F87171',
    priceStable: '#FBBF24',
    tabBarBackground: colors.neutral[950],
    tabBarBorder: '#334155',
    tabBarActive: colors.primary[400],
    tabBarInactive: colors.neutral[500],
    skeleton: '#334155',
    overlay: 'rgba(0, 0, 0, 0.7)',
  },
};

export function useTheme(): Theme {
  const scheme = useColorScheme();
  return scheme === 'dark' ? darkTheme : lightTheme;
}

// ─── Typography ─────────────────────────────────────────────────────────────

export const typography = {
  h1: { fontSize: 28, fontWeight: '700' as const, lineHeight: 34 },
  h2: { fontSize: 22, fontWeight: '600' as const, lineHeight: 28 },
  h3: { fontSize: 18, fontWeight: '600' as const, lineHeight: 24 },
  body: { fontSize: 16, fontWeight: '400' as const, lineHeight: 22 },
  bodyMedium: { fontSize: 16, fontWeight: '500' as const, lineHeight: 22 },
  bodySemibold: { fontSize: 16, fontWeight: '600' as const, lineHeight: 22 },
  caption: { fontSize: 13, fontWeight: '400' as const, lineHeight: 18 },
  captionMedium: { fontSize: 13, fontWeight: '500' as const, lineHeight: 18 },
  small: { fontSize: 11, fontWeight: '400' as const, lineHeight: 14 },
  price: { fontSize: 20, fontWeight: '700' as const, lineHeight: 26 },
  priceSmall: { fontSize: 16, fontWeight: '700' as const, lineHeight: 22 },
  button: { fontSize: 16, fontWeight: '600' as const, lineHeight: 22 },
  buttonSmall: { fontSize: 14, fontWeight: '600' as const, lineHeight: 18 },
  tabLabel: { fontSize: 11, fontWeight: '500' as const, lineHeight: 14 },
} as const;

// ─── Spacing ────────────────────────────────────────────────────────────────

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  '2xl': 24,
  '3xl': 32,
  '4xl': 48,
} as const;

// ─── Border Radius ──────────────────────────────────────────────────────────

export const radius = {
  sm: 6,
  md: 8,
  lg: 12,
  xl: 16,
  full: 999,
} as const;

// ─── Shadows (iOS style) ───────────────────────────────────────────────────

export const shadows = {
  sm: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 1,
  },
  md: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 4,
    elevation: 2,
  },
  lg: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 4,
  },
} as const;
