import React from 'react';
import { Pressable, StyleSheet } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { AppIcon } from '@/components/ui/app-icon';
import { HomeColors } from '@/constants/home-theme';

export const VOICE_BUTTON_SIZE = 62;

/** The round voice button that floats above the navbar. */
export function VoiceButton({ bottom, onPress }: { bottom: number; onPress: () => void }) {
  const scale = useSharedValue(1);
  const animatedStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.get() }] }));
  return (
    <Animated.View style={[styles.position, { bottom }, animatedStyle]}>
      <Pressable
        style={styles.button}
        onPress={onPress}
        onPressIn={() => scale.set(withTiming(0.9, { duration: 80 }))}
        onPressOut={() => scale.set(withSpring(1, { damping: 9, stiffness: 220 }))}
        accessibilityRole="button"
        accessibilityLabel="Plan a trip">
        <AppIcon name="mic" size={30} color="#FFFFFF" />
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  position: { position: 'absolute', right: 20 },
  button: {
    width: VOICE_BUTTON_SIZE,
    height: VOICE_BUTTON_SIZE,
    borderRadius: VOICE_BUTTON_SIZE / 2,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: HomeColors.ink,
    borderWidth: 3,
    borderColor: '#FFFFFF',
    boxShadow: '0px 8px 22px rgba(18, 19, 42, 0.32)',
  },
});
