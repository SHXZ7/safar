// Keyboard handling for sheets that sit over a photo or a dimmed screen.
import React, { useState } from 'react';
import { Platform, StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, { useAnimatedKeyboard, useAnimatedStyle } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { HomeColors } from '@/constants/home-theme';
import { keyboardLift } from '@/utils/keyboard-lift';

/** Moves a bottom sheet with the keyboard, frame by frame, without resizing it. */
export function KeyboardFollow({ children }: { children: React.ReactNode }) {
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const [panelHeight, setPanelHeight] = useState(0);
  // Reanimated marks this hook as deprecated; its replacement needs an extra native library.
  const keyboard = useAnimatedKeyboard({ isStatusBarTranslucentAndroid: true, isNavigationBarTranslucentAndroid: true });
  const spareBelow = insets.bottom;
  const maxLift = height - insets.top - panelHeight;
  const lift = useAnimatedStyle(() => ({
    transform: [{ translateY: -keyboardLift(keyboard.height.value, spareBelow, maxLift) }],
  }));
  return (
    <Animated.View style={[styles.follow, lift]} onLayout={event => setPanelHeight(event.nativeEvent.layout.height)}>
      {children}
    </Animated.View>
  );
}

/**
 * Carries a sheet's colour on below it. An iPhone keyboard can be taller than its keys (the number
 * pad floats its Go button in clear space), and whatever is behind the sheet would show through.
 * Place it right after the sheet, in a view that moves with the sheet and does not clip.
 * Browsers place the keyboard themselves, and there the extra height lets focus scroll the screen away.
 */
export function SheetSkirt({ maxWidth = 620 }: { maxWidth?: number }) {
  const { height } = useWindowDimensions();
  if (Platform.OS === 'web') return null;
  return (
    <View style={styles.skirtRow}>
      <View style={[styles.skirt, { height, maxWidth }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  follow: { pointerEvents: 'box-none' },
  skirtRow: { position: 'absolute', top: '100%', left: 0, right: 0, alignItems: 'center' },
  // Overlaps the sheet by a point so no hairline shows between them.
  skirt: { width: '100%', marginTop: -1, backgroundColor: HomeColors.background },
});
