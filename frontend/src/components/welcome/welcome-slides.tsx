import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';
import { Image, type ImageContentPosition } from 'expo-image';
import { useReducedMotion } from 'react-native-reanimated';
import { CompassLogoIcon } from '@/components/icons';
import { photoTextShadow } from '@/components/auth/auth-theme';
import { DESTINATION_IMAGES } from '@/constants/destination-images';
import { nextSlide, slideAt } from '@/utils/welcome-slider';
import { Outfit } from '@/constants/home-theme';

const SLIDE_DURATION = 5000;

const SLIDES: { imageId: string; focus: ImageContentPosition; headline: string; subtitle: string }[] = [
  {
    imageId: 'osm_node_2013145760',
    focus: 'center',
    headline: 'India, at your\nown pace.',
    subtitle: 'Plan your next trip with Safar.',
  },
  {
    imageId: 'osm_node_289607576',
    focus: 'center',
    headline: 'Just say\nwhere to.',
    subtitle: 'Talk through your idea and shape a day-by-day plan.',
  },
  {
    imageId: 'osm_node_600348749',
    focus: 'bottom',
    headline: 'Start local,\nstart in Kerala.',
    subtitle: 'Places to plan around, from coast to waterfalls.',
  },
];

interface WelcomeSlidesProps {
  paused: boolean;
  topInset: number;
  bottomSpace: number;
}

export function WelcomeSlides({ paused, topInset, bottomSpace }: WelcomeSlidesProps) {
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const reduceMotion = useReducedMotion();
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [index, setIndex] = useState(0);
  const [dragging, setDragging] = useState(false);

  const goTo = useCallback((target: number) => {
    scrollRef.current?.scrollTo({ x: target * size.width, animated: !reduceMotion });
    setIndex(target);
  }, [size.width, reduceMotion]);

  useEffect(() => {
    if (paused || dragging || reduceMotion || !size.width) return;
    const timer = setTimeout(() => goTo(nextSlide(index, SLIDES.length)), SLIDE_DURATION);
    return () => clearTimeout(timer);
  }, [paused, dragging, reduceMotion, size.width, index, goTo]);

  const handleScroll = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    setIndex(slideAt(event.nativeEvent.contentOffset.x, size.width, SLIDES.length));
  };
  const compact = size.height > 0 && size.height < 700;

  return (
    <View
      style={StyleSheet.absoluteFill}
      onLayout={event => {
        const { width, height } = event.nativeEvent.layout;
        setSize({ width, height });
      }}>
      <ScrollView
        ref={scrollRef}
        horizontal
        pagingEnabled
        bounces={false}
        showsHorizontalScrollIndicator={false}
        scrollEventThrottle={16}
        onScroll={handleScroll}
        onScrollBeginDrag={() => setDragging(true)}
        onScrollEndDrag={() => setDragging(false)}>
        {SLIDES.map((slide, position) => {
          const photo = DESTINATION_IMAGES[slide.imageId];
          const hidden = position !== index;
          return (
            <View
              key={slide.imageId}
              style={size}
              accessibilityElementsHidden={hidden}
              importantForAccessibility={hidden ? 'no-hide-descendants' : 'auto'}
              aria-hidden={hidden}>
              <Image
                // Bundled assets are numeric module ids, which expo-image accepts.
                source={photo.source as number}
                style={StyleSheet.absoluteFill}
                contentFit="cover"
                contentPosition={slide.focus}
              />
              <View style={styles.scrim} />
              <View style={[styles.copy, { paddingBottom: bottomSpace }]}>
                <Text style={[styles.headline, compact && styles.headlineCompact]} maxFontSizeMultiplier={1.3}>
                  {slide.headline}
                </Text>
                <Text style={styles.subtitle} maxFontSizeMultiplier={1.4}>{slide.subtitle}</Text>
                <Pressable
                  style={styles.credit}
                  focusable={!hidden}
                  onPress={() => void Linking.openURL(photo.sourceUrl).catch(() => {})}
                  accessibilityRole="link"
                  accessibilityLabel={`Photo by ${photo.credit}, ${photo.license}. Open source`}>
                  <Text style={styles.creditText} numberOfLines={1}>Photo: {photo.credit} · {photo.license}</Text>
                </Pressable>
              </View>
            </View>
          );
        })}
      </ScrollView>

      <View style={[styles.top, { paddingTop: topInset + 12 }]}>
        <View style={styles.segments}>
          {SLIDES.map((slide, position) => (
            <Pressable
              key={slide.imageId}
              style={styles.segmentTarget}
              onPress={() => goTo(position)}
              accessibilityRole="button"
              accessibilityState={{ selected: position === index }}
              accessibilityLabel={`Show photo ${position + 1} of ${SLIDES.length}`}>
              <View style={[styles.segment, position === index && styles.segmentActive]} />
            </Pressable>
          ))}
        </View>
        <View style={styles.brandRow}>
          <View style={styles.logo} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" aria-hidden>
            <CompassLogoIcon size={26} />
          </View>
          <Text style={styles.brand} accessibilityRole="header" maxFontSizeMultiplier={1.2}>Safar</Text>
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
      'linear-gradient(180deg, rgba(8, 10, 28, 0.6) 0%, rgba(8, 10, 28, 0.12) 26%, rgba(8, 10, 28, 0.08) 44%, rgba(8, 10, 28, 0.68) 70%, rgba(8, 10, 28, 0.92) 100%)',
  },
  top: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    paddingHorizontal: 24,
    pointerEvents: 'box-none',
  },
  segments: { flexDirection: 'row', gap: 6 },
  segmentTarget: { flex: 1, height: 20, justifyContent: 'center' },
  segment: { height: 3, borderRadius: 2, backgroundColor: 'rgba(255, 255, 255, 0.4)' },
  segmentActive: { backgroundColor: '#FFFFFF' },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 10, pointerEvents: 'none' },
  // A light ring keeps the dark green compass readable over dark parts of a photo.
  logo: { padding: 2, borderRadius: 15, backgroundColor: '#FFFFFF' },
  brand: { fontFamily: Outfit.bold, fontSize: 22, color: '#FFFFFF', ...photoTextShadow },
  copy: { flex: 1, justifyContent: 'flex-end', paddingHorizontal: 24 },
  headline: { fontFamily: Outfit.bold, fontSize: 44, lineHeight: 48, color: '#FFFFFF', ...photoTextShadow },
  headlineCompact: { fontSize: 34, lineHeight: 38 },
  subtitle: { fontFamily: Outfit.regular, marginTop: 12, fontSize: 16, lineHeight: 23, color: 'rgba(255, 255, 255, 0.9)', ...photoTextShadow },
  credit: { alignSelf: 'flex-start', maxWidth: '100%', paddingVertical: 8, marginTop: 4 },
  creditText: { fontFamily: Outfit.regular, fontSize: 10, color: 'rgba(255, 255, 255, 0.65)' },
});
