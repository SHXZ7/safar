import React, { useMemo, useState } from 'react';
import { ActivityIndicator, Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { plainInput } from '@/components/auth/auth-theme';
import { textStyles } from '@/components/home/home-parts';
import { FloatingBottomNav, navBarHeight } from '@/components/navigation/floating-bottom-nav';
import { AppIcon } from '@/components/ui/app-icon';
import { Button, Chip, ScreenHeader, SheetHeader, sheetStyles, surfaces } from '@/components/ui/screen-parts';
import { HomeColors, Outfit, softShadow } from '@/constants/home-theme';
import type { SavedTripItem } from '@/services/api-client';
import { filterPlans, getPlanBudget } from '@/utils/plan-stops';

interface Props {
  trips: SavedTripItem[]; status: string; onCreate: () => void; onOpen: (trip: SavedTripItem) => void;
  onMap: (trip: SavedTripItem) => void; onRemove: (trip: SavedTripItem) => Promise<void>; onRetry: () => void;
}
export function PlansLibrary({ trips, status, onCreate, onOpen, onMap, onRemove, onRetry }: Props) {
  const insets = useSafeAreaInsets();
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<'all' | 'saved' | 'draft'>('all');
  const [sort, setSort] = useState<'saved' | 'name' | 'duration'>('saved');
  const [menu, setMenu] = useState<SavedTripItem | null>(null);
  const [confirm, setConfirm] = useState(false);
  const [removing, setRemoving] = useState(false);
  const [error, setError] = useState('');
  const visible = useMemo(() => filterPlans(trips, query, filter, sort), [trips, query, filter, sort]);
  const closeMenu = () => { if (!removing) { setMenu(null); setConfirm(false); setError(''); } };
  const remove = async () => {
    if (!menu || removing) return;
    setRemoving(true); setError('');
    try { await onRemove(menu); setMenu(null); setConfirm(false); }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Could not remove this plan. Please try again.'); }
    finally { setRemoving(false); }
  };
  return <View style={surfaces.screen}>
    <SafeAreaView style={surfaces.column} edges={['top', 'left', 'right']}>
      <StatusBar style="dark" />
      <ScreenHeader
        eyebrow="GOOD TRIPS START HERE"
        title={<>My Plans<Text style={styles.count}>  {trips.length}</Text></>}
        subtitle="Your ideas, routes and little escapes. All together."
        right={<Button tone="dark" label="+ Plan a trip" accessibilityLabel="Create a new trip plan" onPress={onCreate} disabled={status !== 'ready'} style={styles.create} />}
      />
      {trips.length > 0 && status === 'ready' && <View style={styles.tools}>
        <View style={styles.searchRow}><AppIcon name="search" size={21} color={HomeColors.muted} /><TextInput value={query} onChangeText={setQuery} placeholder="Search destination or starting city"
          placeholderTextColor={HomeColors.placeholder} accessibilityLabel="Search saved plans" style={[styles.search, plainInput]} returnKeyType="search" />
          {!!query && <Pressable accessibilityRole="button" accessibilityLabel="Clear plan search" onPress={() => setQuery('')} style={styles.clear}><AppIcon name="close" size={18} color={HomeColors.muted} /></Pressable>}
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
          {([['saved', 'Saved order'], ['name', 'A–Z'], ['duration', 'Shortest first']] as const).map(([value, label]) => <Chip key={value} label={label} selected={sort === value} onPress={() => setSort(value)} />)}
        </ScrollView>
        {trips.some(trip => trip.status === 'draft') && <View style={styles.filters}>{(['all', 'saved', 'draft'] as const).map(value => <Pressable key={value} accessibilityRole="button" accessibilityState={{ selected: filter === value }} onPress={() => setFilter(value)} style={[styles.statusFilter, value === filter && styles.statusFilterActive]}><Text style={[styles.filterText, value === filter && styles.filterTextActive]}>{value === 'all' ? 'All plans' : value === 'saved' ? 'Saved' : 'Drafts'}</Text></Pressable>)}</View>}
      </View>}
      <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerStyle={[styles.list, { paddingBottom: navBarHeight(insets.bottom) + 24 }]}>
        {status === 'loading' ? <View style={styles.empty}><ActivityIndicator color={HomeColors.blue} /><Text style={styles.subtitle}>Loading your plans…</Text></View>
          : status === 'error' ? <View style={styles.empty}><Text style={styles.emptyTitle}>Your plans couldn’t load</Text><Text style={styles.subtitle}>Please check your connection and try again.</Text><Button tone="dark" label="Retry plans" onPress={onRetry} /></View>
          : !trips.length ? <View style={styles.empty}><View style={styles.emptyIcon}><AppIcon name="sparkle" size={34} color={HomeColors.blue} /></View><Text style={styles.emptyTitle}>Your next story starts here.</Text><Text style={styles.subtitle}>Tell Safar where you’d like to go. Save a plan to keep its itinerary and map together.</Text><Button label="Plan my first trip →" onPress={onCreate} /></View>
          : !visible.length ? <View style={styles.empty}><Text style={styles.emptyTitle}>No plans match this search</Text><Text style={styles.subtitle}>Try another destination or clear your filters.</Text><Button tone="soft" label="Clear search and filters" onPress={() => { setQuery(''); setFilter('all'); }} /></View>
          : visible.map((trip, index) => {
            const budget = trip.plan ? getPlanBudget(trip.plan) : null;
            return <View key={trip.id} style={styles.card}>
              <View style={styles.cardTop}><Text style={styles.cardEyebrow}>PLAN {String(index + 1).padStart(2, '0')} · {trip.duration}</Text><View style={styles.cardTopRight}><Text style={[styles.status, trip.status === 'draft' && styles.draft]}>{trip.status === 'draft' ? 'Draft' : 'Saved'}</Text>
                <Pressable accessibilityRole="button" accessibilityLabel={`More options for ${trip.destination}`} onPress={() => { setMenu(trip); setError(''); }} style={styles.more}><AppIcon name="more" size={22} color={HomeColors.ink} /></Pressable></View></View>
              <Pressable accessibilityRole="button" accessibilityLabel={`Open ${trip.destination} trip`} onPress={() => onOpen(trip)}>
                <Text style={styles.destination}>{trip.destination}</Text>
                <View style={styles.routeRow}><AppIcon name="pin" size={17} color={HomeColors.muted} /><Text style={styles.route}>{trip.plan?.origin || 'Starting point not set'} → {trip.destination}</Text></View>
                <View style={styles.facts}><Text style={styles.fact}>{trip.plan?.travelWindow || 'Dates not set'}</Text><Text style={styles.fact}>{trip.plan?.travelerCount ? `${trip.plan.travelerCount} ${trip.plan.travelerCount === 1 ? 'traveler' : 'travelers'}` : 'Travelers not set'}</Text></View>
                {!!trip.plan?.travelStyle && <Text style={styles.travelStyle} numberOfLines={2}>{trip.plan.travelStyle}</Text>}
                <View style={styles.costRow}><View style={styles.costCopy}><Text style={textStyles.eyebrow}>BUDGET LIMIT</Text><Text style={styles.cost}>{budget?.limit ? `₹${budget.limit.toLocaleString('en-IN')}` : trip.cost}</Text></View>
                  <Text style={styles.estimate}>{budget?.estimate ? `Estimated ~₹${budget.estimate.toLocaleString('en-IN')}` : 'Costs to confirm'}</Text></View>
              </Pressable>
              <View style={styles.cardFooter}><Button label="View itinerary" accessibilityLabel={`View itinerary for ${trip.destination}`} onPress={() => onOpen(trip)} style={styles.cardAction} />
                {trip.plan && <Button tone="soft" icon="map" label="View map" accessibilityLabel={`View ${trip.destination} on map`} onPress={() => onMap(trip)} style={styles.cardAction} />}</View>
            </View>;
          })}
      </ScrollView>
    </SafeAreaView>
    <FloatingBottomNav activeTab="trips" bottomInset={insets.bottom} />
    <Modal transparent animationType="slide" visible={!!menu} onRequestClose={closeMenu}>
      <View style={sheetStyles.overlay}><Pressable style={sheetStyles.backdrop} accessibilityRole="button" accessibilityLabel="Close plan options" onPress={closeMenu} />
        <View style={[sheetStyles.sheet, styles.sheet, { paddingBottom: 24 + insets.bottom }]} accessibilityViewIsModal>
          <View style={sheetStyles.grabber} />
          <SheetHeader eyebrow={confirm ? 'REMOVE SAVED PLAN?' : 'PLAN OPTIONS'} title={menu?.destination || ''} onClose={closeMenu} closeLabel="Close options" />
          {confirm ? <><Text style={textStyles.muted}>This removes the plan from your saved trips.</Text><Button tone="danger" label={removing ? 'Removing…' : 'Remove plan'} accessibilityLabel="Confirm remove plan" disabled={removing} onPress={() => void remove()} /></>
            : <><Button label="View itinerary" onPress={() => { if (menu) onOpen(menu); closeMenu(); }} />
              {menu?.plan && <Button tone="soft" label="View on map" onPress={() => { onMap(menu); closeMenu(); }} />}
              <Button tone="danger" label="Remove saved plan" onPress={() => setConfirm(true)} /></>}
          {!!error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
          <Button tone="plain" label="Cancel" disabled={removing} onPress={closeMenu} />
        </View>
      </View>
    </Modal>
  </View>;
}
const styles = StyleSheet.create({
  count: { fontFamily: Outfit.regular, fontSize: 18, color: HomeColors.muted },
  create: { minHeight: 44, paddingHorizontal: 16 },
  tools: { marginTop: 10, marginBottom: 6 },
  searchRow: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 52, marginHorizontal: 24, paddingLeft: 18, paddingRight: 8, borderRadius: 26, backgroundColor: HomeColors.surface, ...softShadow },
  search: { flex: 1, minWidth: 0, minHeight: 44, paddingVertical: 0, fontFamily: Outfit.regular, fontSize: 16, color: HomeColors.ink },
  clear: { width: 42, height: 44, alignItems: 'center', justifyContent: 'center' },
  chipRow: { gap: 10, paddingHorizontal: 24, paddingTop: 12, paddingBottom: 2 },
  filters: { flexDirection: 'row', gap: 12, marginTop: 4, paddingHorizontal: 24 },
  statusFilter: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 8, borderBottomWidth: 2.5, borderBottomColor: 'transparent' },
  statusFilterActive: { borderBottomColor: HomeColors.blue },
  filterText: { fontFamily: Outfit.medium, fontSize: 14, color: HomeColors.muted },
  filterTextActive: { color: HomeColors.ink },
  list: { paddingHorizontal: 24, paddingTop: 12, gap: 16 },
  card: { ...surfaces.card, paddingHorizontal: 18, paddingTop: 8, paddingBottom: 16 },
  cardTop: { minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 6, marginRight: -8 },
  cardEyebrow: { ...textStyles.eyebrow, flexShrink: 1 },
  cardTopRight: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  status: { overflow: 'hidden', paddingHorizontal: 11, paddingVertical: 4, borderRadius: 12, backgroundColor: HomeColors.blueTint, fontFamily: Outfit.semibold, fontSize: 11, color: HomeColors.blue },
  draft: { backgroundColor: HomeColors.warnTint, color: HomeColors.warn },
  more: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  destination: { fontFamily: Outfit.semibold, fontSize: 25, lineHeight: 32, color: HomeColors.ink },
  routeRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4 },
  route: { flex: 1, fontFamily: Outfit.regular, fontSize: 13.5, lineHeight: 19, color: HomeColors.muted },
  facts: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 14 },
  fact: { overflow: 'hidden', paddingHorizontal: 12, paddingVertical: 7, borderRadius: 16, borderWidth: 1, borderColor: HomeColors.line, fontFamily: Outfit.medium, fontSize: 12.5, color: HomeColors.ink },
  travelStyle: { fontFamily: Outfit.regular, fontSize: 13.5, lineHeight: 20, color: HomeColors.muted, marginTop: 12 },
  costRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 10, marginTop: 16 },
  costCopy: { flex: 1 },
  cost: { fontFamily: Outfit.bold, fontSize: 23, lineHeight: 30, color: HomeColors.ink, marginTop: 2 },
  estimate: { maxWidth: '48%', textAlign: 'right', fontFamily: Outfit.regular, fontSize: 12.5, lineHeight: 18, color: HomeColors.muted },
  cardFooter: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 14 },
  cardAction: { flexGrow: 1, flexBasis: 128, paddingHorizontal: 12 },
  empty: { ...surfaces.card, alignItems: 'center', paddingVertical: 36, paddingHorizontal: 22, gap: 14, marginTop: 8 },
  emptyIcon: { width: 76, height: 76, borderRadius: 38, alignItems: 'center', justifyContent: 'center', backgroundColor: HomeColors.blueTint },
  emptyTitle: { fontFamily: Outfit.semibold, fontSize: 20, lineHeight: 27, textAlign: 'center', color: HomeColors.ink },
  subtitle: { fontFamily: Outfit.regular, fontSize: 14, lineHeight: 21, textAlign: 'center', color: HomeColors.muted },
  sheet: { gap: 10 },
  error: { fontFamily: Outfit.regular, fontSize: 13, lineHeight: 18, color: HomeColors.error },
});
