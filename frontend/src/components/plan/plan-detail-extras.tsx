import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { textStyles } from '@/components/home/home-parts';
import { AppIcon } from '@/components/ui/app-icon';
import { surfaces } from '@/components/ui/screen-parts';
import { HomeColors, Outfit } from '@/constants/home-theme';
import type { DayItinerary, TripPlanResult } from '@/utils/plan-diff';
import { dayColor, getPlanBudget, isMappedStop } from '@/utils/plan-stops';

export function PlanDetailExtras({ plan, saved, busy, onMap }: { plan: TripPlanResult; saved: boolean; busy: boolean; onMap: () => void }) {
  const budget = getPlanBudget(plan);
  const allStops = plan.itinerary.flatMap(day => day.stops || []);
  const located = allStops.filter(isMappedStop);
  const highlights = [...new Set(located.map(stop => stop.name))].slice(0, 3);
  return <View style={styles.overview}>
    <Text style={styles.saved}>{saved ? '✓ Saved plan' : 'Your proposed plan · Not saved yet'}</Text>
    {!!plan.summary && <Text style={styles.summary}>{plan.summary}</Text>}
    {highlights.length > 0 && <View style={styles.highlights}>{highlights.map(name => <Text key={name} style={styles.highlight}>{name}</Text>)}</View>}
    <View style={styles.budgets}>
      <View style={styles.budget}><Text style={textStyles.eyebrow}>BUDGET LIMIT</Text><Text style={styles.amount}>{budget.limit ? `₹${budget.limit.toLocaleString('en-IN')}` : 'Not set'}</Text><Text style={styles.hint}>For the whole trip</Text></View>
      <View style={styles.budget}><Text style={textStyles.eyebrow}>ESTIMATED COST</Text><Text style={styles.estimateAmount}>{budget.estimate ? `~₹${budget.estimate.toLocaleString('en-IN')}` : 'Not priced yet'}</Text><Text style={styles.hint}>Prices need confirmation</Text></View>
    </View>
    <Pressable accessibilityRole="button" accessibilityLabel="View plan on map" onPress={onMap} disabled={busy} style={[styles.mapButton, busy && styles.busy]}>
      <View style={styles.mapIcon}><AppIcon name="map" size={23} color={HomeColors.ink} /></View>
      <View style={styles.mapCopy}><Text style={styles.mapTitle}>View on map</Text><Text style={styles.mapSubtitle}>{located.length} of {allStops.length} stops located · Explore by day</Text></View>
      <AppIcon name="chevron" size={22} color="#FFFFFF" />
    </Pressable>
  </View>;
}

export function DayStopTimeline({ day, onMap }: { day: DayItinerary; onMap: (id: string) => void }) {
  return <View style={styles.stops}>{(day.stops || []).map(stop => <View key={stop.id} style={styles.stopRow}>
    <View style={[styles.number, { borderColor: dayColor(day.day) }]}><Text style={[styles.numberText, { color: dayColor(day.day) }]}>{stop.order}</Text></View>
    <View style={styles.stopBody}>
      <Text style={styles.stopName}>{stop.name}</Text>
      {isMappedStop(stop) ? <>
        {stop.activityText !== stop.name && <Text style={styles.activity}>{stop.activityText}</Text>}
        <Text style={styles.stopMeta}>{stop.visitMinutes ? `~${stop.visitMinutes} min visit` : 'Duration to confirm'}{typeof stop.entryCostEstimate === 'number' ? ` · Entry ~₹${stop.entryCostEstimate.toLocaleString('en-IN')}` : ''}</Text>
        <Pressable accessibilityRole="button" accessibilityLabel={`Show ${stop.name} on map`} onPress={() => onMap(stop.id)} style={styles.stopMap}><Text style={textStyles.link}>Show on map ↗</Text></Pressable>
      </> : <Text style={styles.stopMeta}>Location unavailable · Timing to confirm</Text>}
    </View>
  </View>)}</View>;
}
const styles = StyleSheet.create({
  overview: { marginBottom: 24, gap: 14 },
  saved: { fontFamily: Outfit.semibold, fontSize: 13, color: HomeColors.blue },
  summary: { fontFamily: Outfit.regular, fontSize: 14.5, lineHeight: 22, color: HomeColors.muted },
  highlights: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  highlight: { overflow: 'hidden', paddingHorizontal: 13, paddingVertical: 8, borderRadius: 18, borderWidth: 1, borderColor: HomeColors.line, backgroundColor: HomeColors.surface, fontFamily: Outfit.medium, fontSize: 12.5, color: HomeColors.ink },
  budgets: { flexDirection: 'row', gap: 12 },
  budget: { ...surfaces.card, flex: 1, borderRadius: 22, padding: 16 },
  amount: { fontFamily: Outfit.bold, fontSize: 25, lineHeight: 32, color: HomeColors.ink, marginTop: 6 },
  estimateAmount: { fontFamily: Outfit.semibold, fontSize: 19, lineHeight: 32, color: HomeColors.ink, marginTop: 6 },
  hint: { fontFamily: Outfit.regular, fontSize: 11.5, lineHeight: 16, color: HomeColors.muted, marginTop: 2 },
  mapButton: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 74, padding: 14, borderRadius: 26, backgroundColor: HomeColors.ink },
  busy: { opacity: 0.45 },
  mapIcon: { width: 46, height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center', backgroundColor: '#FFFFFF' },
  mapCopy: { flex: 1 },
  mapTitle: { fontFamily: Outfit.semibold, fontSize: 16, color: '#FFFFFF' },
  mapSubtitle: { fontFamily: Outfit.regular, fontSize: 12, lineHeight: 17, color: '#C3C9E0', marginTop: 2 },
  stops: { gap: 14 },
  stopRow: { flexDirection: 'row', gap: 12 },
  number: { width: 28, height: 28, borderRadius: 14, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  numberText: { fontFamily: Outfit.bold, fontSize: 12.5 },
  stopBody: { flex: 1, borderBottomWidth: 1, borderBottomColor: HomeColors.line, paddingBottom: 12 },
  stopName: { fontFamily: Outfit.semibold, fontSize: 14.5, lineHeight: 20, color: HomeColors.ink },
  activity: { fontFamily: Outfit.regular, fontSize: 13, lineHeight: 19, color: HomeColors.muted, marginTop: 3 },
  stopMeta: { fontFamily: Outfit.regular, fontSize: 12, lineHeight: 18, color: HomeColors.muted, marginTop: 3 },
  stopMap: { alignSelf: 'flex-start', minHeight: 44, justifyContent: 'center' },
});
