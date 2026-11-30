import React from 'react';
import { Pressable, StyleSheet, Text, View, type GestureResponderEvent } from 'react-native';
import { AppIcon, type IconName } from '@/components/ui/app-icon';
import { HomeColors, Outfit, softShadow } from '@/constants/home-theme';

export function RoundButton({ icon, label, onPress, dot, flat }:
  { icon: IconName; label: string; onPress: () => void; dot?: boolean; flat?: boolean }) {
  return (
    <Pressable
      style={({ pressed }) => [styles.round, !flat && softShadow, pressed && styles.pressed]}
      onPress={onPress}
      hitSlop={4}
      accessibilityRole="button"
      accessibilityLabel={label}>
      <AppIcon name={icon} size={22} color={HomeColors.ink} />
      {dot && <View style={styles.dot} />}
    </Pressable>
  );
}

export function StateCard({ title, text, action, onAction, warn }:
  { title: string; text?: string; action?: string; onAction?: (event: GestureResponderEvent) => void; warn?: boolean }) {
  return (
    <View style={[styles.card, warn && styles.warn]} accessibilityLiveRegion="polite">
      <Text style={styles.cardTitle}>{title}</Text>
      {!!text && <Text style={styles.cardText}>{text}</Text>}
      {!!action && (
        <Pressable style={styles.action} onPress={onAction} accessibilityRole="button">
          <Text style={styles.link}>{action}</Text>
        </Pressable>
      )}
    </View>
  );
}

export const textStyles = StyleSheet.create({
  eyebrow: { fontFamily: Outfit.semibold, fontSize: 10.5, letterSpacing: 1.5, color: HomeColors.muted },
  sectionTitle: { fontFamily: Outfit.semibold, fontSize: 20, lineHeight: 26, color: HomeColors.ink, marginTop: 2 },
  muted: { fontFamily: Outfit.regular, fontSize: 13.5, lineHeight: 19, color: HomeColors.muted },
  link: { fontFamily: Outfit.semibold, fontSize: 14, color: HomeColors.blue },
});

const styles = StyleSheet.create({
  round: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center', backgroundColor: HomeColors.surface },
  pressed: { opacity: 0.7 },
  dot: { position: 'absolute', top: -1, right: -1, width: 9, height: 9, borderRadius: 5, backgroundColor: HomeColors.alert },
  card: { padding: 20, borderRadius: 25, backgroundColor: HomeColors.surface, ...softShadow },
  warn: { backgroundColor: '#FFF3E9' },
  cardTitle: { fontFamily: Outfit.semibold, fontSize: 18, lineHeight: 24, color: HomeColors.ink },
  cardText: { ...textStyles.muted, marginTop: 6 },
  action: { alignSelf: 'flex-start', minHeight: 40, justifyContent: 'center', marginTop: 4 },
  link: textStyles.link,
});
