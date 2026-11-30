// Each part of the profile is edited where it sits, with its own Save and Cancel.
import React, { useState } from 'react';
import { Keyboard, StyleSheet, Switch, Text, View } from 'react-native';
import { textStyles } from '@/components/home/home-parts';
import { Button, surfaces } from '@/components/ui/screen-parts';
import { HomeColors, Outfit } from '@/constants/home-theme';
import type { UserProfileData } from '@/services/api-client';
import {
  normalizeProfileName,
  parseBudgetInput,
  validateProfileDraft,
  type VoiceLanguage,
} from '@/utils/profile-settings';
import { ChoiceGroup, LabelledInput, TripStyleFields } from './profile-fields';

interface EditorProps {
  profile: UserProfileData;
  onSave: (changes: Partial<UserProfileData>) => Promise<void>;
  onCancel: () => void;
}

/** The card, buttons and error handling around one section's fields. */
function EditorCard({ title, draft, onCancel, onSubmit, children }: {
  title: string;
  /** The values being edited, so an error disappears once they change. */
  draft: unknown;
  onCancel: () => void;
  /** Returns what is wrong with the fields, or saves them. */
  onSubmit: () => string | Promise<void>;
  children: React.ReactNode;
}) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const values = JSON.stringify(draft);
  const [shown, setShown] = useState(values);
  if (values !== shown) { setShown(values); setError(''); }
  const save = async () => {
    if (saving) return;
    setError('');
    const result = onSubmit();
    if (typeof result === 'string') { setError(result); return; }
    setSaving(true);
    try { await result; Keyboard.dismiss(); }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Could not save. Please try again.'); }
    finally { setSaving(false); }
  };
  return (
    <View style={styles.card}>
      <Text style={styles.title} accessibilityRole="header">{title}</Text>
      {children}
      {!!error && <Text style={styles.error} accessibilityRole="alert">{error}</Text>}
      <View style={styles.actions}>
        <Button tone="soft" label="Cancel" disabled={saving} onPress={() => { Keyboard.dismiss(); onCancel(); }} style={styles.action} />
        <Button label={saving ? 'Saving…' : 'Save'} disabled={saving} onPress={() => void save()} style={styles.action} />
      </View>
    </View>
  );
}

export function IdentityEditor({ profile, onSave, onCancel }: EditorProps) {
  const [fullName, setFullName] = useState(profile.fullName);
  const [homeCity, setHomeCity] = useState(profile.homeCity);
  const [since, setSince] = useState(String(profile.travellingSince));
  const submit = () => validateProfileDraft({ fullName, homeCity, travellingSince: since, defaultBudget: String(profile.defaultBudget) })
    || onSave({ fullName: normalizeProfileName(fullName), homeCity: homeCity.trim(), travellingSince: Number(since) });
  return (
    <EditorCard title="Personal details" draft={[fullName, homeCity, since]} onCancel={onCancel} onSubmit={submit}>
      <LabelledInput label="Full name" value={fullName} onChangeText={setFullName} maxLength={80} autoFocus autoComplete="name" />
      <LabelledInput label="Home city" value={homeCity} onChangeText={setHomeCity} maxLength={100} />
      <LabelledInput label="Traveling since" value={since} onChangeText={setSince} keyboardType="number-pad" maxLength={4} />
    </EditorCard>
  );
}

const LANGUAGES = [
  { value: 'en-IN', label: 'English' },
  { value: 'hi-IN', label: 'Hindi' },
  { value: 'en-hi', label: 'Hinglish' },
] as const satisfies readonly { value: VoiceLanguage; label: string }[];

export function VoiceEditor({ profile, onSave, onCancel }: EditorProps) {
  const [voice, setVoice] = useState(profile.voiceSettings);
  return (
    <EditorCard title="Voice & language" draft={voice} onCancel={onCancel} onSubmit={() => onSave({ voiceSettings: voice })}>
      <ChoiceGroup label="Voice language" value={voice.language} choices={LANGUAGES}
        onSelect={(language) => setVoice((current) => ({ ...current, language }))} />
      <View style={styles.switchRow}>
        <View style={styles.switchCopy}>
          <Text style={styles.switchLabel}>Speak plan responses</Text>
          <Text style={textStyles.muted}>Read the plan summary and follow-up prompts aloud.</Text>
        </View>
        <Switch
          value={voice.speakResponses}
          onValueChange={(speakResponses) => setVoice((current) => ({ ...current, speakResponses }))}
          trackColor={{ false: '#D3D8DF', true: HomeColors.blue }}
          thumbColor="#FFFFFF"
          accessibilityLabel="Speak plan responses"
        />
      </View>
    </EditorCard>
  );
}

export function TripStyleEditor({ profile, onSave, onCancel }: EditorProps) {
  const [preferences, setPreferences] = useState(profile.travelPreferences);
  return (
    <EditorCard title="Trip style" draft={preferences} onCancel={onCancel} onSubmit={() => onSave({ travelPreferences: preferences })}>
      <TripStyleFields value={preferences} onChange={setPreferences} />
    </EditorCard>
  );
}

export function BudgetEditor({ profile, onSave, onCancel }: EditorProps) {
  const [budget, setBudget] = useState(String(profile.defaultBudget));
  const submit = () => {
    const parsed = parseBudgetInput(budget);
    return parsed.value === null ? parsed.error || 'Enter a valid budget.' : onSave({ defaultBudget: parsed.value });
  };
  return (
    <EditorCard title="Default trip budget" draft={budget} onCancel={onCancel} onSubmit={submit}>
      <LabelledInput label="Default trip budget (₹)" value={budget} onChangeText={setBudget} keyboardType="number-pad" maxLength={12} autoFocus selectTextOnFocus />
    </EditorCard>
  );
}

const styles = StyleSheet.create({
  card: { ...surfaces.card, padding: 18, borderWidth: 1.5, borderColor: HomeColors.blue },
  title: { fontFamily: Outfit.semibold, fontSize: 19, lineHeight: 25, color: HomeColors.ink, marginBottom: 14 },
  error: { fontFamily: Outfit.regular, fontSize: 13, lineHeight: 18, color: HomeColors.error, marginBottom: 12 },
  actions: { flexDirection: 'row', gap: 10 },
  action: { flex: 1 },
  switchRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginBottom: 16, paddingHorizontal: 16, paddingVertical: 14, borderRadius: 20, backgroundColor: HomeColors.background },
  switchCopy: { flex: 1 },
  switchLabel: { fontFamily: Outfit.semibold, fontSize: 15, color: HomeColors.ink, marginBottom: 3 },
});
