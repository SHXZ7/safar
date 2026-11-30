import React, { useCallback, useRef, useState } from 'react';
import {
  BackHandler,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { router, useFocusEffect } from 'expo-router';

import { RoundButton, StateCard, textStyles } from '@/components/home/home-parts';
import { OverlayPanel } from '@/components/home/overlay-panel';
import { FloatingBottomNav, navBarHeight } from '@/components/navigation/floating-bottom-nav';
import { ProfileSettingsSheet } from '@/components/profile/profile-settings-sheet';
import { BudgetEditor, IdentityEditor, TripStyleEditor, VoiceEditor } from '@/components/profile/section-editors';
import { showAlert } from '@/components/ui/app-alert';
import { AppIcon, type IconName } from '@/components/ui/app-icon';
import { Avatar, Button, ScreenHeader, SheetHeader, surfaces } from '@/components/ui/screen-parts';
import { HomeColors, Outfit } from '@/constants/home-theme';
import { useAuth } from '@/context/auth-state';
import type { UserProfileData } from '@/services/api-client';

type Section = 'identity' | 'voice' | 'style' | 'budget';

const preferenceLabels: Record<string, string> = {
  homestay: 'Homestay',
  hotel: 'Hotel',
  mixed: 'Flexible',
  train: 'Train',
  bus: 'Bus',
  cab: 'Cab',
  backpacker: 'Backpacker',
  comfortable: 'Comfortable',
  premium: 'Premium',
};

const activityLabels: Record<string, string> = {
  trek: 'Treks',
  nature: 'Nature',
  culture: 'Culture',
  food: 'Food',
};

export default function ProfileScreen() {
  const insets = useSafeAreaInsets();
  const { profile, updateProfile, removeSavedTrip, logout, isDemoSession } = useAuth();
  const { height } = useWindowDimensions();

  const [editing, setEditing] = useState<Section | null>(null);
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const scrollTarget = useRef<Section | null>(null);
  const saving = useRef(false);
  const [settingsSheetMode, setSettingsSheetMode] = useState<'payment' | 'alerts' | null>(null);
  const [profileNotice, setProfileNotice] = useState<string | null>(null);
  const [confirmingLogout, setConfirmingLogout] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [logoutError, setLogoutError] = useState('');

  const getInitials = (name: string) => {
    const parts = name.trim().split(/\s+/);
    if (parts.length >= 2) {
      return (parts[0][0] + parts[1][0]).toUpperCase();
    }
    return name.slice(0, 2).toUpperCase() || 'MS';
  };

  // One section is open at a time; opening another drops the unsaved one.
  const openEditor = (section: Section) => {
    if (saving.current) return;
    setProfileNotice(null);
    scrollTarget.current = section;
    setEditing(section);
  };
  const closeEditor = () => setEditing(null);

  const saveSection = async (changes: Partial<UserProfileData>) => {
    saving.current = true;
    try {
      await updateProfile(changes);
      setEditing(null);
      setProfileNotice('Profile settings saved.');
    } finally {
      saving.current = false;
    }
  };

  // The opened section moves to the top, clear of the keyboard.
  const placed = (section: Section, y: number) => {
    if (scrollTarget.current !== section || editing !== section) return;
    scrollTarget.current = null;
    requestAnimationFrame(() => scrollRef.current?.scrollTo({ y: Math.max(0, y - 8), animated: true }));
  };

  useFocusEffect(useCallback(() => {
    if (!editing) return;
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      if (!saving.current) setEditing(null);
      return true;
    });
    return () => subscription.remove();
  }, [editing]));

  const editorProps = { profile, onSave: saveSection, onCancel: closeEditor };

  const handleRemoveSavedTrip = (tripId: string, destination: string) => {
    showAlert('Remove saved trip', 'Remove “' + destination + '” from your saved trips?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Remove',
        style: 'destructive',
        onPress: async () => {
          try {
            await removeSavedTrip(tripId);
            setProfileNotice(destination + ' removed from saved trips.');
          } catch (error) {
            setProfileNotice(error instanceof Error ? error.message : 'Could not remove this trip.');
          }
        },
      },
    ]);
  };

  const handleSavePaymentMethod = async (paymentMethod: typeof profile.paymentMethod) => {
    await updateProfile({ paymentMethod });
    setProfileNotice(paymentMethod.status === 'saved' ? 'Payment method updated.' : 'Payment method removed.');
  };

  const handleSaveTripAlerts = async (enabled: boolean) => {
    await updateProfile({ tripAlertsEnabled: enabled });
    setProfileNotice(enabled ? 'Trip alerts enabled.' : 'Trip alerts paused.');
  };

  // Asked in a panel of its own, which keeps the question and any server error together.
  const handleLogout = () => {
    setLogoutError('');
    setConfirmingLogout(true);
  };

  const cancelLogout = () => {
    if (!loggingOut) setConfirmingLogout(false);
  };

  const confirmLogout = async () => {
    if (loggingOut) return;
    setLoggingOut(true);
    setLogoutError('');
    try {
      await logout();
    } catch (error) {
      setLogoutError(error instanceof Error ? error.message : 'Could not log out. Please try again.');
    } finally {
      setLoggingOut(false);
    }
  };

  const voiceLanguage =
    profile.voiceSettings.language === 'hi-IN'
      ? 'Hindi'
      : profile.voiceSettings.language === 'en-hi'
        ? 'Hinglish'
        : 'English';

  const tripPreferenceChips = [
    {
      key: 'stay',
      label: 'Stay · ' + (preferenceLabels[profile.travelPreferences.accommodation] ?? 'Flexible'),
    },
    {
      key: 'transport',
      label: 'Transport · ' + (preferenceLabels[profile.travelPreferences.transport] ?? 'Flexible'),
    },
    {
      key: 'budget-style',
      label: 'Style · ' + (preferenceLabels[profile.travelPreferences.budgetStyle] ?? 'Comfortable'),
    },
    ...profile.travelPreferences.activities.map((activity) => ({
      key: 'activity-' + activity,
      label: activityLabels[activity] ?? activity,
    })),
  ];

  const accountRows: { key: string; icon: IconName; title: string; subtitle: string; onPress: () => void; danger?: boolean }[] = [
    {
      key: 'payment',
      icon: 'card',
      title: 'Payment methods',
      subtitle: profile.paymentMethod.status === 'saved' ? profile.paymentMethod.label + ' · saved' : 'No method saved',
      onPress: () => setSettingsSheetMode('payment'),
    },
    {
      key: 'alerts',
      icon: 'bell',
      title: 'Trip alerts',
      subtitle: profile.tripAlertsEnabled ? profile.tripAlertSummary : 'Paused',
      onPress: () => setSettingsSheetMode('alerts'),
    },
    { key: 'logout', icon: 'logout', title: 'Log out', subtitle: 'Sign out of this device', onPress: handleLogout, danger: true },
  ];

  return (
    <View style={surfaces.screen}>
      <SafeAreaView style={surfaces.column} edges={['top', 'left', 'right']}>
        <ScreenHeader
          eyebrow={isDemoSession ? 'DEMO · CHANGES ARE TEMPORARY' : 'YOUR SAFAR ACCOUNT'}
          title="Profile"
          right={<RoundButton icon="edit" label="Edit profile settings" onPress={() => openEditor('identity')} />}
        />

        {profileNotice ? (
          <Text style={styles.profileNotice} accessibilityLiveRegion="polite">
            {profileNotice}
          </Text>
        ) : null}

        <ScrollView
          ref={scrollRef}
          style={styles.scroll}
          // Spare room while editing lets even the last section reach the top.
          contentContainerStyle={[styles.scrollContent, { paddingBottom: navBarHeight(insets.bottom) + 24 + (editing ? height * 0.7 : 0) }]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}>
          <View style={styles.identity} onLayout={(event) => placed('identity', event.nativeEvent.layout.y)}>
          {editing === 'identity' ? <IdentityEditor {...editorProps} /> : (
            <View style={styles.profileCard}>
              <View style={styles.cardTopline}>
                <Text style={textStyles.eyebrow}>TRAVELER PROFILE</Text>
                <View style={styles.memberTag}>
                  <Text style={styles.memberTagText}>{isDemoSession ? 'DEMO SESSION' : 'SAFAR MEMBER'}</Text>
                </View>
              </View>
              <Avatar text={getInitials(profile.fullName)} size={86} dark />
              <View style={styles.nameRow}>
                <Text style={styles.userName} numberOfLines={1}>
                  {profile.fullName}
                </Text>
                {!isDemoSession && <View style={styles.verifiedBadge}>
                  <AppIcon name="verified" size={19} color={HomeColors.blue} filled />
                  <Text style={styles.verifiedText}>Verified</Text>
                </View>}
              </View>
              <Text style={styles.userSubtitle} numberOfLines={2}>
                {profile.homeCity || 'Add your home city'} · Traveling since {profile.travellingSince}
              </Text>
              <Pressable style={styles.editDetails} onPress={() => openEditor('identity')} accessibilityRole="button" accessibilityLabel="Edit personal details">
                <AppIcon name="edit" size={16} color={HomeColors.blue} />
                <Text style={textStyles.link}>Edit details</Text>
              </Pressable>

              <View style={styles.stats} accessibilityLabel="Travel activity">
                {([
                  ['Trips', String(profile.tripsCount)],
                  ['Cities', String(profile.citiesCount)],
                  ['Rating', profile.rating.toFixed(1)],
                ] as const).map(([label, value]) => (
                  <View key={label} style={styles.statItem}>
                    <Text style={styles.statValue}>{value}</Text>
                    <Text style={styles.statLabel}>{label}</Text>
                  </View>
                ))}
              </View>
            </View>
          )}
          </View>

          <View style={styles.section}>
            <View style={styles.sectionHeading}>
              <View style={styles.sectionTitleGroup}>
                <Text style={styles.sectionTitle}>Saved trips</Text>
                <Text style={textStyles.muted}>
                  {profile.savedTrips.length === 1
                    ? '1 itinerary saved'
                    : profile.savedTrips.length + ' itineraries saved'}
                </Text>
              </View>
              {profile.savedTrips.length > 0 ? (
                <Pressable
                  style={styles.sectionAction}
                  onPress={() => router.push('/trips')}
                  accessibilityRole="button"
                  accessibilityLabel="View all saved trips">
                  <Text style={textStyles.link}>View all</Text>
                </Pressable>
              ) : null}
            </View>

            {profile.savedTrips.length > 0 ? (
              <View style={styles.tripList}>
                {profile.savedTrips.map((trip) => (
                  <View key={trip.id} style={styles.tripCard}>
                    <Pressable
                      style={styles.row}
                      onPress={() => router.push('/trips')}
                      accessibilityRole="button"
                      accessibilityLabel={
                        trip.destination + ', ' + trip.duration + ', ' + trip.cost
                      }>
                      <View style={styles.rowIcon}>
                        <AppIcon name="pin" size={22} color={HomeColors.ink} />
                      </View>
                      <View style={styles.rowCopy}>
                        <Text style={styles.rowTitle} numberOfLines={1}>
                          {trip.destination}
                        </Text>
                        <Text style={styles.rowSubtitle}>{trip.duration}</Text>
                      </View>
                      <Text style={[styles.tripCost, trip.status === 'draft' && styles.tripCostDraft]} numberOfLines={1}>
                        {trip.status === 'draft' ? 'Draft plan' : trip.cost}
                      </Text>
                      <AppIcon name="chevron" size={20} color={HomeColors.muted} />
                    </Pressable>
                    <View style={styles.tripFooter}>
                      <Text style={[styles.tripStatus, trip.status === 'draft' && styles.tripStatusDraft]}>
                        {trip.status === 'draft' ? 'DRAFT' : 'SAVED'}
                      </Text>
                      <Pressable
                        style={styles.removeTripButton}
                        onPress={() => handleRemoveSavedTrip(trip.id, trip.destination)}
                        accessibilityRole="button"
                        accessibilityLabel={'Remove ' + trip.destination + ' from saved trips'}>
                        <Text style={styles.removeTripText}>Remove</Text>
                      </Pressable>
                    </View>
                  </View>
                ))}
              </View>
            ) : (
              <StateCard title="No saved trips yet" text="Trips you save will be ready to pick up here." />
            )}
          </View>

          <View style={styles.sectionHeading}>
            <View style={styles.sectionTitleGroup}>
              <Text style={styles.sectionTitle}>Preferences</Text>
              <Text style={textStyles.muted}>Tap a section to change it here</Text>
            </View>
          </View>

          <View style={styles.preference} onLayout={(event) => placed('voice', event.nativeEvent.layout.y)}>
            {editing === 'voice' ? <VoiceEditor {...editorProps} /> : (
              <View style={styles.groupCard}>
                <Pressable
                  style={styles.row}
                  onPress={() => openEditor('voice')}
                  accessibilityRole="button"
                  accessibilityLabel="Edit voice settings">
                  <View style={styles.rowIcon}>
                    <AppIcon name="mic" size={22} color={HomeColors.ink} />
                  </View>
                  <View style={styles.rowCopy}>
                    <Text style={styles.rowTitle}>Voice & language</Text>
                    <Text style={styles.rowSubtitle}>
                      {voiceLanguage} · Spoken replies {profile.voiceSettings.speakResponses ? 'on' : 'off'}
                    </Text>
                  </View>
                  <AppIcon name="edit" size={19} color={HomeColors.muted} />
                </Pressable>
              </View>
            )}
          </View>

          <View style={styles.preference} onLayout={(event) => placed('style', event.nativeEvent.layout.y)}>
            {editing === 'style' ? <TripStyleEditor {...editorProps} /> : (
              <Pressable style={[styles.groupCard, styles.tripStyleGroup]} onPress={() => openEditor('style')} accessibilityRole="button" accessibilityLabel="Edit trip style">
                <View style={styles.tripStyleTop}>
                  <Text style={textStyles.eyebrow}>TRIP STYLE</Text>
                  <AppIcon name="edit" size={19} color={HomeColors.muted} />
                </View>
                <View style={styles.preferenceChips}>
                  {tripPreferenceChips.map((preference) => (
                    <Text key={preference.key} style={styles.preferenceChip}>{preference.label}</Text>
                  ))}
                </View>
              </Pressable>
            )}
          </View>

          <View style={[styles.preference, styles.lastPreference]} onLayout={(event) => placed('budget', event.nativeEvent.layout.y)}>
            {editing === 'budget' ? <BudgetEditor {...editorProps} /> : (
              <View style={styles.groupCard}>
                <Pressable
                  style={styles.row}
                  onPress={() => openEditor('budget')}
                  accessibilityRole="button"
                  accessibilityLabel={
                    'Edit default budget, ₹' + profile.defaultBudget.toLocaleString('en-IN')
                  }>
                  <View style={styles.rowIcon}>
                    <AppIcon name="wallet" size={22} color={HomeColors.ink} />
                  </View>
                  <View style={styles.rowCopy}>
                    <Text style={styles.rowTitle}>Default trip budget</Text>
                    <Text style={styles.rowSubtitle}>Your starting budget for new plans</Text>
                  </View>
                  <Text style={styles.budgetValue}>₹{profile.defaultBudget.toLocaleString('en-IN')}</Text>
                  <AppIcon name="edit" size={19} color={HomeColors.muted} />
                </Pressable>
              </View>
            )}
          </View>

          <View style={styles.section}>
            <View style={styles.sectionHeading}>
              <Text style={styles.sectionTitle}>Account</Text>
            </View>
            <View style={styles.groupCard}>
              {accountRows.map((item, index) => (
                <View key={item.key}>
                  {index > 0 && <View style={styles.divider} />}
                  <Pressable style={styles.row} onPress={item.onPress} accessibilityRole="button" accessibilityLabel={item.title}>
                    <View style={[styles.rowIcon, item.danger && styles.rowIconDanger]}>
                      <AppIcon name={item.icon} size={22} color={item.danger ? HomeColors.error : HomeColors.ink} />
                    </View>
                    <View style={styles.rowCopy}>
                      <Text style={[styles.rowTitle, item.danger && styles.dangerText]}>{item.title}</Text>
                      <Text style={styles.rowSubtitle}>{item.subtitle}</Text>
                    </View>
                    <AppIcon name="chevron" size={20} color={HomeColors.muted} />
                  </Pressable>
                </View>
              ))}
            </View>
          </View>
        </ScrollView>
      </SafeAreaView>

      <FloatingBottomNav activeTab="profile" bottomInset={insets.bottom} />

      <OverlayPanel visible={confirmingLogout} onClose={cancelLogout} side="bottom" closeLabel="Dismiss log out">
        <SheetHeader title="Log out" onClose={cancelLogout} closeLabel="Close log out" />
        <Text style={textStyles.muted}>Are you sure you want to log out of Safar?</Text>
        {!!logoutError && <Text style={styles.logoutError} accessibilityRole="alert">{logoutError}</Text>}
        <View style={styles.logoutActions}>
          <Button tone="danger" label={loggingOut ? 'Logging out…' : 'Log out'} accessibilityLabel="Confirm log out" disabled={loggingOut} onPress={() => void confirmLogout()} />
          <Button tone="plain" label="Cancel" disabled={loggingOut} onPress={cancelLogout} />
        </View>
      </OverlayPanel>

      {settingsSheetMode !== null ? (
        <ProfileSettingsSheet
          key={settingsSheetMode}
          mode={settingsSheetMode}
          visible
          paymentMethod={profile.paymentMethod}
          tripAlertsEnabled={profile.tripAlertsEnabled}
          tripAlertSummary={profile.tripAlertSummary}
          onClose={() => setSettingsSheetMode(null)}
          onSavePaymentMethod={handleSavePaymentMethod}
          onSaveTripAlerts={handleSaveTripAlerts}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  profileNotice: { overflow: 'hidden', marginHorizontal: 24, marginTop: 6, paddingHorizontal: 16, paddingVertical: 10, borderRadius: 18, backgroundColor: HomeColors.blueTint, fontFamily: Outfit.medium, fontSize: 13, lineHeight: 18, color: HomeColors.ink },
  scroll: { flex: 1 },
  scrollContent: { paddingHorizontal: 24, paddingTop: 12 },
  identity: { marginBottom: 26 },
  profileCard: { ...surfaces.card, alignItems: 'center', paddingHorizontal: 18, paddingTop: 18, paddingBottom: 6 },
  editDetails: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 44, paddingHorizontal: 12 },
  preference: { marginBottom: 12 },
  lastPreference: { marginBottom: 26 },
  tripStyleTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  cardTopline: { flexDirection: 'row', alignSelf: 'stretch', alignItems: 'center', justifyContent: 'space-between', gap: 10, marginBottom: 8 },
  memberTag: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 14, backgroundColor: HomeColors.blueTint },
  verifiedBadge: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  verifiedText: { fontFamily: Outfit.medium, fontSize: 12.5, color: HomeColors.blue },
  memberTagText: { fontFamily: Outfit.semibold, fontSize: 9.5, letterSpacing: 1.1, color: HomeColors.blue },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 7, marginTop: 14, maxWidth: '100%' },
  userName: { flexShrink: 1, fontFamily: Outfit.semibold, fontSize: 23, lineHeight: 30, color: HomeColors.ink },
  userSubtitle: { ...textStyles.muted, textAlign: 'center', marginTop: 3 },
  stats: { flexDirection: 'row', alignSelf: 'stretch', gap: 10, marginTop: 8, marginBottom: 12 },
  statItem: { flex: 1, alignItems: 'center', paddingVertical: 12, borderRadius: 18, backgroundColor: HomeColors.background },
  statValue: { fontFamily: Outfit.semibold, fontSize: 21, lineHeight: 27, color: HomeColors.ink },
  statLabel: { fontFamily: Outfit.regular, fontSize: 12, color: HomeColors.muted },
  section: { marginBottom: 26 },
  sectionHeading: { minHeight: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginBottom: 10 },
  sectionTitleGroup: { flex: 1 },
  sectionTitle: { fontFamily: Outfit.semibold, fontSize: 20, lineHeight: 26, color: HomeColors.ink },
  sectionAction: { minHeight: 44, minWidth: 44, alignItems: 'flex-end', justifyContent: 'center', paddingLeft: 8 },
  tripList: { gap: 12 },
  tripCard: { ...surfaces.card, paddingHorizontal: 14, paddingTop: 4, paddingBottom: 4 },
  groupCard: { ...surfaces.card, paddingHorizontal: 14 },
  row: { minHeight: 74, flexDirection: 'row', alignItems: 'center', gap: 12 },
  rowIcon: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: HomeColors.background },
  rowIconDanger: { backgroundColor: HomeColors.errorTint },
  rowCopy: { flex: 1, minWidth: 0 },
  rowTitle: { fontFamily: Outfit.semibold, fontSize: 15.5, lineHeight: 20, color: HomeColors.ink },
  rowSubtitle: { fontFamily: Outfit.regular, fontSize: 12.5, lineHeight: 17, color: HomeColors.muted, marginTop: 2 },
  dangerText: { color: HomeColors.error },
  tripCost: { maxWidth: 96, fontFamily: Outfit.semibold, fontSize: 13.5, color: HomeColors.ink },
  tripCostDraft: { fontFamily: Outfit.regular, color: HomeColors.muted },
  tripFooter: { minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderTopWidth: 1, borderTopColor: HomeColors.line },
  tripStatus: { overflow: 'hidden', paddingHorizontal: 11, paddingVertical: 5, borderRadius: 12, backgroundColor: HomeColors.blueTint, fontFamily: Outfit.semibold, fontSize: 9.5, letterSpacing: 0.8, color: HomeColors.blue },
  tripStatusDraft: { backgroundColor: HomeColors.soft, color: HomeColors.muted },
  removeTripButton: { minWidth: 72, minHeight: 44, alignItems: 'flex-end', justifyContent: 'center', paddingHorizontal: 6 },
  removeTripText: { fontFamily: Outfit.semibold, fontSize: 13, color: HomeColors.error },
  divider: { height: 1, backgroundColor: HomeColors.line },
  tripStyleGroup: { paddingVertical: 16 },
  preferenceChips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10 },
  preferenceChip: { overflow: 'hidden', paddingHorizontal: 13, paddingVertical: 8, borderRadius: 18, borderWidth: 1, borderColor: HomeColors.line, fontFamily: Outfit.medium, fontSize: 12.5, color: HomeColors.ink },
  budgetValue: { fontFamily: Outfit.semibold, fontSize: 15.5, color: HomeColors.blue },
  logoutError: { fontFamily: Outfit.regular, fontSize: 13.5, lineHeight: 19, color: HomeColors.error, marginTop: 10 },
  logoutActions: { gap: 10, marginTop: 18 },
});
