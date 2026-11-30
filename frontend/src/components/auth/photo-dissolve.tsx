import React, { useEffect, useState } from 'react';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { useReducedMotion } from 'react-native-reanimated';
import { photoTextShadow } from '@/components/auth/auth-theme';
import { DESTINATION_IMAGES } from '@/constants/destination-images';
import { nextSlide } from '@/utils/welcome-slider';
import { Outfit } from '@/constants/home-theme';

const HOLD_DURATION = 4200;
const DISSOLVE_DURATION = 1200;

// Landscape photos, so the wide header crops and enlarges them as little as possible.
const PHOTOS = [
  { imageId: 'osm_node_312999730', place: 'Kovalam Beach' },
  { imageId: 'osm_node_582568263', place: 'Vazhachal Falls' },
  { imageId: 'osm_node_1124400517', place: 'Nattika Beach' },
  { imageId: 'osm_node_2013145764', place: 'Charpa Falls' },
  { imageId: 'osm_node_2013145760', place: 'Athirappalli Falls' },
];

interface PhotoDissolveProps {
  paused: boolean;
  /** Space to keep clear above the bottom edge, where the page content overlaps the photo. */
  bottomInset: number;
  title?: string;
}

export function PhotoDissolve({ paused, bottomInset, title }: PhotoDissolveProps) {
  const reduceMotion = useReducedMotion();
  const [index, setIndex] = useState(0);
  const [hasChanged, setHasChanged] = useState(false);
  // The first photo arrives with the screen; fading it in too would make a second, late transition.
  if (index !== 0 && !hasChanged) setHasChanged(true);
  const { imageId, place } = PHOTOS[index];
  const photo = DESTINATION_IMAGES[imageId];

  useEffect(() => {
    if (paused || reduceMotion) return;
    const timer = setTimeout(() => setIndex(nextSlide(index, PHOTOS.length)), HOLD_DURATION + DISSOLVE_DURATION);
    return () => clearTimeout(timer);
  }, [paused, reduceMotion, index]);

  return (
    <View style={StyleSheet.absoluteFill}>
      {/* One image view: changing its source cross-dissolves from the old photo to the new one. */}
      <Image
        source={photo.source as number}
        style={StyleSheet.absoluteFill}
        contentFit="cover"
        transition={{ duration: reduceMotion || !hasChanged ? 0 : DISSOLVE_DURATION, effect: 'cross-dissolve' }}
        accessibilityLabel={`Photo of ${place}, Kerala`}
      />
      <View style={styles.scrim} />
      <View style={[styles.copy, { paddingBottom: bottomInset }]}>
        {!!title && (
          <Text style={styles.title} accessibilityRole="header" maxFontSizeMultiplier={1.2}>{title}</Text>
        )}
        <View style={styles.meta}>
          <Pressable
            style={styles.caption}
            onPress={() => void Linking.openURL(photo.sourceUrl).catch(() => {})}
            accessibilityRole="link"
            accessibilityLabel={`${place}. Photo by ${photo.credit}, ${photo.license}. Open source`}>
            <Text style={styles.place} numberOfLines={1}>{place}</Text>
            <Text style={styles.credit} numberOfLines={1}>{photo.credit} · {photo.license}</Text>
          </Pressable>
          <View style={styles.dots}>
            {PHOTOS.map((item, position) => (
              <Pressable
                key={item.imageId}
                style={styles.dotTarget}
                onPress={() => setIndex(position)}
                accessibilityRole="button"
                accessibilityState={{ selected: position === index }}
                accessibilityLabel={`Show ${item.place}`}>
                <View style={[styles.dot, position === index && styles.dotActive]} />
              </Pressable>
            ))}
          </View>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  scrim: {
    ...StyleSheet.absoluteFill,
    pointerEvents: 'none',
    backgroundImage:
      'linear-gradient(180deg, rgba(8, 10, 28, 0.5) 0%, rgba(8, 10, 28, 0.05) 32%, rgba(8, 10, 28, 0.3) 58%, rgba(8, 10, 28, 0.85) 100%)',
  },
  copy: { flex: 1, justifyContent: 'flex-end', paddingHorizontal: 24 },
  title: { fontFamily: Outfit.semibold, fontSize: 30, lineHeight: 35, color: '#FFFFFF', ...photoTextShadow },
  meta: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  caption: { flexShrink: 1, minHeight: 36, justifyContent: 'center' },
  place: { fontFamily: Outfit.semibold, fontSize: 12.5, color: '#FFFFFF', ...photoTextShadow },
  credit: { fontFamily: Outfit.regular, fontSize: 9.5, color: 'rgba(255, 255, 255, 0.7)' },
  dots: { flexDirection: 'row', alignItems: 'center' },
  dotTarget: { height: 36, paddingHorizontal: 3, justifyContent: 'center' },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: 'rgba(255, 255, 255, 0.45)' },
  dotActive: { width: 18, backgroundColor: '#FFFFFF' },
});
