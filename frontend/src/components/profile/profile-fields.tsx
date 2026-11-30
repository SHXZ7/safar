// Form pieces shared by the first-time setup and the editors on the Profile screen.
import React from 'react';
import { StyleSheet, Text, TextInput, View, type TextInputProps } from 'react-native';
import { plainInput } from '@/components/auth/auth-theme';
import { Chip } from '@/components/ui/screen-parts';
import { HomeColors, Outfit } from '@/constants/home-theme';
import type { ActivityPreference, TravelPreferences } from '@/utils/profile-settings';

export function LabelledInput({ label, ...input }: { label: string } & TextInputProps) {
  return (
    <View style={styles.group}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        placeholderTextColor={HomeColors.placeholder}
        accessibilityLabel={label}
        {...input}
        style={[styles.input, plainInput]}
      />
    </View>
  );
}

export function ChoiceGroup<T extends string>({ label, value, choices, onSelect }:
  { label: string; value: T; choices: readonly { value: T; label: string }[]; onSelect: (value: T) => void }) {
  return (
    <View style={styles.group}>
      <Text style={styles.label}>{label}</Text>
      <View style={styles.choices}>
        {choices.map((choice) => (
          <Chip key={choice.value} label={choice.label} selected={choice.value === value} onPress={() => onSelect(choice.value)} />
        ))}
      </View>
    </View>
  );
}

const STAYS = [
  { value: 'homestay', label: 'Homestay' },
  { value: 'hotel', label: 'Hotel' },
  { value: 'mixed', label: 'Either' },
] as const;

const TRANSPORT = [
  { value: 'train', label: 'Train' },
  { value: 'bus', label: 'Bus' },
  { value: 'cab', label: 'Cab' },
  { value: 'mixed', label: 'Flexible' },
] as const;

const BUDGET_STYLES = [
  { value: 'backpacker', label: 'Backpacker' },
  { value: 'comfortable', label: 'Comfortable' },
  { value: 'premium', label: 'Premium' },
] as const;

const ACTIVITIES: { value: ActivityPreference; label: string }[] = [
  { value: 'trek', label: 'Treks' },
  { value: 'nature', label: 'Nature' },
  { value: 'culture', label: 'Culture' },
  { value: 'food', label: 'Food' },
];

export function TripStyleFields({ value, onChange }:
  { value: TravelPreferences; onChange: (next: TravelPreferences) => void }) {
  const toggle = (activity: ActivityPreference) => onChange({
    ...value,
    activities: value.activities.includes(activity)
      ? value.activities.filter((item) => item !== activity)
      : [...value.activities, activity],
  });
  return (
    <>
      <ChoiceGroup label="Stay preference" value={value.accommodation} choices={STAYS}
        onSelect={(accommodation) => onChange({ ...value, accommodation })} />
      <ChoiceGroup label="Transport preference" value={value.transport} choices={TRANSPORT}
        onSelect={(transport) => onChange({ ...value, transport })} />
      <ChoiceGroup label="Budget style" value={value.budgetStyle} choices={BUDGET_STYLES}
        onSelect={(budgetStyle) => onChange({ ...value, budgetStyle })} />
      <View style={styles.group}>
        <Text style={styles.label}>Activities</Text>
        <View style={styles.choices}>
          {ACTIVITIES.map((activity) => (
            <Chip key={activity.value} label={activity.label} selected={value.activities.includes(activity.value)} onPress={() => toggle(activity.value)} />
          ))}
        </View>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  group: { marginBottom: 16 },
  label: { fontFamily: Outfit.medium, fontSize: 13.5, color: HomeColors.ink, marginBottom: 8 },
  input: { minHeight: 52, paddingHorizontal: 18, borderRadius: 26, borderWidth: 1, borderColor: HomeColors.line, backgroundColor: HomeColors.surface, fontFamily: Outfit.regular, fontSize: 16, color: HomeColors.ink },
  choices: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
});
