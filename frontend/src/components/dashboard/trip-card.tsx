import React from 'react';
import { homeText } from '@/utils/home-copy';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { ArrowRightIcon, MapPinIcon } from '@/components/icons';
import type { SavedTripItem } from '@/services/api-client';
import { buildSavedTripBudget } from '@/utils/home-data';

export function ActiveTripCard({ trip, onPress, language = 'en-IN' }: { trip: SavedTripItem; onPress: () => void; language?: string }) {
  const t = (text: string) => homeText(language, text);
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.card, pressed && styles.pressed]} accessibilityRole="button" accessibilityLabel={`Open saved plan for ${trip.destination}`}>
      <View style={styles.icon}><MapPinIcon size={22} color="#365637" /></View>
      <View style={styles.copy}>
        <Text style={styles.badge}>{t("SAVED PLAN")}</Text>
        <Text style={styles.title} numberOfLines={1}>{trip.destination}</Text>
        <Text style={styles.subtitle} numberOfLines={2}>{trip.duration}{trip.plan?.origin ? ` · ${homeText(language, t("From {city}"), { city: trip.plan.origin })}` : ''}</Text>
        <Text style={styles.budget}>{buildSavedTripBudget(trip, language)}</Text>
      </View>
      <ArrowRightIcon size={17} color="#345F42" />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E5E8DC', padding: 18, borderRadius: 22, flexDirection: 'row', gap: 14, alignItems: 'center' },
  pressed: { backgroundColor: '#F0F3E8' }, icon: { width: 50, height: 60, borderRadius: 18, backgroundColor: '#EAF0DF', justifyContent: 'center', alignItems: 'center' },
  copy: { flex: 1, gap: 5 }, badge: { color: '#7A8872', fontSize: 9, fontWeight: '700', letterSpacing: 1.3 },
  title: { fontSize: 19, fontWeight: '700', color: '#213D2A', letterSpacing: -0.3 },
  subtitle: { color: '#747F6D', fontSize: 12, lineHeight: 17 }, budget: { fontSize: 11, color: '#4F6948', marginTop: 2 },
});
