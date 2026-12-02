import { AvatarState } from '../types';

export const theme = {
  colors: {
    background: '#F8F7F4',
    surface: '#FFFFFF',
    surfaceMuted: '#F1EFEA',
    primary: '#5A7D65',
    primaryDark: '#3F5E49',
    primarySoft: '#E6EFE8',
    text: '#242926',
    textSecondary: '#66706A',
    textMuted: '#8C9590',
    textOnPrimary: '#FFFFFF',
    border: '#E6E3DC',
    borderStrong: '#D2CEC4',
    recovering: '#C9924A',
    recoveringSoft: '#F7EFE2',
    tired: '#7D8A94',
    tiredSoft: '#ECEFF2',
    steady: '#688671',
    steadySoft: '#EAF0EB',
    energized: '#4B7458',
    energizedSoft: '#E1EDE4',
    danger: '#B54F4B',
    dangerSoft: '#F9EAE9',
  },
  spacing: {
    xs: 4,
    sm: 8,
    md: 12,
    lg: 16,
    xl: 20,
    xxl: 28,
  },
  radius: {
    sm: 8,
    md: 12,
    lg: 18,
    xl: 24,
    pill: 999,
  },
  typography: {
    hero: {
      fontSize: 28,
      lineHeight: 34,
      fontWeight: '700' as const,
      letterSpacing: -0.4,
    },
    title: {
      fontSize: 22,
      lineHeight: 28,
      fontWeight: '700' as const,
      letterSpacing: -0.2,
    },
    heading: {
      fontSize: 17,
      lineHeight: 23,
      fontWeight: '600' as const,
    },
    body: {
      fontSize: 15,
      lineHeight: 22,
      fontWeight: '400' as const,
    },
    bodyMedium: {
      fontSize: 15,
      lineHeight: 22,
      fontWeight: '500' as const,
    },
    caption: {
      fontSize: 13,
      lineHeight: 18,
      fontWeight: '400' as const,
    },
    label: {
      fontSize: 12,
      lineHeight: 16,
      fontWeight: '600' as const,
      letterSpacing: 0.4,
    },
  },
  shadows: {
    card: {
      shadowColor: '#1E2420',
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.05,
      shadowRadius: 8,
      elevation: 2,
    },
  },
  button: {
    minHeight: 50,
    compactMinHeight: 44,
    paddingHorizontal: 20,
    paddingVertical: 13,
  },
} as const;

export interface AvatarStateMeta {
  label: string;
  message: string;
  accentColor: string;
  softColor: string;
}

export const AVATAR_STATE_META: Record<AvatarState, AvatarStateMeta> = {
  energized: {
    label: 'Energized',
    message: "You're finding your rhythm.",
    accentColor: theme.colors.energized,
    softColor: theme.colors.energizedSoft,
  },
  steady: {
    label: 'Steady',
    message: 'Small steps are adding up.',
    accentColor: theme.colors.steady,
    softColor: theme.colors.steadySoft,
  },
  tired: {
    label: 'Tired',
    message: "Today doesn't need to be perfect.",
    accentColor: theme.colors.tired,
    softColor: theme.colors.tiredSoft,
  },
  recovering: {
    label: 'Recovering',
    message: 'Rest is part of your progress.',
    accentColor: theme.colors.recovering,
    softColor: theme.colors.recoveringSoft,
  },
};
