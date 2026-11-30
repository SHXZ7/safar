import React, { useCallback, useEffect, useState } from 'react';
import { Animated, BackHandler, Keyboard, Platform, Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect } from 'expo-router';
import { KeyboardFollow, SheetSkirt } from '@/components/ui/keyboard-follow';
import { HomeColors } from '@/constants/home-theme';

const useNativeDriver = Platform.OS !== 'web';
const DRAWER_WIDTH = 332;

interface OverlayPanelProps {
  visible: boolean;
  onClose: () => void;
  side: 'bottom' | 'left';
  closeLabel: string;
  followKeyboard?: boolean;
  /** Stays in view below the scrolling content of a bottom sheet. */
  footer?: React.ReactNode;
  children: React.ReactNode;
}

/** A sheet or side menu drawn inside the screen, so opening another screen from it stays simple. */
export function OverlayPanel({ visible, onClose, side, closeLabel, followKeyboard, footer, children }: OverlayPanelProps) {
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const reduceMotion = useReducedMotion();
  const [progress] = useState(() => new Animated.Value(0));
  const [mounted, setMounted] = useState(visible);

  // Stay mounted after `visible` turns false so the closing animation can play.
  if (visible && !mounted) setMounted(true);

  useEffect(() => {
    const animation = Animated.timing(progress, {
      toValue: visible ? 1 : 0, duration: reduceMotion ? 0 : 240, useNativeDriver,
    });
    animation.start(({ finished }) => {
      if (finished && !visible) setMounted(false);
    });
    return () => animation.stop();
  }, [visible, progress, reduceMotion]);

  const close = useCallback(() => {
    Keyboard.dismiss();
    onClose();
  }, [onClose]);

  // Android back closes the panel, but only while this screen is in front.
  useFocusEffect(useCallback(() => {
    if (!visible) return;
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      close();
      return true;
    });
    return () => subscription.remove();
  }, [visible, close]));

  if (!mounted) return null;

  const drawer = side === 'left';
  const drawerWidth = Math.min(DRAWER_WIDTH, width * 0.86);
  const offset = progress.interpolate({ inputRange: [0, 1], outputRange: [drawer ? -drawerWidth : height, 0] });
  const content = (
    <ScrollView
      bounces={false}
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={[
        drawer ? { paddingTop: insets.top + 14, paddingHorizontal: 20 } : styles.sheetContent,
        { paddingBottom: footer ? 16 : Math.max(insets.bottom, 16) + 8 },
      ]}>
      {children}
    </ScrollView>
  );
  const panel = drawer ? (
    <Animated.View style={[styles.drawer, { width: drawerWidth, transform: [{ translateX: offset }] }]}>
      {content}
    </Animated.View>
  ) : (
    <Animated.View style={[styles.slide, { transform: [{ translateY: offset }] }]}>
      <View style={[styles.sheet, { maxHeight: height - insets.top - 8 }]}>
        <View style={styles.grabber} />
        {content}
        {footer && <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 16) + 4 }]}>{footer}</View>}
      </View>
      {followKeyboard && <SheetSkirt />}
    </Animated.View>
  );

  return (
    <View style={[styles.overlay, drawer ? styles.overlayDrawer : styles.overlaySheet]} accessibilityViewIsModal>
      <Animated.View style={[styles.backdrop, { opacity: progress }]}>
        <Pressable style={StyleSheet.absoluteFill} onPress={close} accessibilityRole="button" accessibilityLabel={closeLabel} />
      </Animated.View>
      {followKeyboard ? <KeyboardFollow>{panel}</KeyboardFollow> : panel}
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: { ...StyleSheet.absoluteFill, zIndex: 20 },
  overlaySheet: { justifyContent: 'flex-end' },
  overlayDrawer: { flexDirection: 'row' },
  backdrop: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(14, 18, 34, 0.42)' },
  slide: { pointerEvents: 'box-none' },
  sheet: {
    width: '100%',
    maxWidth: 620,
    alignSelf: 'center',
    backgroundColor: HomeColors.background,
    borderTopLeftRadius: 34,
    borderTopRightRadius: 34,
    overflow: 'hidden',
  },
  grabber: { alignSelf: 'center', width: 42, height: 4, borderRadius: 2, marginTop: 12, marginBottom: 14, backgroundColor: '#CBD1D9' },
  sheetContent: { paddingHorizontal: 24 },
  footer: { paddingHorizontal: 24, paddingTop: 12, borderTopWidth: 1, borderTopColor: HomeColors.line },
  drawer: {
    height: '100%',
    backgroundColor: HomeColors.background,
    borderTopRightRadius: 34,
    borderBottomRightRadius: 34,
    overflow: 'hidden',
  },
});
