import React from 'react';
import type { ColorValue } from 'react-native';
import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import { MaterialSymbols_400Regular_Filled } from '@expo-google-fonts/material-symbols/400Regular_Filled';

// SF Symbols on iPhone, Material Symbols on Android and web.
const ICONS = {
  menu: { ios: 'line.3.horizontal', android: 'menu', web: 'menu' },
  search: { ios: 'magnifyingglass', android: 'search', web: 'search' },
  bell: { ios: 'bell', android: 'notifications', web: 'notifications' },
  home: { ios: 'house.fill', android: 'home', web: 'home' },
  plans: { ios: 'calendar', android: 'calendar_month', web: 'calendar_month' },
  agents: { ios: 'person.2', android: 'group', web: 'group' },
  profile: { ios: 'person', android: 'person', web: 'person' },
  pin: { ios: 'mappin.and.ellipse', android: 'location_on', web: 'location_on' },
  arrow: { ios: 'arrow.up.right', android: 'arrow_outward', web: 'arrow_outward' },
  heart: { ios: 'heart.fill', android: 'favorite', web: 'favorite' },
  clock: { ios: 'clock.fill', android: 'schedule', web: 'schedule' },
  chat: { ios: 'bubble.left', android: 'chat_bubble', web: 'chat_bubble' },
  mic: { ios: 'mic', android: 'mic', web: 'mic' },
  close: { ios: 'xmark', android: 'close', web: 'close' },
  back: { ios: 'chevron.left', android: 'chevron_left', web: 'chevron_left' },
  more: { ios: 'ellipsis', android: 'more_vert', web: 'more_vert' },
  landscape: { ios: 'mountain.2', android: 'landscape', web: 'landscape' },
  keyboard: { ios: 'keyboard', android: 'keyboard', web: 'keyboard' },
  sparkle: { ios: 'sparkles', android: 'auto_awesome', web: 'auto_awesome' },
  star: { ios: 'star.fill', android: 'star', web: 'star' },
  verified: { ios: 'checkmark.seal.fill', android: 'verified', web: 'verified' },
  send: { ios: 'paperplane.fill', android: 'send', web: 'send' },
  attach: { ios: 'paperclip', android: 'attach_file', web: 'attach_file' },
  share: { ios: 'square.and.arrow.up', android: 'share', web: 'share' },
  wallet: { ios: 'wallet.pass', android: 'account_balance_wallet', web: 'account_balance_wallet' },
  weather: { ios: 'cloud.sun', android: 'partly_cloudy_day', web: 'partly_cloudy_day' },
  edit: { ios: 'pencil', android: 'edit', web: 'edit' },
  chevron: { ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' },
  expand: { ios: 'chevron.down', android: 'keyboard_arrow_down', web: 'keyboard_arrow_down' },
  map: { ios: 'map', android: 'map', web: 'map' },
  card: { ios: 'creditcard', android: 'credit_card', web: 'credit_card' },
  tune: { ios: 'slider.horizontal.3', android: 'tune', web: 'tune' },
  logout: { ios: 'rectangle.portrait.and.arrow.right', android: 'logout', web: 'logout' },
} as const satisfies Record<string, SymbolViewProps['name']>;

export type IconName = keyof typeof ICONS;

const filledWeight = { name: 'MaterialSymbols_400Regular_Filled', font: MaterialSymbols_400Regular_Filled };

export function AppIcon({ name, size = 22, color, filled = false }:
  { name: IconName; size?: number; color: ColorValue; filled?: boolean }) {
  return (
    <SymbolView
      // The symbol view loads its font once, so a new weight needs a new view.
      key={filled ? 'filled' : 'outline'}
      name={ICONS[name]}
      size={size}
      tintColor={color}
      weight={filled ? { ios: 'regular', android: filledWeight } : undefined}
    />
  );
}
