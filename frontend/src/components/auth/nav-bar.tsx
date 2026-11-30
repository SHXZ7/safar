import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { CompassLogoIcon } from '@/components/icons';
import { AuthColors, photoTextShadow } from './auth-theme';
import { Outfit } from '@/constants/home-theme';

export function NavBar({ backLabel, onPhoto }: { backLabel: string; onPhoto?: boolean }) {
  return (
    <View style={styles.navBar}>
      <Pressable style={styles.back} onPress={() => router.back()} accessibilityRole="button" accessibilityLabel={backLabel}>
        <View style={styles.backChevron} />
      </Pressable>
      <View style={styles.brand}>
        <View style={onPhoto && styles.logoRing}><CompassLogoIcon size={24} /></View>
        <Text style={[styles.brandName, onPhoto && styles.brandNameOnPhoto]} maxFontSizeMultiplier={1.2}>Safar</Text>
      </View>
      <View style={styles.navSpacer} />
    </View>
  );
}

const styles = StyleSheet.create({
  navBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 48 },
  back: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: AuthColors.line,
    backgroundColor: AuthColors.surface,
  },
  backChevron: {
    width: 9,
    height: 9,
    marginLeft: 4,
    borderLeftWidth: 2,
    borderBottomWidth: 2,
    borderColor: AuthColors.ink,
    transform: [{ rotate: '45deg' }],
  },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  logoRing: { padding: 2, borderRadius: 14, backgroundColor: '#FFFFFF' },
  brandName: { fontFamily: Outfit.bold, fontSize: 17, color: AuthColors.ink },
  brandNameOnPhoto: { color: '#FFFFFF', ...photoTextShadow },
  navSpacer: { width: 44 },
});
