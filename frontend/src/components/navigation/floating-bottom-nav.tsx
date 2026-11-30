import React from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { router } from 'expo-router';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { AppIcon, type IconName } from '@/components/ui/app-icon';
import { HomeColors, Outfit } from '@/constants/home-theme';

/** Chat has no tab of its own, so its screen highlights nothing. */
export type NavTabKey = 'home' | 'trips' | 'agents' | 'chat' | 'profile';

const PADDING_TOP = 16;
const TAB_HEIGHT = 52;
const bottomPadding = (bottomInset: number) => Math.max(bottomInset, 12) + 4;

/** Height the bar covers at the bottom of a screen. */
export function navBarHeight(bottomInset: number) {
  return PADDING_TOP + TAB_HEIGHT + bottomPadding(bottomInset);
}

const TABS = [
  { key: 'home', label: 'Home', icon: 'home', route: '/explore' },
  { key: 'trips', label: 'Plans', icon: 'plans', route: '/trips' },
  { key: 'agents', label: 'Agents', icon: 'agents', route: '/agents' },
  { key: 'profile', label: 'Profile', icon: 'profile', route: '/profile' },
] as const satisfies readonly { key: NavTabKey; label: string; icon: IconName; route: string }[];

function NavButton({ label, icon, selected, onPress }: {
  label: string;
  icon: IconName;
  selected: boolean;
  onPress: () => void;
}) {
  const scale = useSharedValue(1);
  const animatedStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.get() }] }));
  const color = selected ? HomeColors.blue : HomeColors.ink;

  return (
    <Pressable
      style={styles.tabButton}
      onPress={onPress}
      onPressIn={() => scale.set(withTiming(0.92, { duration: 90 }))}
      onPressOut={() => scale.set(withTiming(1, { duration: 150 }))}
      accessibilityRole="tab"
      accessibilityState={{ selected }}
      accessibilityLabel={`${label} tab`}>
      <Animated.View style={[styles.tab, animatedStyle]}>
        <AppIcon name={icon} size={27} color={color} filled={selected} />
        <Text style={[styles.label, { color }]} maxFontSizeMultiplier={1.2} numberOfLines={1}>{label}</Text>
      </Animated.View>
    </Pressable>
  );
}

export function FloatingBottomNav({ activeTab, bottomInset = 0 }: { activeTab: NavTabKey; bottomInset?: number }) {
  return (
    <View style={[styles.bar, { paddingBottom: bottomPadding(bottomInset) }]}>
      {TABS.map((tab) => (
        <NavButton
          key={tab.key}
          label={tab.label}
          icon={tab.icon}
          selected={activeTab === tab.key}
          onPress={() => { if (activeTab !== tab.key) router.replace(tab.route); }}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    paddingTop: PADDING_TOP,
    paddingHorizontal: 18,
    backgroundColor: HomeColors.surface,
    borderTopLeftRadius: 30,
    borderTopRightRadius: 30,
    boxShadow: '0px -6px 26px rgba(25, 40, 70, 0.09)',
  },
  tabButton: { flex: 1, alignItems: 'center', justifyContent: 'center', height: TAB_HEIGHT },
  tab: { alignItems: 'center', gap: 6 },
  label: { fontFamily: Outfit.medium, fontSize: 14, lineHeight: 18 },
});
