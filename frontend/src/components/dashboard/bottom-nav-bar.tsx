import React from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import {
  HomeTabIcon,
  TripsTabIcon,
  AgentsTabIcon,
  UserIcon,
} from '@/components/icons';
import { SafarColors } from '@/constants/theme';

export type TabKey = 'home' | 'trips' | 'agents' | 'you';

interface BottomNavBarProps {
  activeTab?: TabKey;
  onTabSelect?: (tab: TabKey) => void;
}

export function BottomNavBar({ activeTab = 'home', onTabSelect }: BottomNavBarProps) {
  const tabs = [
    { key: 'home' as TabKey, label: 'Home', icon: HomeTabIcon },
    { key: 'trips' as TabKey, label: 'Trips', icon: TripsTabIcon },
    { key: 'agents' as TabKey, label: 'Agents', icon: AgentsTabIcon },
    { key: 'you' as TabKey, label: 'You', icon: UserIcon },
  ];

  return (
    <View style={styles.barContainer}>
      {tabs.map((tab) => {
        const isActive = activeTab === tab.key;
        const color = isActive ? SafarColors.forestGreen : '#757B74';
        const IconComponent = tab.icon;

        return (
          <Pressable
            key={tab.key}
            style={styles.tabButton}
            onPress={() => onTabSelect?.(tab.key)}
            accessibilityRole="tab"
            accessibilityState={{ selected: isActive }}
            accessibilityLabel={`${tab.label} tab`}>
            <IconComponent size={20} color={color} />
            <Text style={[styles.tabLabel, { color }]}>{tab.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  barContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: '#ECE9E1',
    paddingVertical: 8,
    paddingBottom: 16,
  },
  tabButton: {
    alignItems: 'center',
    justifyContent: 'center',
    flex: 1,
    gap: 3,
  },
  tabLabel: {
    fontSize: 11,
    fontWeight: '600',
  },
});

