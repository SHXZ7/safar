import React, { useEffect } from 'react';
import { StyleSheet, useWindowDimensions } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import { HomeColors } from '@/constants/home-theme';

export function CircularVoiceReveal({ children }: { children: React.ReactNode }) {
  const { width, height } = useWindowDimensions();
  const params = useLocalSearchParams<{ revealX?: string; revealY?: string }>();
  const reduceMotion = useReducedMotion();
  const progress = useSharedValue(reduceMotion ? 1 : 0);
  const rawX = Number(params.revealX);
  const rawY = Number(params.revealY);
  const x = Number.isFinite(rawX) ? Math.max(0, Math.min(width, rawX)) : width / 2;
  const y = Number.isFinite(rawY) ? Math.max(0, Math.min(height, rawY)) : height / 2;
  const radius = Math.hypot(Math.max(x, width - x), Math.max(y, height - y));

  useEffect(() => {
    progress.set(withTiming(1, { duration: reduceMotion ? 0 : 460, easing: Easing.out(Easing.cubic) }));
  }, [progress, reduceMotion]);

  const clipStyle = useAnimatedStyle(() => {
    // Once revealed, use the viewport directly. Keeping the offset circle alive
    // can move content when the keyboard or window changes the viewport size.
    if (progress.get() >= 1) {
      return { width: '100%' as const, height: '100%' as const, borderRadius: 0, left: 0, top: 0 };
    }
    const r = radius * progress.get();
    return { width: r * 2, height: r * 2, borderRadius: r, left: x - r, top: y - r };
  });
  const contentStyle = useAnimatedStyle(() => progress.get() >= 1 ? { left: 0, top: 0 } : {
    left: radius * progress.get() - x,
    top: radius * progress.get() - y,
  });

  return (
    <SafeAreaProvider style={styles.root}>
      <Animated.View style={[styles.clip, clipStyle]}>
        <Animated.View style={[styles.content, { width, height }, contentStyle]}>
          {children}
        </Animated.View>
      </Animated.View>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: 'transparent', overflow: 'hidden' },
  clip: { position: 'absolute', overflow: 'hidden', backgroundColor: HomeColors.background },
  content: { position: 'absolute' },
});
