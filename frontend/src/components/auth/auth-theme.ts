import { Platform, type TextStyle } from 'react-native';
import { HomeColors } from '@/constants/home-theme';

export const AuthColors = {
  background: HomeColors.background,
  surface: HomeColors.surface,
  ink: HomeColors.ink,
  muted: HomeColors.muted,
  placeholder: HomeColors.placeholder,
  line: HomeColors.line,
  accent: HomeColors.blue,
  accentPressed: '#0868B7',
  tint: HomeColors.blueTint,
  disabled: HomeColors.soft,
  disabledText: '#8A90A0',
  error: HomeColors.error,
  errorTint: HomeColors.errorTint,
} as const;

// The field around an input shows focus, so the browser's own outline is removed.
export const plainInput = Platform.OS === 'web' ? ({ outlineStyle: 'none' } as unknown as TextStyle) : undefined;

// Keeps white text readable on photos. Phones only understand the long-form shadow props.
export const photoTextShadow = Platform.select<TextStyle>({
  web: { textShadow: '0px 1px 12px rgba(0, 0, 0, 0.4)' } as unknown as TextStyle,
  default: { textShadowColor: 'rgba(0, 0, 0, 0.4)', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 12 },
});
