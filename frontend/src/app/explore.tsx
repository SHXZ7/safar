import React, { useRef, useState } from 'react';
import { ActivityIndicator, FlatList, Platform, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View, type GestureResponderEvent } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Redirect, router } from 'expo-router';
import { Image } from 'expo-image';
import { DestinationDetailsSheet } from '@/components/dashboard/destination-details-sheet';
import { FilterSheet } from '@/components/home/filter-sheet';
import { RoundButton, StateCard, textStyles } from '@/components/home/home-parts';
import { MenuDrawer } from '@/components/home/menu-drawer';
import { OverlayPanel } from '@/components/home/overlay-panel';
import { Pagination } from '@/components/home/pagination';
import { PlaceCard } from '@/components/home/place-cards';
import { PlannerSheet } from '@/components/home/planner-sheet';
import { SearchPanel } from '@/components/home/search-panel';
import { VOICE_BUTTON_SIZE, VoiceButton } from '@/components/home/voice-button';
import { FloatingBottomNav, navBarHeight } from '@/components/navigation/floating-bottom-nav';
import { ProfilePreviewSheet } from '@/components/profile-preview-sheet';
import { AppIcon } from '@/components/ui/app-icon';
import { DESTINATION_IMAGES } from '@/constants/destination-images';
import { HomeColors, Outfit } from '@/constants/home-theme';
import { useAuth } from '@/context/auth-state';
import { useFavourites } from '@/hooks/use-favourites';
import { usePlacePage } from '@/hooks/use-place-page';
import { getApiBaseUrl } from '@/services/voice-agent';
import { categoryName } from '@/utils/home-cards';
import { homeText } from '@/utils/home-copy';
import { buildDestinationPrompt, buildHomeIdentity, buildPlanningPrompt, explainPlaces, type DestinationFilter, type HomeDestination } from '@/utils/home-data';
import { openPlanner } from '@/utils/open-voice';
import { activeFilters, countFilters, NO_FILTERS, placePageUrl, type PlaceFilters } from '@/utils/place-query';

const FILTERS: { id: DestinationFilter; label: string; imageId: string }[] = [
  { id: 'all', label: 'All places', imageId: 'osm_node_2013145760' },
  { id: 'beach', label: 'Coast', imageId: 'osm_node_312999730' },
  { id: 'nature', label: 'Nature', imageId: 'osm_node_582568263' },
  { id: 'day-trip', label: 'Day trip', imageId: 'osm_node_2013145764' },
  { id: 'food', label: 'Food & streets', imageId: 'osm_node_289607576' },
  { id: 'culture', label: 'Culture', imageId: 'osm_node_600348749' },
];

type Panel = 'planner' | 'search' | 'menu' | 'alerts' | 'filters' | null;

