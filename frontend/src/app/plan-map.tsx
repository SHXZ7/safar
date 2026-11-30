import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Linking, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { usePlanMap, useResolvedPlan } from '@/context/plan-map-context';
import { RoundButton } from '@/components/home/home-parts';
import { PlanMapCanvas } from '@/components/plan/plan-map-canvas';
import { Button, Chip } from '@/components/ui/screen-parts';
import { HomeColors, Outfit, softShadow } from '@/constants/home-theme';
import { dayColor, destinationCentre, isMappedStop, stopDirectionsUrl } from '@/utils/plan-stops';
import type { TripPlanResult } from '@/utils/plan-diff';

const KERALA = { latitude: 10.45, longitude: 76.35, span: 4.5 };

const back = () => { if (router.canGoBack()) router.back(); else router.replace('/trips'); };
export default function PlanMapScreen() {
  const { session } = usePlanMap();
  if (!session) return <SafeAreaView style={styles.safe}>
    <StatusBar style="dark" /><View style={styles.empty}><Text style={styles.title}>Open a plan to see its map</Text>
      <Text style={styles.muted}>Choose a saved trip or generate an itinerary first.</Text>
      <Button tone="dark" label="Back to plans" onPress={back} />
    </View></SafeAreaView>;
  return <MapBody sourcePlan={session.plan} day={session.day} selectedId={session.stopId} />;
}
function MapBody({ sourcePlan, day, selectedId }: { sourcePlan: TripPlanResult; day: number; selectedId?: string }) {
  const { plan, catalogStatus, retry } = useResolvedPlan(sourcePlan);
  const { selectMapStop, places } = usePlanMap();
  const { width } = useWindowDimensions();
  const cards = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const cardWidth = Math.min(width - 44, 360);
  const [fitKey, setFitKey] = useState(0);
  const [reload, setReload] = useState(0);
  const [mapStatus, setMapStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [directionsError, setDirectionsError] = useState('');
  const allStops = useMemo(() => plan.itinerary.flatMap(item => item.stops || []), [plan]);
  const stops = useMemo(() => allStops.filter(stop => day === 0 || stop.day === day), [allStops, day]);
  const mapped = useMemo(() => stops.filter(isMappedStop), [stops]);
  // With nothing to pin, the map still shows the part of Kerala the trip is about.
  const centre = useMemo(() => {
    const town = destinationCentre(plan.destination, places);
    return town ? { ...town, span: .15 } : KERALA;
  }, [plan.destination, places]);
  const selected = stops.find(stop => stop.id === selectedId) || mapped[0] || stops[0];
  const select = useCallback((id: string) => {
    const stop = stops.find(item => item.id === id);
    if (stop) selectMapStop(day, id);
  }, [stops, selectMapStop, day]);
  useEffect(() => {
    const index = stops.findIndex(stop => stop.id === selected?.id);
    if (index >= 0) cards.current?.scrollTo({ x: index * (cardWidth + 10), animated: true });
  }, [selected?.id, stops, cardWidth]);
  const chooseDay = (value: number) => {
    const first = allStops.find(stop => (value === 0 || stop.day === value) && isMappedStop(stop));
    selectMapStop(value, first?.id);
    setDirectionsError('');
  };
  const directions = async () => {
    if (!selected || !isMappedStop(selected)) return;
    try { setDirectionsError(''); await Linking.openURL(stopDirectionsUrl(selected)); }
    catch { setDirectionsError('Could not open directions. Please try again.'); }
  };
  return <SafeAreaView style={styles.safe} edges={['top', 'bottom', 'left', 'right']}>
    <StatusBar style="dark" />
    <View style={styles.header}>
      <RoundButton icon="back" label="Back to itinerary" onPress={back} />
      <View style={styles.heading}><Text style={styles.eyebrow}>YOUR TRIP, MAPPED</Text><Text style={styles.title} numberOfLines={2}>{plan.destination}</Text></View>
    </View>
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.filters} contentContainerStyle={styles.filterContent}>
      {[0, ...plan.itinerary.map(item => item.day)].map(value => <Chip key={value} label={value ? `Day ${value}` : 'All days'} selected={day === value}
        accessibilityLabel={value ? `Map day ${value}` : 'Map all days'} dotColor={value > 0 ? dayColor(value) : undefined}
        onPress={() => chooseDay(value)} />)}
    </ScrollView>
    <View style={styles.map} testID="plan-map-container">
      <PlanMapCanvas key={`${reload}:${mapped.length ? 'pins' : centre.latitude}`} stops={mapped} selectedId={selected?.id} onSelect={select} fitKey={fitKey} onStatus={setMapStatus} centre={centre} />
      {!mapped.length && <View style={styles.nothing}><Text style={styles.emptyTitle}>{catalogStatus === 'loading' ? 'Finding your stops…' : 'No verified locations for this day'}</Text>
        <Text style={[styles.muted, styles.centred]}>Your itinerary is available below. We only place pins where a catalog location matches.</Text></View>}
      {mapped.length > 0 && <Pressable accessibilityRole="button" onPress={() => setFitKey(value => value + 1)} style={styles.fit}><Text style={styles.fitText}>↗ Fit all stops</Text></Pressable>}
      {mapStatus === 'loading' && <View style={styles.mapNotice}><ActivityIndicator color={HomeColors.blue} /><Text style={styles.noticeText}>Loading map…</Text></View>}
      {mapStatus === 'error' && <View style={styles.mapNotice}><Text style={styles.noticeText}>Map unavailable. Check your connection.</Text>
        <Pressable accessibilityRole="button" accessibilityLabel="Retry map" style={styles.retry} onPress={() => setReload(value => value + 1)}><Text style={styles.fitText}>Retry</Text></Pressable></View>}
    </View>
    <View style={styles.footer} testID="plan-map-footer">
      <Text style={styles.count}>{mapped.length} of {stops.length} stops located · {day ? `Day ${day}` : 'All days'}</Text>
      <Text style={styles.caption}>Dashed lines show visit order, not road routes or travel times.</Text>
      {catalogStatus === 'error' && <Pressable accessibilityRole="button" onPress={() => void retry()} style={styles.retry}><Text style={styles.noticeText}>Place details unavailable · Retry locations</Text></Pressable>}
      <ScrollView ref={cards} horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.cardList} style={styles.cardScroll}>
        {stops.map(stop => <Pressable key={stop.id} accessibilityRole="button" accessibilityLabel={`Select stop ${stop.order}, ${stop.name}`}
          accessibilityState={{ selected: selected?.id === stop.id }} onPress={() => select(stop.id)} style={[styles.stopCard, { width: cardWidth }, selected?.id === stop.id && styles.stopSelected]}>
          <Text style={[styles.stopEyebrow, { color: dayColor(stop.day) }]}>DAY {stop.day} · STOP {stop.order}</Text>
          <Text style={styles.stopName} numberOfLines={2}>{stop.name}</Text>
          <Text style={styles.muted} numberOfLines={2}>{isMappedStop(stop)
            ? `${stop.visitMinutes ? `~${stop.visitMinutes} min visit` : 'Visit duration to confirm'}${typeof stop.entryCostEstimate === 'number' ? ` · Entry ~₹${stop.entryCostEstimate}` : ''}`
            : 'Location unavailable · Kept in your itinerary'}</Text>
        </Pressable>)}
      </ScrollView>
      {directionsError ? <Text accessibilityRole="alert" style={styles.error}>{directionsError}</Text> : null}
      <View style={styles.actions}>
        <Button tone="soft" label="Itinerary" onPress={back} style={styles.action} />
        <Button label="Directions ↗" accessibilityLabel="Open directions for selected stop" disabled={!selected || !isMappedStop(selected)}
          onPress={() => void directions()} style={styles.action} />
      </View>
    </View>
  </SafeAreaView>;
}
const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: HomeColors.background },
  header: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 20, paddingTop: 12, paddingBottom: 12 },
  heading: { flex: 1 },
  eyebrow: { fontFamily: Outfit.semibold, fontSize: 10, letterSpacing: 1.4, color: HomeColors.muted, marginBottom: 2 },
  title: { fontFamily: Outfit.semibold, fontSize: 22, lineHeight: 28, color: HomeColors.ink },
  filters: { flexGrow: 0, maxHeight: 62 },
  filterContent: { alignItems: 'center', gap: 10, paddingHorizontal: 20, paddingBottom: 12 },
  map: { flex: 1, minHeight: 120, overflow: 'hidden', backgroundColor: '#E6EAEE' },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12, padding: 25 },
  emptyTitle: { fontFamily: Outfit.semibold, fontSize: 19, textAlign: 'center', color: HomeColors.ink },
  muted: { fontFamily: Outfit.regular, fontSize: 12.5, lineHeight: 18, color: HomeColors.muted },
  fit: { position: 'absolute', right: 14, top: 14, minHeight: 44, justifyContent: 'center', paddingHorizontal: 16, borderRadius: 22, backgroundColor: HomeColors.surface, ...softShadow },
  fitText: { fontFamily: Outfit.semibold, fontSize: 13, color: HomeColors.ink },
  nothing: { position: 'absolute', left: 14, right: 14, top: 14, alignItems: 'center', gap: 6, padding: 16, borderRadius: 22, backgroundColor: HomeColors.surface, ...softShadow },
  centred: { textAlign: 'center' },
  mapNotice: { position: 'absolute', bottom: 12, left: 12, right: 12, flexDirection: 'row', alignItems: 'center', gap: 8, padding: 14, borderRadius: 20, backgroundColor: HomeColors.surface, ...softShadow },
  noticeText: { flexShrink: 1, fontFamily: Outfit.regular, fontSize: 12.5, lineHeight: 18, color: HomeColors.ink },
  retry: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 8 },
  footer: { paddingTop: 14, paddingBottom: 10 },
  count: { fontFamily: Outfit.semibold, fontSize: 13.5, color: HomeColors.ink, marginHorizontal: 20 },
  caption: { fontFamily: Outfit.regular, fontSize: 11.5, lineHeight: 16, color: HomeColors.muted, marginHorizontal: 20, marginTop: 3 },
  cardScroll: { flexGrow: 0, maxHeight: 156 },
  cardList: { gap: 10, paddingHorizontal: 18, paddingVertical: 12 },
  stopCard: { gap: 4, padding: 16, borderRadius: 22, borderWidth: 1.5, borderColor: HomeColors.surface, backgroundColor: HomeColors.surface },
  stopSelected: { borderColor: HomeColors.blue },
  stopEyebrow: { fontFamily: Outfit.semibold, fontSize: 10, letterSpacing: 1.2 },
  stopName: { fontFamily: Outfit.semibold, fontSize: 16.5, lineHeight: 22, color: HomeColors.ink },
  actions: { flexDirection: 'row', gap: 10, paddingHorizontal: 18 },
  action: { flex: 1 },
  error: { fontFamily: Outfit.regular, fontSize: 12, color: HomeColors.error, marginHorizontal: 20, marginBottom: 6 },
});
