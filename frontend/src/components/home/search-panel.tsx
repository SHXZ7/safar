import React, { useCallback, useEffect, useRef, useState } from 'react';
import { BackHandler, Keyboard, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router, useFocusEffect } from 'expo-router';
import { plainInput } from '@/components/auth/auth-theme';
import { AppIcon } from '@/components/ui/app-icon';
import { HomeColors, Outfit, softShadow } from '@/constants/home-theme';
import { useAuth } from '@/context/auth-state';
import { usePlacePage } from '@/hooks/use-place-page';
import { getApiBaseUrl } from '@/services/voice-agent';
import { homeText } from '@/utils/home-copy';
import { explainPlaces, type HomeDestination } from '@/utils/home-data';
import { placePageUrl } from '@/utils/place-query';
import { searchSavedTrips } from '@/utils/place-search';
import { RoundButton, StateCard, textStyles } from './home-parts';
import { Pagination } from './pagination';
import { PhotoRowCard } from './place-cards';
import { SavedPlanCard } from './saved-plan-card';

/** The pause in typing after which the server is asked. */
const TYPING_PAUSE = 300;

interface SearchPanelProps {
  canPlan: boolean;
  onClose: () => void;
  onSelectPlace: (place: HomeDestination & { reason: string }) => void;
}

/** A full-screen search over the catalog, one page at a time, and saved plans. Mounted only while open. */
export function SearchPanel({ canPlan, onClose, onSelectPlace }: SearchPanelProps) {
  const insets = useSafeAreaInsets();
  const { profile } = useAuth();
  const language = profile.voiceSettings.language;
  const t = (text: string, values?: Record<string, string>) => homeText(language, text, values);
  const [query, setQuery] = useState('');
  const [asked, setAsked] = useState('');
  const [pageNumber, setPageNumber] = useState(1);
  const scroll = useRef<React.ComponentRef<typeof ScrollView>>(null);

  useEffect(() => {
    const timer = setTimeout(() => setAsked(query.trim()), query.trim() ? TYPING_PAUSE : 0);
    return () => clearTimeout(timer);
  }, [query]);

  const { activities, budgetStyle } = profile.travelPreferences;
  const { page, status, reload } = usePlacePage(placePageUrl(getApiBaseUrl(), {
    query: asked, page: pageNumber, interests: activities, homeCity: profile.homeCity, budgetStyle,
  }));
  const waiting = asked !== query.trim() || status === 'loading';
  const results = waiting || !page ? [] : explainPlaces(page.destinations, activities, { homeCity: profile.homeCity, budgetStyle, language });
  // Saved plans are few and already on the phone, so they sit above the first page.
  const trips = canPlan && pageNumber === 1 ? searchSavedTrips(query, profile.savedTrips) : [];

  const type = (text: string) => { setQuery(text); setPageNumber(1); };
  const turn = (next: number) => { Keyboard.dismiss(); setPageNumber(next); scroll.current?.scrollTo({ y: 0, animated: false }); };

  const close = useCallback(() => { Keyboard.dismiss(); onClose(); }, [onClose]);
  useFocusEffect(useCallback(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => { close(); return true; });
    return () => subscription.remove();
  }, [close]));

  return (
    <Animated.View entering={FadeIn.duration(180)} style={[styles.panel, { paddingTop: insets.top + 10 }]} accessibilityViewIsModal>
      <View style={styles.bar}>
        <RoundButton icon="back" label="Close search" onPress={close} />
        <View style={styles.field}>
          <AppIcon name="search" size={20} color={HomeColors.muted} />
          <TextInput
            autoFocus
            style={[styles.input, plainInput]}
            value={query}
            onChangeText={type}
            placeholder={t('Search a place, town or activity')}
            placeholderTextColor={HomeColors.placeholder}
            returnKeyType="search"
            autoCorrect={false}
            maxLength={80}
            accessibilityLabel="Search places"
          />
          {!!query && (
            <Pressable style={styles.clear} onPress={() => type('')} accessibilityRole="button" accessibilityLabel="Clear search">
              <AppIcon name="close" size={18} color={HomeColors.muted} />
            </Pressable>
          )}
        </View>
      </View>
      <ScrollView
        ref={scroll}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.results, { paddingBottom: insets.bottom + 24 }]}>
        {trips.length > 0 && <Text style={textStyles.eyebrow}>{t('SAVED PLAN')}</Text>}
        {trips.map(trip => (
          <SavedPlanCard
            key={trip.id}
            destination={trip.destination}
            eyebrow={t('SAVED PLAN')}
            lines={[trip.duration]}
            onPress={() => { close(); router.replace({ pathname: '/trips', params: { tripId: trip.id } }); }}
          />
        ))}
        {results.length > 0 && <Text style={textStyles.eyebrow}>{`${t('Places to explore').toUpperCase()} · ${page!.total.toLocaleString('en-IN')}`}</Text>}
        {results.map(place => (
          <PhotoRowCard
            key={place.id}
            imageId={place.id}
            photo={place.photo}
            eyebrow={place.area}
            title={place.name}
            lines={[]}
            onPress={() => { Keyboard.dismiss(); onSelectPlace(place); }}
            accessibilityLabel={`Open ${place.name}, ${place.area}`}
          />
        ))}
        {!waiting && page && <Pagination page={page.page} totalPages={page.totalPages} language={language} onChange={turn} />}
        {waiting ? <StateCard title={t('Finding places in our planning catalog…')} />
          : status === 'error' ? <StateCard title={t('Suggestions couldn’t load.')} text={t('Check your connection, then try again.')} action={t('Retry suggestions →')} onAction={reload} />
            : results.length === 0 && trips.length === 0 && <StateCard title={t('No places match “{query}”.', { query: asked })} />}
      </ScrollView>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  panel: { ...StyleSheet.absoluteFill, zIndex: 15, backgroundColor: HomeColors.background },
  bar: { flexDirection: 'row', alignItems: 'center', gap: 10, width: '100%', maxWidth: 620, alignSelf: 'center', paddingHorizontal: 22 },
  field: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 50, paddingLeft: 16, paddingRight: 6, borderRadius: 25, backgroundColor: HomeColors.surface, ...softShadow },
  input: { flex: 1, minWidth: 0, paddingVertical: 8, fontFamily: Outfit.regular, fontSize: 16, color: HomeColors.ink },
  clear: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  results: { width: '100%', maxWidth: 620, alignSelf: 'center', paddingHorizontal: 24, paddingTop: 20, gap: 12 },
});
