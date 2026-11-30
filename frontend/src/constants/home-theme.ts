export const HomeColors = {
  background: '#F3F5F7',
  surface: '#FFFFFF',
  ink: '#12132A',
  muted: '#6E7385',
  line: '#E3E7EB',
  blue: '#0A7BD8',
  blueTint: '#E3F0FB',
  alert: '#F01D1D',
  error: '#B42318',
  errorTint: '#FBEDEA',
  placeholder: '#9BA1AE',
  success: '#1E7F4F',
  successTint: '#E4F5EC',
  warn: '#9A5B16',
  warnTint: '#FFF3E9',
  soft: '#E9ECF0',
  star: '#F2A100',
} as const;

// Each Outfit weight is its own family, so styles set fontFamily and leave fontWeight out.
export const Outfit = {
  regular: 'Outfit_400Regular',
  medium: 'Outfit_500Medium',
  semibold: 'Outfit_600SemiBold',
  bold: 'Outfit_700Bold',
} as const;

export const softShadow = { boxShadow: '0px 2px 14px rgba(25, 40, 70, 0.06)' } as const;
