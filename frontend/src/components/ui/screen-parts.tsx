// Building blocks shared by the signed-in screens, so headers, chips, buttons and sheets match.
import React from 'react';
import { Pressable, StyleSheet, Text, View, type GestureResponderEvent, type StyleProp, type ViewStyle } from 'react-native';
import { AppIcon, type IconName } from '@/components/ui/app-icon';
import { HomeColors, Outfit, softShadow } from '@/constants/home-theme';

export function ScreenHeader({ eyebrow, title, subtitle, left, right }:
  { eyebrow?: string; title: React.ReactNode; subtitle?: string; left?: React.ReactNode; right?: React.ReactNode }) {
  return (
    <View style={styles.header}>
      <View style={styles.headerRow}>
        {left}
        <View style={styles.headerCopy}>
          {!!eyebrow && <Text style={styles.eyebrow}>{eyebrow}</Text>}
          <Text style={styles.title} accessibilityRole="header">{title}</Text>
        </View>
        {right}
      </View>
      {!!subtitle && <Text style={styles.subtitle}>{subtitle}</Text>}
    </View>
  );
}

export function Chip({ label, selected, onPress, accessibilityLabel, dotColor }:
  { label: string; selected: boolean; onPress: () => void; accessibilityLabel?: string; dotColor?: string }) {
  return (
    <Pressable
      style={({ pressed }) => [styles.chip, selected && styles.chipSelected, pressed && styles.pressed]}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      accessibilityLabel={accessibilityLabel}>
      {!!dotColor && <View style={[styles.chipDot, { backgroundColor: dotColor }]} />}
      <Text style={[styles.chipText, selected && styles.chipTextSelected]}>{label}</Text>
    </Pressable>
  );
}

export function Avatar({ text, size = 52, dark }: { text: string; size?: number; dark?: boolean }) {
  return (
    <View style={[styles.avatar, { width: size, height: size, borderRadius: size / 2 }, dark && styles.avatarDark]}>
      <Text style={[styles.avatarText, { fontSize: Math.round(size * 0.36) }, dark && styles.avatarTextDark]}>{text}</Text>
    </View>
  );
}

export type ButtonTone = 'primary' | 'dark' | 'soft' | 'plain' | 'danger';

export function Button({ label, onPress, tone = 'primary', icon, disabled, accessibilityLabel, style }:
  { label: string; onPress: (event: GestureResponderEvent) => void; tone?: ButtonTone; icon?: IconName; disabled?: boolean; accessibilityLabel?: string; style?: StyleProp<ViewStyle> }) {
  const color = tone === 'primary' || tone === 'dark' ? '#FFFFFF' : tone === 'danger' ? HomeColors.error : HomeColors.ink;
  return (
    <Pressable
      style={({ pressed }) => [styles.button, styles[tone], disabled && styles.disabled, pressed && styles.pressed, style]}
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled }}
      accessibilityLabel={accessibilityLabel ?? label}>
      {!!icon && <AppIcon name={icon} size={19} color={color} />}
      <Text style={[styles.buttonText, { color }]}>{label}</Text>
    </Pressable>
  );
}

export function SheetHeader({ eyebrow, title, onClose, closeLabel }:
  { eyebrow?: string; title: string; onClose: () => void; closeLabel: string }) {
  return (
    <View style={styles.sheetHeader}>
      <View style={styles.headerCopy}>
        {!!eyebrow && <Text style={styles.eyebrow}>{eyebrow}</Text>}
        <Text style={styles.sheetTitle} accessibilityRole="header">{title}</Text>
      </View>
      <Pressable style={({ pressed }) => [styles.close, pressed && styles.pressed]} onPress={onClose} hitSlop={4} accessibilityRole="button" accessibilityLabel={closeLabel}>
        <AppIcon name="close" size={22} color={HomeColors.ink} />
      </Pressable>
    </View>
  );
}

/** Frame shared by the bottom sheets that sit in a Modal. */
export const sheetStyles = StyleSheet.create({
  overlay: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(14, 18, 34, 0.42)' },
  backdrop: { ...StyleSheet.absoluteFill },
  sheet: { width: '100%', maxWidth: 620, alignSelf: 'center', backgroundColor: HomeColors.background, borderTopLeftRadius: 34, borderTopRightRadius: 34, paddingHorizontal: 24, paddingBottom: 28, overflow: 'hidden' },
  grabber: { alignSelf: 'center', width: 42, height: 4, borderRadius: 2, marginTop: 12, marginBottom: 14, backgroundColor: '#CBD1D9' },
});

export const surfaces = StyleSheet.create({
  screen: { flex: 1, backgroundColor: HomeColors.background },
  column: { flex: 1, width: '100%', maxWidth: 620, alignSelf: 'center' },
  card: { backgroundColor: HomeColors.surface, borderRadius: 25, ...softShadow },
});

const styles = StyleSheet.create({
  header: { paddingHorizontal: 24, paddingTop: 14, paddingBottom: 6 },
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  headerCopy: { flex: 1, minWidth: 0 },
  eyebrow: { fontFamily: Outfit.semibold, fontSize: 10.5, letterSpacing: 1.5, color: HomeColors.muted },
  title: { fontFamily: Outfit.semibold, fontSize: 29, lineHeight: 37, color: HomeColors.ink },
  subtitle: { marginTop: 4, fontFamily: Outfit.regular, fontSize: 14, lineHeight: 20, color: HomeColors.muted },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 44, justifyContent: 'center', paddingHorizontal: 18, borderRadius: 22, borderWidth: 1.5, borderColor: HomeColors.line, backgroundColor: HomeColors.surface },
  chipSelected: { borderColor: HomeColors.blue, backgroundColor: HomeColors.blueTint },
  chipText: { fontFamily: Outfit.medium, fontSize: 14.5, color: HomeColors.ink },
  chipTextSelected: { color: HomeColors.blue },
  chipDot: { width: 8, height: 8, borderRadius: 4 },
  avatar: { alignItems: 'center', justifyContent: 'center', backgroundColor: HomeColors.blueTint },
  avatarDark: { backgroundColor: HomeColors.ink },
  avatarText: { fontFamily: Outfit.semibold, color: HomeColors.blue },
  avatarTextDark: { color: '#FFFFFF' },
  button: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, minHeight: 50, paddingHorizontal: 20, borderRadius: 26 },
  primary: { backgroundColor: HomeColors.blue },
  dark: { backgroundColor: HomeColors.ink },
  soft: { backgroundColor: '#E9ECF0' },
  plain: { borderWidth: 1.5, borderColor: HomeColors.line, backgroundColor: HomeColors.surface },
  danger: { backgroundColor: '#FBEDEA' },
  buttonText: { fontFamily: Outfit.semibold, fontSize: 14.5, textAlign: 'center', flexShrink: 1 },
  pressed: { opacity: 0.8 },
  disabled: { opacity: 0.45 },
  sheetHeader: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 14 },
  sheetTitle: { fontFamily: Outfit.semibold, fontSize: 24, lineHeight: 31, color: HomeColors.ink },
  close: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center', backgroundColor: HomeColors.surface, ...softShadow },
});
