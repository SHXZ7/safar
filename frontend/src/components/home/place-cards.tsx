import React from 'react';
import { Pressable, StyleSheet, Text, View, type GestureResponderEvent } from 'react-native';
import { Image } from 'expo-image';
import { AppIcon } from '@/components/ui/app-icon';
import { placePhoto } from '@/components/home/place-photo';
import { HomeColors, Outfit } from '@/constants/home-theme';
import { categoryName, formatVisitTime } from '@/utils/home-cards';
import { homeText } from '@/utils/home-copy';
import type { HomeDestination, PlacePhoto } from '@/utils/home-data';

function Photo({ imageId, remote, scrim }: { imageId: string | null; remote?: PlacePhoto; scrim: 'bottom' | 'side' }) {
  const photo = placePhoto(imageId, remote);
  return (
    <>
      {!photo && <View style={styles.noPhoto}><AppIcon name="landscape" size={scrim === 'bottom' ? 74 : 44} color="rgba(255, 255, 255, 0.45)" /></View>}
      {/* The key makes a recycled card load its new picture instead of keeping the old one. */}
      {photo && <Image key={imageId} source={photo.source} style={StyleSheet.absoluteFill} contentFit="cover" transition={150} />}
      <View style={[styles.scrim, scrim === 'bottom' ? styles.scrimBottom : styles.scrimSide]} />
    </>
  );
}

export function PlaceCard({ place, saved, onPress, onToggleSaved, language }: {
  place: HomeDestination; saved: boolean; onPress: () => void; onToggleSaved: () => void; language: string;
}) {
  const t = (text: string, values?: Record<string, string>) => homeText(language, text, values);
  return (
    <View style={styles.card}>
      <Pressable
        style={({ pressed }) => [StyleSheet.absoluteFill, pressed && styles.pressed]}
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={`Explore ${place.name}, ${place.area}`}>
        <Photo imageId={place.id} remote={place.photo} scrim="bottom" />
        <View style={styles.pill}>
          <AppIcon name={place.visitMinutes ? 'clock' : 'landscape'} size={17} color="#FFC531" filled />
          <Text style={styles.pillText}>{place.visitMinutes ? formatVisitTime(place.visitMinutes) : t(categoryName(place.category))}</Text>
        </View>
        <View style={styles.info}>
          <View style={styles.where}>
            <AppIcon name="pin" size={17} color="#FFFFFF" />
            <Text style={styles.area} numberOfLines={1}>{place.area}{place.distanceKm === undefined ? '' : ` · ${place.distanceKm} km`}</Text>
          </View>
          <Text style={styles.name} numberOfLines={2}>{place.name}</Text>
        </View>
        <View style={styles.go}><AppIcon name="arrow" size={24} color={HomeColors.ink} /></View>
      </Pressable>
      {/* Beside the card's button rather than inside it, so each can be pressed on its own. */}
      <Pressable
        style={[styles.heart, saved && styles.heartSaved]}
        onPress={onToggleSaved}
        accessibilityRole="button"
        accessibilityState={{ selected: saved }}
        accessibilityLabel={t(saved ? 'Remove {name} from saved places' : 'Save {name}', { name: place.name })}>
        <AppIcon name="heart" size={21} color={saved ? '#E5364B' : '#FFFFFF'} filled />
      </Pressable>
    </View>
  );
}

export function PhotoRowCard({ imageId, photo, eyebrow, title, lines, onPress, accessibilityLabel }: {
  imageId: string | null; photo?: PlacePhoto; eyebrow: string; title: string; lines: string[];
  onPress: (event: GestureResponderEvent) => void; accessibilityLabel: string;
}) {
  return (
    <Pressable
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}>
      <Photo imageId={imageId} remote={photo} scrim="side" />
      <View style={styles.rowCopy}>
        <Text style={styles.rowEyebrow}>{eyebrow}</Text>
        <Text style={styles.rowTitle} numberOfLines={1}>{title}</Text>
        {lines.map(line => <Text key={line} style={styles.rowLine} numberOfLines={2}>{line}</Text>)}
      </View>
      <View style={styles.rowGo}><AppIcon name="arrow" size={20} color={HomeColors.ink} /></View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { height: 293, borderRadius: 25, overflow: 'hidden', backgroundColor: '#8AA3B5' },
  pressed: { opacity: 0.92 },
  noPhoto: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center', backgroundImage: 'linear-gradient(150deg, #5C8F86 0%, #2F5E73 55%, #26365C 100%)' },
  scrim: { ...StyleSheet.absoluteFill, pointerEvents: 'none' },
  scrimBottom: { backgroundImage: 'linear-gradient(180deg, rgba(0, 0, 0, 0.05) 0%, rgba(0, 0, 0, 0) 50%, rgba(0, 0, 0, 0.62) 100%)' },
  scrimSide: { backgroundImage: 'linear-gradient(90deg, rgba(0, 0, 0, 0.7) 0%, rgba(0, 0, 0, 0.42) 60%, rgba(0, 0, 0, 0.1) 100%)' },
  pill: {
    position: 'absolute',
    left: 16,
    top: 19,
    minHeight: 36,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingLeft: 11,
    paddingRight: 15,
    borderRadius: 20,
    backgroundColor: 'rgba(35, 48, 54, 0.52)',
  },
  pillText: { fontFamily: Outfit.medium, fontSize: 15.5, color: '#FFFFFF' },
  heart: {
    position: 'absolute',
    right: 16,
    top: 17,
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(35, 48, 54, 0.36)',
  },
  heartSaved: { backgroundColor: '#FFFFFF' },
  info: { position: 'absolute', left: 16, right: 82, bottom: 17 },
  where: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  area: { flexShrink: 1, fontFamily: Outfit.regular, fontSize: 15.5, color: '#FFFFFF' },
  name: { marginTop: 3, fontFamily: Outfit.semibold, fontSize: 24, lineHeight: 29, color: '#FFFFFF' },
  go: {
    position: 'absolute',
    right: 17,
    bottom: 19,
    width: 50,
    height: 50,
    borderRadius: 25,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
  },
  row: { minHeight: 145, borderRadius: 25, overflow: 'hidden', flexDirection: 'row', alignItems: 'flex-end', backgroundColor: '#315B46' },
  rowCopy: { flex: 1, padding: 16, paddingRight: 8 },
  rowEyebrow: { fontFamily: Outfit.medium, fontSize: 12.5, color: '#FFFFFF' },
  rowTitle: { fontFamily: Outfit.semibold, fontSize: 20, lineHeight: 26, color: '#FFFFFF' },
  rowLine: { fontFamily: Outfit.regular, fontSize: 12, lineHeight: 17, color: 'rgba(255, 255, 255, 0.92)' },
  rowGo: { width: 42, height: 42, margin: 14, borderRadius: 21, alignItems: 'center', justifyContent: 'center', backgroundColor: '#FFFFFF' },
});
