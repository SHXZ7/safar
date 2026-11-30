import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedKeyboard, useAnimatedStyle } from 'react-native-reanimated';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useIsFocused } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { keyboardLift } from '@/utils/keyboard-lift';
import { AuthColors } from './auth-theme';
import { NavBar } from './nav-bar';
import { PhotoDissolve } from './photo-dissolve';
import { Outfit } from '@/constants/home-theme';

/** How far the form panel slides up over the bottom of the photos. */
const PANEL_OVERLAP = 28;
const PANEL_PADDING_BOTTOM = 10;
/** Smallest photo area below the status bar: room for the back button, title and caption. */
const MIN_PHOTO_HEIGHT = 206;

interface PhotoAuthLayoutProps {
  backLabel: string;
  title: string;
  subtitle: React.ReactNode;
  children: React.ReactNode;
  footer?: React.ReactNode;
}

/** Photos fill the top, the form sits at the bottom, and the whole page rides up with the keyboard. */
export function PhotoAuthLayout({ backLabel, title, subtitle, children, footer }: PhotoAuthLayoutProps) {
  const insets = useSafeAreaInsets();
  const isFocused = useIsFocused();
  const [photoHeight, setPhotoHeight] = useState(0);
  const [footerHeight, setFooterHeight] = useState(0);

  // Reports the keyboard's height on every frame, so the page moves with it instead of after it.
  // Reanimated marks this hook as deprecated; its replacement needs an extra native library.
  const keyboard = useAnimatedKeyboard({ isStatusBarTranslucentAndroid: true, isNavigationBarTranslucentAndroid: true });
  const spareBelow = footerHeight + PANEL_PADDING_BOTTOM + insets.bottom;
  const maxLift = photoHeight - PANEL_OVERLAP - insets.top;
  const lift = useAnimatedStyle(() => ({
    transform: [{ translateY: -keyboardLift(keyboard.height.value, spareBelow, maxLift) }],
  }));

  return (
    <SafeAreaView style={styles.safeArea} edges={['left', 'right', 'bottom']}>
      {isFocused && <StatusBar style="light" />}
      <Animated.View style={[styles.fill, lift]}>
        <ScrollView
          contentContainerStyle={styles.scroll}
          showsVerticalScrollIndicator={false}
          bounces={false}
          keyboardShouldPersistTaps="handled">
          <View
            style={[styles.photo, { minHeight: insets.top + MIN_PHOTO_HEIGHT }]}
            onLayout={event => setPhotoHeight(event.nativeEvent.layout.height)}>
            <PhotoDissolve paused={!isFocused} bottomInset={PANEL_OVERLAP} title={title} />
            <View style={[styles.photoNav, { top: insets.top + 10 }]}>
              <NavBar backLabel={backLabel} onPhoto />
            </View>
          </View>
          <View style={styles.panel}>
            <Text style={styles.subtitle}>{subtitle}</Text>
            <View style={styles.body}>{children}</View>
            {footer && (
              <View style={styles.footer} onLayout={event => setFooterHeight(event.nativeEvent.layout.height)}>
                {footer}
              </View>
            )}
          </View>
        </ScrollView>
      </Animated.View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: AuthColors.background },
  fill: { flex: 1 },
  scroll: { flexGrow: 1 },
  // Takes whatever height the form leaves free.
  photo: { flexGrow: 1, width: '100%', overflow: 'hidden', backgroundColor: AuthColors.ink },
  photoNav: { position: 'absolute', left: 24, right: 24, maxWidth: 432, marginHorizontal: 'auto' },
  panel: {
    width: '100%',
    maxWidth: 480,
    alignSelf: 'center',
    marginTop: -PANEL_OVERLAP,
    paddingHorizontal: 24,
    paddingTop: 20,
    paddingBottom: PANEL_PADDING_BOTTOM,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    backgroundColor: AuthColors.background,
  },
  subtitle: { fontFamily: Outfit.regular, fontSize: 15, lineHeight: 22, color: AuthColors.muted },
  body: { marginTop: 16, gap: 12 },
  footer: { alignItems: 'center', paddingTop: 4 },
});
