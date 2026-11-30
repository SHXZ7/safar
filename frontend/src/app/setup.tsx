import React, { useCallback, useState } from 'react';
import { ActivityIndicator, BackHandler, Keyboard, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { router, useFocusEffect } from 'expo-router';
import { StatusBar } from 'expo-status-bar';

import { textStyles } from '@/components/home/home-parts';
import { LabelledInput, TripStyleFields } from '@/components/profile/profile-fields';
import { Button, surfaces } from '@/components/ui/screen-parts';
import { HomeColors, Outfit } from '@/constants/home-theme';
import { useAuth } from '@/context/auth-state';
import { normalizeProfileName, parseBudgetInput, validateProfileDraft } from '@/utils/profile-settings';

const leave = () => router.replace('/explore');

/** Asked once after signing in: who the traveler is and how they like to travel. */
export default function SetupScreen() {
  const { profileStatus, refreshProfile, skipProfileSetup, isDemoSession } = useAuth();
  const insets = useSafeAreaInsets();
  const [step, setStep] = useState<1 | 2>(1);
  const skip = () => { Keyboard.dismiss(); skipProfileSetup(); leave(); };

  useFocusEffect(useCallback(() => {
    if (step !== 2) return;
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => { setStep(1); return true; });
    return () => subscription.remove();
  }, [step]));

  return (
    <View style={surfaces.screen}>
      <StatusBar style="dark" />
      <SafeAreaView style={surfaces.column} edges={['top', 'left', 'right']}>
        <View style={styles.topBar}>
          <View style={styles.progress} accessibilityLabel={`Step ${step} of 2`}>
            <View style={[styles.segment, styles.segmentDone]} />
            <View style={[styles.segment, step === 2 && styles.segmentDone]} />
          </View>
          <Pressable style={styles.skip} onPress={skip} accessibilityRole="button" accessibilityLabel="Skip for now">
            <Text style={textStyles.link}>Skip for now</Text>
          </Pressable>
        </View>
        <ScrollView
          key={step}
          contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 32 }]}
          automaticallyAdjustKeyboardInsets
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}>
          {profileStatus !== 'ready' ? (
            <View style={styles.waiting}>
              {profileStatus === 'loading' ? <ActivityIndicator color={HomeColors.blue} /> : null}
              <Text style={textStyles.muted}>{profileStatus === 'loading' ? 'Loading your profile…' : 'We couldn’t load your account.'}</Text>
              {profileStatus === 'error' && <Button tone="dark" label="Retry profile" onPress={() => void refreshProfile()} />}
            </View>
          ) : step === 1 ? (
            <AboutStep onNext={() => setStep(2)} />
          ) : (
            <StyleStep onBack={() => setStep(1)} />
          )}
          {isDemoSession && <Text style={styles.demo}>Demo session · these details are kept in memory only.</Text>}
        </ScrollView>
      </SafeAreaView>
    </View>
  );
}

/** Saves one step's answers and reports what went wrong, if anything. */
function useStepSave() {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const run = async (action: () => Promise<void>, done: () => void) => {
    if (saving) return;
    setSaving(true); setError('');
    try { await action(); Keyboard.dismiss(); done(); }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Could not save your details. Please try again.'); }
    finally { setSaving(false); }
  };
  return { saving, error, setError, run };
}

