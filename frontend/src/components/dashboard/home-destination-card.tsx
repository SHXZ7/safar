import React from 'react';
import { homeText } from '@/utils/home-copy';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { ArrowRightIcon } from '@/components/icons';
import { DESTINATION_IMAGES } from '@/constants/destination-images';
import type { HomeDestination } from '@/utils/home-data';

export function HomeDestinationCard({ place, reason, onPress, language = 'en-IN' }: {
  place: HomeDestination; reason: string; onPress: () => void; language?: string;
}) {
  const t = (text: string) => homeText(language, text);
  const photo = DESTINATION_IMAGES[place.id];
  const category = place.category === 'waterfall' ? t("WATER & WILDERNESS")
    : place.category === 'beach' ? t("BY THE SEA") : t("LOCAL DISCOVERIES");
  return (
    <Pressable style={({ pressed }) => [styles.card, pressed && styles.pressed]}
      onPress={onPress} accessibilityRole="button" accessibilityLabel={`Explore ${place.name}, ${place.area}`}>
      <View style={styles.photo}>
        {photo && <Image source={photo.source} style={StyleSheet.absoluteFill} resizeMode="cover" />}
        <View style={styles.category}><Text style={styles.categoryText}>{category}</Text></View>
        <View style={styles.arrow}><ArrowRightIcon size={16} color="#183F30" /></View>
      </View>
      <View style={styles.details}>
        <Text style={styles.area}>{place.area.toUpperCase()} · KERALA</Text>
        <Text style={styles.name} numberOfLines={2}>{place.name}</Text>
        <Text style={styles.reason} numberOfLines={2}>{reason}</Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { width: 250, backgroundColor: '#FFFFFF', borderRadius: 22, overflow: 'hidden', borderWidth: 1, borderColor: '#ECECE3' },
  pressed: { opacity: 0.9, transform: [{ scale: 0.985 }] },
  photo: { height: 172, backgroundColor: '#DCE7D5', overflow: 'hidden' },
  category: { position: 'absolute', left: 13, top: 13, backgroundColor: '#FFFDF3', borderRadius: 20, paddingHorizontal: 10, paddingVertical: 6 },
  categoryText: { color: '#234732', fontSize: 9, fontWeight: '800', letterSpacing: 0.7 },
  arrow: { position: 'absolute', bottom: 12, right: 12, width: 34, height: 34, borderRadius: 17, backgroundColor: '#FAF9EE', alignItems: 'center', justifyContent: 'center' },
  details: { padding: 16, gap: 6 },
  area: { color: '#787F73', fontSize: 9, fontWeight: '700', letterSpacing: 1 },
  name: { color: '#192B20', fontSize: 19, lineHeight: 24, fontWeight: '700', minHeight: 48, letterSpacing: -0.4 },
  reason: { color: '#53714D', fontSize: 12, lineHeight: 17, minHeight: 34 },
});
