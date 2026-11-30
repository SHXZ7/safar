import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { AppIcon } from '@/components/ui/app-icon';
import { HomeColors, Outfit, softShadow } from '@/constants/home-theme';
import { homeText } from '@/utils/home-copy';

export function Pagination({ page, totalPages, language, onChange }:
  { page: number; totalPages: number; language: string; onChange: (page: number) => void }) {
  const t = (text: string, values?: Record<string, string>) => homeText(language, text, values);
  if (totalPages <= 1) return null;
  const button = (label: string, next: number, disabled: boolean, forward: boolean) => (
    <Pressable
      style={({ pressed }) => [styles.button, forward && styles.forward, disabled && styles.disabled, pressed && styles.pressed]}
      onPress={() => onChange(next)}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      accessibilityLabel={label}>
      <View style={!forward && styles.flip}><AppIcon name="chevron" size={22} color={forward ? '#FFFFFF' : HomeColors.ink} /></View>
    </Pressable>
  );
  return (
    <View style={styles.row}>
      {button('Previous page', page - 1, page <= 1, false)}
      <Text style={styles.label} accessibilityLiveRegion="polite">{t('Page {page} of {total}', { page: String(page), total: String(totalPages) })}</Text>
      {button('Next page', page + 1, page >= totalPages, true)}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, paddingVertical: 6 },
  button: { width: 52, height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center', backgroundColor: HomeColors.surface, ...softShadow },
  forward: { backgroundColor: HomeColors.ink },
  flip: { transform: [{ rotate: '180deg' }] },
  label: { flex: 1, textAlign: 'center', fontFamily: Outfit.medium, fontSize: 15, color: HomeColors.ink },
  disabled: { opacity: 0.35 },
  pressed: { opacity: 0.75 },
});