function AboutStep({ onNext }: { onNext: () => void }) {
  const { profile, updateProfile } = useAuth();
  // The placeholder name is not offered back as if the traveler had typed it.
  const [name, setName] = useState(() => /^(traveler|guest)$/i.test(profile.fullName.trim()) ? '' : profile.fullName);
  const [city, setCity] = useState(profile.homeCity);
  const { saving, error, setError, run } = useStepSave();
  const next = () => {
    const problem = validateProfileDraft({ fullName: name, homeCity: city, travellingSince: String(profile.travellingSince), defaultBudget: String(profile.defaultBudget) });
    if (problem) { setError(problem); return; }
    // Saved straight away, so a traveler who stops here is still known by name.
    void run(() => updateProfile({ fullName: normalizeProfileName(name), homeCity: city.trim() }), onNext);
  };
  return (
    <>
      <Text style={textStyles.eyebrow}>WELCOME TO SAFAR</Text>
      <Text style={styles.title} accessibilityRole="header">What should we call you?</Text>
      <Text style={styles.subtitle}>Your name and starting city help us plan trips for you.</Text>
      <LabelledInput label="Your name" value={name} onChangeText={(value) => { setName(value); setError(''); }} placeholder="e.g. Anita Nair" maxLength={80} autoComplete="name" returnKeyType="next" />
      <LabelledInput label="Home city" value={city} onChangeText={(value) => { setCity(value); setError(''); }} placeholder="Where your trips start" maxLength={100} returnKeyType="done" onSubmitEditing={next} />
      {!!error && <Text style={styles.error} accessibilityRole="alert">{error}</Text>}
      <Button label={saving ? 'Saving…' : 'Continue'} disabled={saving} onPress={next} />
    </>
  );
}

function StyleStep({ onBack }: { onBack: () => void }) {
  const { profile, updateProfile } = useAuth();
  const [budget, setBudget] = useState(String(profile.defaultBudget));
  const [preferences, setPreferences] = useState(profile.travelPreferences);
  const { saving, error, setError, run } = useStepSave();
  const finish = () => {
    const parsed = parseBudgetInput(budget);
    if (parsed.value === null) { setError(parsed.error || 'Enter a valid budget.'); return; }
    const defaultBudget = parsed.value;
    void run(() => updateProfile({ defaultBudget, travelPreferences: preferences }), leave);
  };
  return (
    <>
      <Text style={textStyles.eyebrow}>YOUR TRAVEL STYLE</Text>
      <Text style={styles.title} accessibilityRole="header">How do you like to travel?</Text>
      <Text style={styles.subtitle}>You can change any of this later in your profile.</Text>
      <LabelledInput label="Usual trip budget (₹)" value={budget} onChangeText={(value) => { setBudget(value); setError(''); }} keyboardType="number-pad" maxLength={12} selectTextOnFocus />
      <TripStyleFields value={preferences} onChange={setPreferences} />
      {!!error && <Text style={styles.error} accessibilityRole="alert">{error}</Text>}
      <View style={styles.actions}>
        <Button tone="soft" label="Back" disabled={saving} onPress={onBack} />
        <Button label={saving ? 'Saving…' : 'Save and start'} disabled={saving} onPress={finish} style={styles.finish} />
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  topBar: { flexDirection: 'row', alignItems: 'center', gap: 18, paddingHorizontal: 24, paddingTop: 8 },
  progress: { flex: 1, flexDirection: 'row', gap: 8 },
  segment: { flex: 1, height: 4, borderRadius: 2, backgroundColor: HomeColors.line },
  segmentDone: { backgroundColor: HomeColors.blue },
  skip: { minHeight: 44, justifyContent: 'center' },
  content: { paddingHorizontal: 24, paddingTop: 22 },
  title: { fontFamily: Outfit.semibold, fontSize: 29, lineHeight: 37, color: HomeColors.ink, marginTop: 6 },
  subtitle: { fontFamily: Outfit.regular, fontSize: 14.5, lineHeight: 21, color: HomeColors.muted, marginTop: 6, marginBottom: 24 },
  error: { fontFamily: Outfit.regular, fontSize: 13, lineHeight: 18, color: HomeColors.error, marginBottom: 12 },
  actions: { flexDirection: 'row', gap: 10 },
  finish: { flex: 1 },
  waiting: { alignItems: 'center', gap: 14, paddingTop: 60 },
  demo: { fontFamily: Outfit.regular, fontSize: 12, textAlign: 'center', color: HomeColors.muted, marginTop: 18 },
});
