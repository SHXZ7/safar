import React from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { textStyles } from '@/components/home/home-parts';
import { Avatar, Button, SheetHeader, sheetStyles, surfaces } from '@/components/ui/screen-parts';
import { HomeColors, Outfit } from '@/constants/home-theme';
import type { UserProfileData } from '@/services/api-client';
import { buildProfilePreviewSummary } from '@/utils/profile-preview-summary';

interface ProfilePreviewSheetProps {
  visible: boolean;
  profile: Pick<UserProfileData, 'fullName' | 'homeCity' | 'tripsCount'>;
  onClose: () => void;
  onEdit: () => void;
}

export function ProfilePreviewSheet({
  visible,
  profile,
  onClose,
  onEdit,
}: ProfilePreviewSheetProps) {
  const insets = useSafeAreaInsets();
  const summary = buildProfilePreviewSummary(profile);

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}>
      <View style={sheetStyles.overlay}>
        <Pressable
          style={sheetStyles.backdrop}
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel="Close profile preview"
        />

        <View style={[sheetStyles.sheet, { paddingBottom: Math.max(insets.bottom, 16) + 12 }]} accessibilityViewIsModal>
          <View style={sheetStyles.grabber} />
          <SheetHeader title="Your profile" onClose={onClose} closeLabel="Close profile preview" />

          <View style={styles.card}>
            <View style={styles.profileRow}>
              <Avatar text={summary.initials} size={60} dark />
              <View style={styles.profileDetails}>
                <Text style={styles.name}>{summary.name}</Text>
                <Text style={textStyles.muted}>{summary.homeCity}</Text>
              </View>
            </View>

            <View style={styles.tripSummary}>
              <Text style={styles.tripCount}>{summary.tripsCount}</Text>
              <Text style={textStyles.muted}>trips planned</Text>
            </View>
          </View>

          <Button tone="dark" label="Edit profile" onPress={onEdit} />
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  card: { ...surfaces.card, padding: 16, marginBottom: 18, gap: 14 },
  profileRow: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  profileDetails: { flex: 1 },
  name: { fontFamily: Outfit.semibold, fontSize: 19, lineHeight: 25, color: HomeColors.ink },
  tripSummary: { flexDirection: 'row', alignItems: 'baseline', gap: 8, paddingHorizontal: 16, paddingVertical: 12, borderRadius: 18, backgroundColor: HomeColors.background },
  tripCount: { fontFamily: Outfit.semibold, fontSize: 21, color: HomeColors.ink },
});
