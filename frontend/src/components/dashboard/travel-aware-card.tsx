import React from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { ShieldCheckIcon, ArrowRightIcon } from '@/components/icons';

interface TravelAwareCardProps {
  onPress?: () => void;
}

export function TravelAwareCard({ onPress }: TravelAwareCardProps) {
  return (
    <Pressable
      style={({ pressed }) => [styles.container, pressed && styles.pressed]}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel="Travel aware updates">
      {/* Icon Badge */}
      <View style={styles.iconBadge}>
        <ShieldCheckIcon size={18} color="#2A6146" />
      </View>

      {/* Text Info */}
      <View style={styles.textCol}>
        <Text style={styles.title}>Travel aware</Text>
        <Text style={styles.subtitle}>Monsoon road updates are on for Kerala.</Text>
      </View>

      {/* Right Arrow */}
      <ArrowRightIcon size={16} color="#757B74" />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#E3EDE0',
    padding: 14,
    gap: 12,
  },
  pressed: {
    backgroundColor: '#F7FAF5',
  },
  iconBadge: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: '#E6F4DE',
    alignItems: 'center',
    justifyContent: 'center',
  },
  textCol: {
    flex: 1,
  },
  title: {
    fontSize: 14.5,
    fontWeight: '700',
    color: '#161917',
    letterSpacing: -0.2,
  },
  subtitle: {
    fontSize: 12,
    color: '#666C66',
    marginTop: 2,
  },
});

