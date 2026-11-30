import React from 'react';
import { View, Text, ScrollView, Pressable, StyleSheet } from 'react-native';
import { ArrowRightIcon } from '@/components/icons';

interface RegionTile {
  id: string;
  name: string;
  statusBadge: string;
  gemsCount: string;
  bgColor: string;
}

const REGION_TILES: RegionTile[] = [
  {
    id: 'kerala',
    name: 'Kerala',
    statusBadge: 'LIVE NOW',
    gemsCount: '44 local gems',
    bgColor: '#24533C',
  },
  {
    id: 'himachal',
    name: 'Himachal',
    statusBadge: 'NEW',
    gemsCount: '31 mountain picks',
    bgColor: '#395362',
  },
  {
    id: 'rajasthan',
    name: 'Rajasthan',
    statusBadge: 'SOON',
    gemsCount: '28 desert forts',
    bgColor: '#7D4424',
  },
  {
    id: 'goa',
    name: 'Goa',
    statusBadge: 'SOON',
    gemsCount: '35 coastal trails',
    bgColor: '#1E5A64',
  },
];

interface RegionPackCarouselProps {
  onSelectRegion?: (id: string) => void;
}

export function RegionPackCarousel({ onSelectRegion }: RegionPackCarouselProps) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.scrollContainer}>
      {REGION_TILES.map((tile) => (
        <Pressable
          key={tile.id}
          style={({ pressed }) => [
            styles.tile,
            { backgroundColor: tile.bgColor },
            pressed && styles.tilePressed,
          ]}
          onPress={() => onSelectRegion?.(tile.id)}
          accessibilityRole="button"
          accessibilityLabel={`${tile.name} pack`}>
          {/* Top Row: Badge + Arrow */}
          <View style={styles.topRow}>
            <View style={styles.badge}>
              <Text style={styles.badgeText}>{tile.statusBadge}</Text>
            </View>
            <ArrowRightIcon size={14} color="rgba(255, 255, 255, 0.75)" />
          </View>

          {/* Bottom Info: Name + Count */}
          <View style={styles.bottomInfo}>
            <Text style={styles.regionName}>{tile.name}</Text>
            <Text style={styles.gemsText}>{tile.gemsCount}</Text>
          </View>
        </Pressable>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scrollContainer: {
    paddingRight: 20,
    gap: 12,
  },
  tile: {
    width: 155,
    height: 125,
    borderRadius: 20,
    padding: 14,
    justifyContent: 'space-between',
  },
  tilePressed: {
    opacity: 0.92,
    transform: [{ scale: 0.98 }],
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  badge: {
    backgroundColor: 'rgba(255, 255, 255, 0.22)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  badgeText: {
    fontSize: 9.5,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: 0.6,
  },
  bottomInfo: {},
  regionName: {
    fontSize: 18,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: -0.3,
  },
  gemsText: {
    fontSize: 11.5,
    fontWeight: '500',
    color: 'rgba(255, 255, 255, 0.75)',
    marginTop: 2,
  },
});

