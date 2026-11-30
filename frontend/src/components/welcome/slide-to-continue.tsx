import React, { useMemo, useState } from 'react';
import { Animated, PanResponder, Platform, StyleSheet, Text, View, type ViewStyle } from 'react-native';
import { clampDrag, shouldUnlock } from '@/utils/welcome-slider';
import { Outfit } from '@/constants/home-theme';

const THUMB_WIDTH = 136;
const TRACK_PADDING = 6;
const TAP_SLOP = 6;
const useNativeDriver = Platform.OS !== 'web';
// Stops a browser from treating the drag as a page scroll or text selection.
const webThumb = Platform.select({ web: { touchAction: 'none', userSelect: 'none', cursor: 'grab' } }) as ViewStyle | undefined;

export function SlideToContinue({ onComplete }: { onComplete: () => void }) {
  const [trackWidth, setTrackWidth] = useState(0);
  const [offset] = useState(() => new Animated.Value(0));
  const travel = Math.max(0, trackWidth - THUMB_WIDTH - TRACK_PADDING * 2);

  const { complete, panHandlers } = useMemo(() => {
    const springBack = () => Animated.spring(offset, { toValue: 0, bounciness: 4, useNativeDriver }).start();
    const finish = () => {
      Animated.timing(offset, { toValue: travel, duration: 160, useNativeDriver }).start(() => {
        onComplete();
        // Return the thumb once the login sheet has covered it.
        Animated.timing(offset, { toValue: 0, duration: 0, delay: 350, useNativeDriver }).start();
      });
    };
    const responder = PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderMove: (_, gesture) => offset.setValue(clampDrag(gesture.dx, travel)),
      onPanResponderRelease: (_, gesture) => {
        const tapped = Math.abs(gesture.dx) < TAP_SLOP && Math.abs(gesture.dy) < TAP_SLOP;
        if (tapped || shouldUnlock(gesture.dx, travel, gesture.vx)) finish();
        else springBack();
      },
      onPanResponderTerminate: springBack,
    });
    return { complete: finish, panHandlers: responder.panHandlers };
  }, [offset, travel, onComplete]);

  const hintOpacity = offset.interpolate({
    inputRange: [0, Math.max(travel, 1) * 0.6],
    outputRange: [1, 0],
    extrapolate: 'clamp',
  });

  return (
    <View style={styles.track} onLayout={event => setTrackWidth(event.nativeEvent.layout.width)}>
      <Animated.View style={[styles.hint, { opacity: hintOpacity }]}>
        <Text style={styles.hintText} maxFontSizeMultiplier={1.2}>Slide  →</Text>
      </Animated.View>
      <Animated.View
        {...panHandlers}
        {...(Platform.OS === 'web' ? {
          tabIndex: 0 as const,
          onKeyDown: (event: { nativeEvent: { key: string }; preventDefault: () => void }) => {
            if (event.nativeEvent.key !== 'Enter' && event.nativeEvent.key !== ' ') return;
            event.preventDefault();
            complete();
          },
        } : {})}
        style={[styles.thumb, webThumb, { transform: [{ translateX: offset }] }]}
        accessible
        accessibilityRole="button"
        accessibilityLabel="Continue"
        accessibilityHint="Opens login with phone or email"
        accessibilityActions={[{ name: 'activate' }]}
        onAccessibilityAction={complete}
        onAccessibilityTap={complete}>
        <Text style={styles.thumbText} maxFontSizeMultiplier={1.2}>Continue</Text>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    height: 68,
    borderRadius: 34,
    padding: TRACK_PADDING,
    justifyContent: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.18)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255, 255, 255, 0.35)',
  },
  hint: { position: 'absolute', right: 26, pointerEvents: 'none' },
  hintText: { fontFamily: Outfit.medium, fontSize: 15, color: '#FFFFFF' },
  thumb: {
    width: THUMB_WIDTH,
    height: 54,
    borderRadius: 27,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#12132A',
  },
  thumbText: { fontFamily: Outfit.semibold, fontSize: 15, color: '#FFFFFF' },
});