export default function DashboardScreen() {
  const { user, profile, isDemoSession, profileStatus, refreshProfile, isProfileSetupDue } = useAuth();
  const insets = useSafeAreaInsets();
  const language = profile.voiceSettings.language;
  const t = (text: string, values?: Record<string, string | number>) => homeText(language, text, values);
  const { name } = buildHomeIdentity(profile.fullName, new Date().getHours(), language);
  const [filter, setFilter] = useState<DestinationFilter>('all');
  const [filters, setFilters] = useState<PlaceFilters>(NO_FILTERS);
  const [pageNumber, setPageNumber] = useState(1);
  const [selectedPlace, setSelectedPlace] = useState<(HomeDestination & { reason: string }) | null>(null);
  const [showProfile, setShowProfile] = useState(false);
  const [panel, setPanel] = useState<Panel>(null);
  const [refreshing, setRefreshing] = useState(false);
  const listRef = useRef<FlatList<HomeDestination & { reason: string }>>(null);
  const pendingLaunch = useRef<(() => void) | null>(null);
  const canPlan = profileStatus === 'ready' && profile.userId === user?.id;
  const favourites = useFavourites(canPlan && !isDemoSession && user ? user.id : null);
  const { activities, budgetStyle } = profile.travelPreferences;
  // Waiting for the profile avoids asking twice, once without the traveller's preferences.
  const places = usePlacePage(profileStatus === 'loading' ? null : placePageUrl(getApiBaseUrl(), {
    page: pageNumber, theme: filter, filters, interests: activities, homeCity: profile.homeCity, budgetStyle,
  }));
  const facets = places.last?.facets;
  const suggestions = explainPlaces(places.page?.destinations || [], activities, { homeCity: profile.homeCity, budgetStyle, language });
  const themes = FILTERS.filter(item => item.id === 'all' || item.id === 'day-trip' || !facets || (facets.themes[item.id] || 0) > 0);
  const applied = activeFilters(filters, category => t(categoryName(category)));
  const closePanel = () => setPanel(null);
  const showTop = () => listRef.current?.scrollToOffset({ offset: 0, animated: false });
  // Any new choice starts again from the first page.
  const chooseTheme = (next: DestinationFilter) => { setFilter(next); setPageNumber(1); };
  const chooseFilters = (next: PlaceFilters) => { setFilters(next); setPageNumber(1); showTop(); };
  const clearAll = () => { chooseTheme('all'); chooseFilters(NO_FILTERS); };
  const turnPage = (next: number) => { setPageNumber(next); showTop(); };

  // iOS can only open another screen once the place page has finished closing.
  const leavePlacePage = (launch: () => void) => {
    setSelectedPlace(null);
    if (Platform.OS === 'ios') pendingLaunch.current = launch;
    else launch();
  };
  const planSelectedPlace = (event: GestureResponderEvent) => {
    if (!selectedPlace || !canPlan) return;
    const options = { initialPrompt: buildPlanningPrompt(buildDestinationPrompt(selectedPlace), filter), inputMode: 'text' as const,
      revealX: event.nativeEvent.pageX, revealY: event.nativeEvent.pageY };
    setPanel(null);
    leavePlacePage(() => openPlanner(options));
  };
  const refresh = async () => {
    setRefreshing(true);
    places.reload();
    try { await refreshProfile(); }
    finally { setRefreshing(false); }
  };
  const showRegion = () => {
    clearAll();
    setPanel(null);
  };

  const header = (
    <View>
      <View style={styles.topBar}>
        <RoundButton icon="menu" label="Menu" onPress={() => setPanel('menu')} />
        <View style={styles.topRight}>
          <RoundButton icon="search" label="Search places" onPress={() => setPanel('search')} />
          <RoundButton icon="bell" label="Trip alerts" dot={canPlan && profile.tripAlertsEnabled} onPress={() => setPanel('alerts')} />
        </View>
      </View>
      <Text style={styles.greeting} accessibilityRole="header">{name ? t('Hi, {name} 👋', { name }) : t('Hi there 👋')}</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
        {themes.map(item => {
          const selected = filter === item.id;
          return (
            <Pressable key={item.id} style={[styles.chip, selected && styles.chipSelected]} onPress={() => chooseTheme(item.id)} accessibilityRole="button" accessibilityState={{ selected }} accessibilityLabel={t(item.label)}>
              <Image source={DESTINATION_IMAGES[item.imageId].source as number} style={styles.chipPhoto} contentFit="cover" />
              <Text style={styles.chipText}>{t(item.label)}</Text>
            </Pressable>
          );
        })}
      </ScrollView>
      <View style={styles.toolbar}>
        <Text style={styles.count} accessibilityLiveRegion="polite">
          {places.page ? t(places.page.total === 1 ? '{total} place' : '{total} places', { total: places.page.total.toLocaleString('en-IN') }) : t('Finding places…')}
        </Text>
        <Pressable style={[styles.filterButton, countFilters(filters) > 0 && styles.filterButtonOn]} onPress={() => setPanel('filters')} accessibilityRole="button" accessibilityLabel="Filters">
          <AppIcon name="tune" size={20} color={countFilters(filters) > 0 ? '#FFFFFF' : HomeColors.ink} />
          <Text style={[styles.filterText, countFilters(filters) > 0 && styles.filterTextOn]}>{t('Filters')}{countFilters(filters) > 0 ? ` · ${countFilters(filters)}` : ''}</Text>
        </Pressable>
      </View>
      {applied.length > 0 && (
        <View style={styles.applied}>
          {applied.map(item => {
            const label = t(item.label, item.values);
            return (
              <Pressable key={item.id} style={styles.appliedChip} onPress={() => chooseFilters(item.without)} accessibilityRole="button" accessibilityLabel={`Remove filter ${label}`}>
                <Text style={styles.appliedText}>{label}</Text>
                <AppIcon name="close" size={15} color={HomeColors.blue} />
              </Pressable>
            );
          })}
          <Pressable style={styles.clearAll} onPress={() => chooseFilters(NO_FILTERS)} accessibilityRole="button" accessibilityLabel="Clear all filters">
            <Text style={textStyles.link}>{t('Clear all')}</Text>
          </Pressable>
        </View>
      )}
      {places.page?.distanceFrom && <Text style={styles.measured}>{t('Distances are straight lines from {town}.', { town: places.page.distanceFrom })}</Text>}
      {profileStatus === 'error' && (
        <View style={styles.notice}>
          <StateCard warn title={t('We couldn’t load your account.')} text={t('Retry to see your saved trips and use your own planning preferences.')} action={t('Retry profile →')} onAction={() => void refreshProfile()} />
        </View>
      )}
    </View>
  );

  const empty = (
    <View style={styles.inset}>
      {places.status === 'loading' ? (
        <View style={styles.loading}><ActivityIndicator color={HomeColors.blue} /><Text style={textStyles.muted}>{t('Finding places in our planning catalog…')}</Text></View>
      ) : places.status === 'error' ? (
        <StateCard title={t('Suggestions couldn’t load.')} text={t('Check your connection, then try again.')} action={t('Retry suggestions →')} onAction={places.reload} />
      ) : places.page?.unknownTown ? (
        <StateCard title={t('We don’t know a town called “{town}”.', { town: filters.near })} text={t('Check the spelling, or choose a district instead.')} action={t('Change filters →')} onAction={() => setPanel('filters')} />
      ) : (
        <StateCard title={t('No places match this filter yet.')} action={t('Explore all supported places →')} onAction={clearAll} />
      )}
    </View>
  );

  // A new traveler is asked who they are before seeing the home screen.
  if (isProfileSetupDue) return <Redirect href="/setup" />;

  return (
    <View style={styles.screen}>
      <View style={styles.screen} accessibilityElementsHidden={!!panel} importantForAccessibility={panel ? 'no-hide-descendants' : 'auto'} aria-hidden={!!panel}>
        <SafeAreaView style={styles.shell} edges={['top', 'left', 'right']}>
          <FlatList
            ref={listRef}
            data={suggestions}
            keyExtractor={place => place.id}
            renderItem={({ item }) => (
              <View style={styles.inset}>
                <PlaceCard place={item} language={language} saved={favourites.ids.includes(item.id)} onToggleSaved={() => favourites.toggle(item.id)} onPress={() => setSelectedPlace(item)} />
              </View>
            )}
            ListHeaderComponent={header}
            ListEmptyComponent={empty}
            ListFooterComponent={places.page && places.page.totalPages > 1
              ? <View style={styles.inset}><Pagination page={places.page.page} totalPages={places.page.totalPages} language={language} onChange={turnPage} /></View> : undefined}
            contentContainerStyle={[styles.list, { paddingBottom: navBarHeight(insets.bottom) + VOICE_BUTTON_SIZE + 28 }]}
            showsVerticalScrollIndicator={false}
            refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={HomeColors.blue} />}
          />
        </SafeAreaView>
        <VoiceButton bottom={navBarHeight(insets.bottom) + 14} onPress={() => setPanel('planner')} />
        <FloatingBottomNav activeTab="home" bottomInset={insets.bottom} />
      </View>

      {panel === 'search' && (
        <SearchPanel canPlan={canPlan} onClose={closePanel} onSelectPlace={setSelectedPlace} />
      )}

      <PlannerSheet visible={panel === 'planner'} onClose={closePanel} canPlan={canPlan} filter={filter} />
      <FilterSheet visible={panel === 'filters'} filters={filters} facets={facets} homeCity={profile.homeCity} language={language} onApply={chooseFilters} onClose={closePanel} />
      <MenuDrawer visible={panel === 'menu'} onClose={closePanel} canPlan={canPlan} regions={places.last?.regions || []}
        onPreviewProfile={() => { setPanel(null); setShowProfile(true); }} onSelectRegion={showRegion} />
      <OverlayPanel visible={panel === 'alerts'} onClose={closePanel} side="bottom" closeLabel="Close trip alerts">
        <StateCard
          title={t('Trip alerts')}
          text={!canPlan ? t('Load your profile to personalize a plan.')
            : `${profile.tripAlertSummary} · ${profile.tripAlertsEnabled ? t('Alerts are on for your account.') : t('Alerts are off.')}`}
          action={canPlan ? t('Manage in Profile →') : undefined}
          onAction={() => { setPanel(null); router.replace('/profile'); }}
        />
      </OverlayPanel>
      <DestinationDetailsSheet language={language} place={selectedPlace} reason={selectedPlace?.reason} canPlan={canPlan} saved={!!selectedPlace && favourites.ids.includes(selectedPlace.id)} onToggleSaved={() => { if (selectedPlace) favourites.toggle(selectedPlace.id); }}
        onMessage={() => { setPanel(null); leavePlacePage(() => router.replace('/chat')); }}
        onClose={() => setSelectedPlace(null)} onPlan={planSelectedPlace} onDismiss={() => { const launch = pendingLaunch.current; pendingLaunch.current = null; launch?.(); }} />
      <ProfilePreviewSheet visible={showProfile} profile={profile} onClose={() => setShowProfile(false)} onEdit={() => { setShowProfile(false); router.push('/profile'); }} />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: HomeColors.background },
  shell: { flex: 1, width: '100%', maxWidth: 620, alignSelf: 'center' },
  list: { gap: 16 },
  inset: { paddingHorizontal: 24 },
  topBar: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 22, paddingTop: 10 },
  topRight: { flexDirection: 'row', gap: 12 },
  greeting: { marginTop: 22, paddingHorizontal: 24, fontFamily: Outfit.semibold, fontSize: 29, lineHeight: 38, color: HomeColors.ink },
  chips: { gap: 13, paddingHorizontal: 22, paddingTop: 20, paddingBottom: 8 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 9, height: 52, paddingLeft: 3, paddingRight: 18, borderRadius: 26, borderWidth: 1, borderColor: HomeColors.line, backgroundColor: '#F8F9FA' },
  chipSelected: { borderWidth: 1.5, borderColor: HomeColors.blue, paddingLeft: 2.5, paddingRight: 17.5 },
  chipPhoto: { width: 44, height: 44, borderRadius: 22 },
  chipText: { fontFamily: Outfit.medium, fontSize: 16, color: HomeColors.ink },
  toolbar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, paddingHorizontal: 24, paddingTop: 6 },
  count: { flex: 1, fontFamily: Outfit.medium, fontSize: 14.5, color: HomeColors.muted },
  filterButton: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 44, paddingHorizontal: 18, borderRadius: 22, borderWidth: 1, borderColor: HomeColors.line, backgroundColor: HomeColors.surface },
  filterButtonOn: { backgroundColor: HomeColors.ink, borderColor: HomeColors.ink },
  filterText: { fontFamily: Outfit.semibold, fontSize: 14.5, color: HomeColors.ink },
  filterTextOn: { color: '#FFFFFF' },
  applied: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8, paddingHorizontal: 24, paddingTop: 10 },
  appliedChip: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 36, paddingHorizontal: 13, borderRadius: 18, backgroundColor: HomeColors.blueTint },
  appliedText: { fontFamily: Outfit.medium, fontSize: 13.5, color: HomeColors.blue },
  clearAll: { minHeight: 36, justifyContent: 'center', paddingHorizontal: 4 },
  measured: { paddingHorizontal: 24, paddingTop: 10, fontFamily: Outfit.regular, fontSize: 12.5, color: HomeColors.muted },
  notice: { paddingHorizontal: 24, paddingTop: 10 },
  loading: { height: 293, borderRadius: 25, alignItems: 'center', justifyContent: 'center', gap: 14, backgroundColor: '#E6EAEE' },
});
