import React, { useCallback, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useIsFocused } from 'expo-router';
import { StatusBar } from 'expo-status-bar';

import { LoginSheet } from '@/components/welcome/login-sheet';
import { SlideToContinue } from '@/components/welcome/slide-to-continue';
import { WelcomeSlides } from '@/components/welcome/welcome-slides';

export default function WelcomeScreen() {
  const insets = useSafeAreaInsets();
  const isFocused = useIsFocused();
  const [isLoginOpen, setIsLoginOpen] = useState(false);
  const openLogin = useCallback(() => setIsLoginOpen(true), []);
  const closeLogin = useCallback(() => setIsLoginOpen(false), []);
  const sliderBottom = Math.max(insets.bottom, 16) + 8;

  return (
    <View style={styles.screen}>
      {/* Light icons over the photo; the app default returns when another screen is in front. */}
      {isFocused && <StatusBar style={isLoginOpen ? 'auto' : 'light'} />}
      <View
        style={styles.screen}
        accessibilityElementsHidden={isLoginOpen}
        importantForAccessibility={isLoginOpen ? 'no-hide-descendants' : 'auto'}
        aria-hidden={isLoginOpen}>
        <WelcomeSlides
          paused={isLoginOpen || !isFocused}
          topInset={insets.top}
          bottomSpace={sliderBottom + 78}
        />
        <View style={[styles.slider, { bottom: sliderBottom }]}>
          <SlideToContinue onComplete={openLogin} />
        </View>
      </View>
      <LoginSheet visible={isLoginOpen} onClose={closeLogin} />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#0B0D1C' },
  slider: { position: 'absolute', left: 20, right: 20, maxWidth: 480, marginHorizontal: 'auto' },
});
