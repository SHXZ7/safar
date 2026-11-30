import React, { useState } from 'react';
import { Keyboard, StyleSheet, Text, TextInput, View } from 'react-native';
import { plainInput } from '@/components/auth/auth-theme';
import { Button, Chip, SheetHeader } from '@/components/ui/screen-parts';
import { HomeColors, Outfit } from '@/constants/home-theme';
import { categoryName } from '@/utils/home-cards';
import { homeText } from '@/utils/home-copy';
import type { PlaceFacets } from '@/utils/home-data';
import { DISTANCES, NO_FILTERS, SORTS, type PlaceFilters } from '@/utils/place-query';
import { OverlayPanel } from './overlay-panel';

const toggle = (list: string[], value: string) => list.includes(value) ? list.filter(item => item !== value) : [...list, value];

export function FilterSheet({ visible, filters, facets, homeCity, language, onApply, onClose }: {
  visible: boolean;
  filters: PlaceFilters;
  facets?: PlaceFacets;
  homeCity: string;
  language: string;
  onApply: (filters: PlaceFilters) => void;
  onClose: () => void;
}) {
  const t = (text: string, values?: Record<string, string>) => homeText(language, text, values);
  const [draft, setDraft] = useState(filters);
  const [wasVisible, setWasVisible] = useState(visible);
  // Each opening starts from the filters in force, not from choices abandoned last time.
  if (visible !== wasVisible) {
    setWasVisible(visible);
    if (visible) setDraft(filters);
  }
  const change = (changes: Partial<PlaceFilters>) => setDraft(current => ({ ...current, ...changes }));
  const apply = () => { Keyboard.dismiss(); onApply({ ...draft, near: draft.near.trim() }); onClose(); };

  const counted = (label: string, total: number | undefined) => total === undefined ? label : `${label} · ${total.toLocaleString('en-IN')}`;
  const categories = Object.entries(facets?.categories ?? {}).sort((a, b) => b[1] - a[1]);
  const districts = Object.entries(facets?.districts ?? {}).sort((a, b) => a[0].localeCompare(b[0]));
  const distanceHint = draft.sort !== 'distance' || draft.near.trim() ? ''
    : homeCity ? t('Nearest to {city}, your starting city.', { city: homeCity }) : t('Type a town below to sort by distance.');

  const footer = (
    <View style={styles.actions}>
      <Button tone="soft" label={t('Reset')} accessibilityLabel="Reset filters" onPress={() => setDraft(NO_FILTERS)} />
      <Button label={t('Show places')} accessibilityLabel="Apply filters" onPress={apply} style={styles.apply} />
    </View>
  );

  return (
    <OverlayPanel visible={visible} onClose={onClose} side="bottom" closeLabel="Dismiss filters" followKeyboard footer={footer}>
      <SheetHeader title={t('Filters')} onClose={() => { Keyboard.dismiss(); onClose(); }} closeLabel="Close filters" />

      <Text style={styles.heading}>{t('Sort by')}</Text>
      <View style={styles.chips}>
        {SORTS.map(sort => <Chip key={sort.value} label={t(sort.label)} selected={draft.sort === sort.value} onPress={() => change({ sort: sort.value })} />)}
      </View>
      {!!distanceHint && <Text style={styles.hint}>{distanceHint}</Text>}

      <Text style={styles.heading}>{t('Near a town')}</Text>
      <TextInput
        style={[styles.input, plainInput]}
        value={draft.near}
        onChangeText={near => change({ near })}
        placeholder={t('Town or district, for example Munnar')}
        placeholderTextColor={HomeColors.placeholder}
        maxLength={80}
        autoCorrect={false}
        returnKeyType="done"
        onSubmitEditing={apply}
        accessibilityLabel="Town to search near"
      />
      {!!draft.near.trim() && (
        <View style={[styles.chips, styles.below]}>
          {DISTANCES.map(km => <Chip key={km} label={t('Within {km} km', { km: String(km) })} selected={draft.within === km} onPress={() => change({ within: km })} />)}
        </View>
      )}

      <Text style={styles.heading}>{t('Only show')}</Text>
      <View style={styles.chips}>
        <Chip label={counted(t('With a photo'), facets?.withPhoto)} selected={draft.photo} onPress={() => change({ photo: !draft.photo })} />
        <Chip label={counted(t('Hours on record'), facets?.withHours)} selected={draft.hours} onPress={() => change({ hours: !draft.hours })} />
        <Chip label={counted(t('Free entry'), facets?.free)} selected={draft.fee === 'free'} onPress={() => change({ fee: draft.fee === 'free' ? 'any' : 'free' })} />
        <Chip label={counted(t('Fee on record'), facets?.withFee)} selected={draft.fee === 'known'} onPress={() => change({ fee: draft.fee === 'known' ? 'any' : 'known' })} />
      </View>

      {categories.length > 0 && <>
        <Text style={styles.heading}>{t('Kind of place')}</Text>
        <View style={styles.chips}>
          {categories.map(([category, total]) => <Chip key={category} label={counted(t(categoryName(category)), total)}
            selected={draft.categories.includes(category)} onPress={() => change({ categories: toggle(draft.categories, category) })} />)}
        </View>
      </>}

      {districts.length > 0 && <>
        <Text style={styles.heading}>{t('District')}</Text>
        <View style={styles.chips}>
          {districts.map(([district, total]) => <Chip key={district} label={counted(district, total)}
            selected={draft.districts.includes(district)} onPress={() => change({ districts: toggle(draft.districts, district) })} />)}
        </View>
      </>}
    </OverlayPanel>
  );
}

const styles = StyleSheet.create({
  heading: { fontFamily: Outfit.semibold, fontSize: 16, color: HomeColors.ink, marginTop: 18, marginBottom: 10 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  below: { marginTop: 10 },
  hint: { fontFamily: Outfit.regular, fontSize: 12.5, lineHeight: 18, color: HomeColors.muted, marginTop: 8 },
  input: { minHeight: 52, paddingHorizontal: 18, borderRadius: 26, borderWidth: 1, borderColor: HomeColors.line, backgroundColor: HomeColors.surface, fontFamily: Outfit.regular, fontSize: 16, color: HomeColors.ink },
  actions: { flexDirection: 'row', gap: 10 },
  apply: { flex: 1 },
});
