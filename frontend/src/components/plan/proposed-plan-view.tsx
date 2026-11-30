import React, { useState, useMemo, useRef, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
  ActivityIndicator,
  Share,
} from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { usePlanMap, useResolvedPlan } from '@/context/plan-map-context';
import { dayColor, getPlanBudget } from '@/utils/plan-stops';
import { PlanDetailExtras, DayStopTimeline } from './plan-detail-extras';

import { RoundButton, textStyles } from '@/components/home/home-parts';
import { AppIcon } from '@/components/ui/app-icon';
import { Button, Chip, surfaces } from '@/components/ui/screen-parts';
import { HomeColors, Outfit } from '@/constants/home-theme';
import {
  TripPlanResult,
  calculateBudgetBreakdown,
  computePlanDiff,
} from '@/services/voice-agent';

interface ProposedPlanViewProps {
  plan: TripPlanResult;
  previousPlan?: TripPlanResult | null;
  onKeepChanges?: (plan?: TripPlanResult) => void;
  onUndoChanges?: () => void;
  isSaved?: boolean;
  isSaving?: boolean;
  editHeard?: string;
  editQuestion?: string;
  editError?: string;
  editChanges?: string[];
  editWarnings?: string[];
  onDismissEdit?: () => void;
  onSaveTrip: (plan?: TripPlanResult) => void;
  onClose: () => void;
  isVoiceListening?: boolean;
  voiceSeconds?: number;
  isProcessingVoice?: boolean;
  voiceStageText?: string;
  onToggleVoiceEdit: () => void;
}

export function ProposedPlanView({
  plan,
  previousPlan = null,
  onKeepChanges,
  onUndoChanges,
  isSaved = false,
  isSaving = false,
  editHeard = '',
  editQuestion = '',
  editError = '',
  editChanges = [],
  editWarnings = [],
  onDismissEdit,
  onSaveTrip,
  onClose,
  isVoiceListening = false,
  voiceSeconds = 0,
  isProcessingVoice = false,
  voiceStageText = '',
  onToggleVoiceEdit,
}: ProposedPlanViewProps) {
  const { plan: displayPlan, catalogStatus, retry } = useResolvedPlan(plan);
  const { openMap, session, selectMapStop } = usePlanMap();
  const [localDay, setLocalDay] = useState<number | null>(plan.itinerary[0]?.day || null);
  const selectedDay = session?.plan === displayPlan ? session.day || null : localDay;
  const [showBudget, setShowBudget] = useState(false);
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  useEffect(() => {
    if (previousPlan) {
      scrollRef.current?.scrollTo({ y: 0, animated: true });
    }
  }, [previousPlan]);

  // User explicit accordion toggles
  const [userToggledDays, setUserToggledDays] = useState<Record<number, boolean>>({});

  // Calculate plan diff between previous and current plan
  const diff = useMemo(() => computePlanDiff(previousPlan, plan), [previousPlan, plan]);

  const isDayExpanded = (dayNum: number): boolean => {
    if (userToggledDays[dayNum] !== undefined) {
      return userToggledDays[dayNum];
    }
    // If diff has changes on this day, expand by default so user sees the strikethroughs
    if (diff.hasChanges && diff.changedDays[dayNum]) {
      return true;
    }
    return selectedDay === dayNum || dayNum === 1;
  };

  const toggleDay = (dayNum: number) => {
    setUserToggledDays((prev) => ({
      ...prev,
      [dayNum]: !isDayExpanded(dayNum),
    }));
  };

  const budgetLimit = getPlanBudget(plan).limit;
  const breakdown = calculateBudgetBreakdown(plan.budget, budgetLimit || undefined, plan.durationDays);
  const total = breakdown.totalBudget || 15000;
  const stayPct = breakdown.stay === 0 ? 0 : Math.max(8, (breakdown.stay / total) * 100);
  const travelPct = Math.max(8, (breakdown.travel / total) * 100);
  const foodPct = Math.max(8, (breakdown.food / total) * 100);
  const entryPct = Math.max(5, (breakdown.entry / total) * 100);

  const formatCurrency = (amt: number) => `₹${amt.toLocaleString('en-IN')}`;

  const destinationName = (plan.destination.split(',')[0] || 'Trip destination').trim();

  const handleShare = async () => {
    try {
      const daySummary = plan.itinerary
        .map(
          (d) =>
            `• Day ${d.day} (${d.title}): ${d.activities?.slice(0, 2).join(', ') || d.transport || 'Sightseeing'}`
        )
        .join('\n');

      const message =
        `✈️ Trip Plan: ${plan.travelStyle || 'Kerala Journey'} (${plan.destination})\n` +
        `📍 Route: ${plan.origin} → ${plan.destination}\n` +
        `⏱ Duration: ${plan.duration}\n` +
        (plan.travelWindow ? `🗓 Travel timing: ${plan.travelWindow}\n` : '') +
        (plan.travelerCount ? `👥 Travelers: ${plan.travelerCount}\n` : '') +
        `💰 Total budget limit: ${formatCurrency(breakdown.totalBudget)} (not a price quote)\n` +
        (plan.weatherAlert ? `⛅ Safety Alert: ${plan.weatherAlert}\n` : '') +
        `\n📅 Itinerary Highlights:\n${daySummary}\n\n` +
        `Plan created with Safar Travel AI.`;

      await Share.share({
        title: `${plan.destination} Trip Plan`,
        message,
      });
    } catch (error) {
      console.warn('Share error:', error);
    }
  };

  return (
    <SafeAreaProvider style={styles.safeArea}>
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right', 'bottom']}>
      <StatusBar style="dark" />
      <View style={styles.container}>
        {/* Top Header */}
        <View style={styles.topNavRow}>
          <View style={(isVoiceListening || isProcessingVoice || isSaving) && styles.dimmed}>
            <RoundButton icon="back" label="Back to planner"
              onPress={() => { if (!isVoiceListening && !isProcessingVoice && !isSaving) onClose(); }} />
          </View>
          <Text style={styles.navTitle}>Your trip</Text>
          <RoundButton icon="share" label="Share trip plan" onPress={handleShare} />
        </View>

        <ScrollView
          ref={scrollRef}
          style={styles.scrollView}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}>

          {/* Trip overview */}
          <View style={styles.tripHero}>
            <Text style={textStyles.eyebrow}>TRIP OVERVIEW</Text>
            <Text style={styles.heroDestination}>{destinationName}</Text>
            <Text style={styles.heroStyle}>{plan.travelStyle || 'A trip planned around you'}</Text>

            <View style={styles.routeRow}>
              <AppIcon name="pin" size={18} color={HomeColors.blue} />
              <Text style={styles.compactRoute}>{plan.origin || 'Origin not set'} → {destinationName}</Text>
            </View>

            <View style={styles.heroFactsRow}>
              <View style={styles.heroFact}>
                <Text style={styles.heroFactLabel}>DURATION</Text>
                <Text style={styles.heroFactValue}>{plan.duration}</Text>
              </View>
              <View style={styles.heroFact}>
                <Text style={styles.heroFactLabel}>WHEN</Text>
                <Text style={styles.heroFactValue}>{plan.travelWindow || 'Not set'}</Text>
              </View>
              <View style={styles.heroFact}>
                <Text style={styles.heroFactLabel}>TRAVELERS</Text>
                <Text style={styles.heroFactValue}>
                  {plan.travelerCount ? `${plan.travelerCount} ${plan.travelerCount === 1 ? 'person' : 'people'}` : 'Not set'}
                </Text>
              </View>
            </View>
          </View>

          <PlanDetailExtras plan={displayPlan} saved={isSaved && !previousPlan} busy={isVoiceListening || isProcessingVoice}
            onMap={() => openMap(displayPlan, selectedDay || 0)} />
          {catalogStatus === 'error' && <Pressable accessibilityRole="button" onPress={() => void retry()} style={styles.catalogRetry}>
            <Text style={textStyles.muted}>Place details unavailable · Tap to retry. Your itinerary is still here.</Text>
          </Pressable>}

          {/* Voice Edit Diff Review Banner */}
          {previousPlan && (
            <View style={styles.reviewBanner}>
              <View style={styles.reviewHeader}>
                <View style={styles.reviewBadge}>
                  <View style={styles.reviewPulseDot} />
                  <Text style={styles.reviewBadgeText}>VOICE EDIT PROPOSED</Text>
                </View>
                <Text style={styles.reviewTitle}>Review your proposed changes</Text>
                <Text style={styles.reviewSubtitle}>
                  Your saved trip changes only when you keep this proposal.
                </Text>
                {editHeard ? <Text style={styles.reviewHeard}>Heard: “{editHeard}”</Text> : null}
                {editChanges.map((change, index) => (
                  <Text key={index} style={styles.changeText}>• {change}</Text>
                ))}
                {editWarnings.map((warning, index) => (
                  <Text key={index} style={styles.reviewWarning}>{warning}</Text>
                ))}
                {editError ? <Text accessibilityRole="alert" style={styles.reviewWarning}>{editError}</Text> : null}
              </View>
              <View style={styles.reviewActions}>
                {onKeepChanges && (
                  <Button label={isSaving ? 'Saving…' : '✓ Keep changes'} accessibilityLabel="Keep plan changes"
                    onPress={() => onKeepChanges(displayPlan)} disabled={isSaving} style={styles.reviewButton} />
                )}
                {onUndoChanges && (
                  <Button tone="soft" label="↺ Undo / Old Plan" accessibilityLabel="Undo changes and use old plan"
                    onPress={onUndoChanges} disabled={isSaving} style={styles.reviewButton} />
                )}
              </View>
            </View>
          )}

          {/* Weather / Route Safety Alert Banner */}
          {plan.weatherAlert ? (
            <View style={styles.weatherBanner}>
              <AppIcon name="weather" size={24} color={HomeColors.warn} />
              <Text style={styles.weatherText}>{plan.weatherAlert}</Text>
            </View>
          ) : null}

          {/* Day-by-Day Timeline List */}
          <View style={styles.timelineHeading}>
            <Text style={textStyles.sectionTitle}>Day-by-day plan</Text>
            <Text style={textStyles.muted}>Tap any day to see what’s included</Text>
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.daySelector} contentContainerStyle={styles.daySelectorContent}>
            {[null, ...plan.itinerary.map(day => day.day)].map(day => <Chip key={day || 'all'} label={day ? `Day ${day}` : 'All days'} selected={selectedDay === day}
              accessibilityLabel={day ? `Show itinerary day ${day}` : 'Show all itinerary days'}
              onPress={() => { setLocalDay(day); if (session?.plan === displayPlan) selectMapStop(day || 0); if (day) setUserToggledDays(current => ({ ...current, [day]: true })); }} />)}
          </ScrollView>
          <View style={styles.timelineList}>
            {displayPlan.itinerary.filter(day => previousPlan || selectedDay === null || day.day === selectedDay).map((dayItem, index, visibleDays) => {
              const isExpanded = isDayExpanded(dayItem.day);
              const isLast = index === visibleDays.length - 1;
              const dayDiff = diff.changedDays[dayItem.day];

              return (
                <View key={dayItem.day} style={[styles.dayRowContainer, !isLast && styles.dayDivider]}>
                  <Pressable
                    style={styles.dayHeaderPressable}
                    onPress={() => toggleDay(dayItem.day)}
                    accessibilityRole="button"
                    accessibilityLabel={`Day ${dayItem.day}, ${dayItem.title}, tap to ${isExpanded ? 'collapse' : 'expand'}`}>
                    {/* Circle Icon Badge */}
                    <View style={[styles.dayIconCircle, dayDiff && styles.dayIconCircleEdited]}>
                      <Text style={[styles.dayIconText, { color: dayColor(dayItem.day) }]}>{dayItem.day}</Text>
                    </View>

                    {/* Middle Info */}
                    <View style={styles.dayInfoColumn}>
                      <View style={styles.dayHeaderTopRow}>
                        <Text style={styles.dayNumberLabel}>Day {dayItem.day}</Text>
                        {dayDiff && (
                          <View style={styles.dayUpdatedBadge}>
                            <Text style={styles.dayUpdatedBadgeText}>EDITED</Text>
                          </View>
                        )}
                      </View>

                      {dayDiff && dayDiff.titleChanged ? (
                        <View>
                          <Text style={styles.oldDayTitleCrossed}>{dayDiff.oldDay.title}</Text>
                          <Text style={styles.newDayTitleText}>{dayItem.title}</Text>
                        </View>
                      ) : (
                        <Text style={styles.dayTitleText}>{dayItem.title}</Text>
                      )}

                      <Text style={styles.daySubtext}>
                        {dayItem.subtext || dayItem.transport || 'Local sightseeing'}
                      </Text>
                    </View>

                    {/* Expand Indicator */}
                    <View style={[styles.chevronWrap, isExpanded && styles.chevronRotated]}>
                      <AppIcon name="chevron" size={20} color={HomeColors.muted} />
                    </View>
                  </Pressable>

                  {/* Expanded Accordion Content */}
                  {isExpanded && (
                    <View style={styles.expandedDrawer}>
                      {/* Activities Section (with Diff Strikethrough if changed) */}
                      {dayDiff && dayDiff.activitiesChanged ? (
                        <View style={styles.drawerDiffContainer}>
                          {dayDiff.oldDay.activities && dayDiff.oldDay.activities.length > 0 && (
                            <View style={styles.drawerSection}>
                              <Text style={styles.drawerSectionTitleCrossed}>Previous Activities (Replaced):</Text>
                              {dayDiff.oldDay.activities.map((act, aIdx) => (
                                <View key={`old-${aIdx}`} style={styles.bulletRow}>
                                  <Text style={[styles.bulletDot, styles.crossedOutText]}>•</Text>
                                  <Text style={[styles.drawerBullet, styles.crossedOutText]}>{act}</Text>
                                </View>
                              ))}
                            </View>
                          )}
                          <DayStopTimeline day={dayItem} onMap={id => openMap(displayPlan, dayItem.day, id)} />
                        </View>
                      ) : (
                        dayItem.activities && dayItem.activities.length > 0 && (
                          <DayStopTimeline day={dayItem} onMap={id => openMap(displayPlan, dayItem.day, id)} />
                        )
                      )}

                      {/* Stay Section (with Diff Strikethrough if changed) */}
                      {dayDiff && dayDiff.stayChanged ? (
                        <View style={styles.drawerMetaRow}>
                          <Text style={styles.drawerMetaLabel}>Stay:</Text>
                          <View style={styles.drawerMetaDiffCol}>
                            {dayDiff.oldDay.stay && (
                              <Text style={[styles.drawerMetaValue, styles.crossedOutText]}>
                                {dayDiff.oldDay.stay}
                              </Text>
                            )}
                            <Text style={[styles.drawerMetaValue, styles.newMetaText]}>
                              {dayItem.stay || 'Not specified'}
                            </Text>
                          </View>
                        </View>
                      ) : dayItem.stay ? (
                        <View style={styles.drawerMetaRow}>
                          <Text style={styles.drawerMetaLabel}>Stay:</Text>
                          <Text style={styles.drawerMetaValue}>{dayItem.stay}</Text>
                        </View>
                      ) : null}

                      {/* Transport Section (with Diff Strikethrough if changed) */}
                      {dayDiff && dayDiff.transportChanged ? (
                        <View style={styles.drawerMetaRow}>
                          <Text style={styles.drawerMetaLabel}>Transport:</Text>
                          <View style={styles.drawerMetaDiffCol}>
                            {dayDiff.oldDay.transport && (
                              <Text style={[styles.drawerMetaValue, styles.crossedOutText]}>
                                {dayDiff.oldDay.transport}
                              </Text>
                            )}
                            <Text style={[styles.drawerMetaValue, styles.newMetaText]}>
                              {dayItem.transport || 'Not specified'}
                            </Text>
                          </View>
                        </View>
                      ) : dayItem.transport ? (
                        <View style={styles.drawerMetaRow}>
                          <Text style={styles.drawerMetaLabel}>Transport:</Text>
                          <Text style={styles.drawerMetaValue}>{dayItem.transport}</Text>
                        </View>
                      ) : null}
                    </View>
                  )}
                </View>
              );
            })}
          </View>

          <Pressable accessibilityRole="button" accessibilityLabel="Toggle budget breakdown" accessibilityState={{ expanded: showBudget }} onPress={() => setShowBudget(value => !value)} style={styles.budgetToggle}>
            <AppIcon name="wallet" size={22} color={HomeColors.ink} />
            <Text style={styles.budgetToggleText}>{showBudget ? '−' : '+'} Budget breakdown · Suggested allocation</Text>
          </Pressable>
          {showBudget && <>
          {/* Budget Breakdown Card */}
          <View style={styles.budgetCard}>
            <Text style={styles.sectionEyebrow}>TOTAL BUDGET LIMIT</Text>
            <View style={styles.budgetAmountRow}>
              <View style={styles.budgetLeft}>
                {diff.budgetDiff ? (
                  <View style={styles.budgetDiffWrap}>
                    <Text style={styles.oldBudgetCrossed}>{diff.budgetDiff.oldBudget}</Text>
                    <Text style={styles.budgetSpentText}>➔ {formatCurrency(breakdown.totalBudget)}</Text>
                  </View>
                ) : (
                  <Text style={styles.budgetSpentText}>
                    {formatCurrency(breakdown.totalBudget)}
                  </Text>
                )}
              </View>
              <Text style={styles.budgetTotalText}>
                {plan.travelerCount ? `for ${plan.travelerCount} ${plan.travelerCount === 1 ? 'person' : 'people'}` : 'whole trip'}
              </Text>
            </View>

            <Text style={styles.estimateNote}>
              {plan.durationDays === 1 ? 'Day trip · no overnight stay included. ' : ''}
              Suggested allocation of your limit, not expected spending. Transport, food and entry prices need confirmation.
            </Text>
            {/* Segmented Progress Bar */}
            <View style={styles.segmentedProgressBar}>
              <View style={[styles.barSegment, { flex: stayPct, backgroundColor: HomeColors.blue }]} />
              <View style={[styles.barSegment, { flex: travelPct, backgroundColor: HomeColors.ink }]} />
              <View style={[styles.barSegment, { flex: foodPct, backgroundColor: HomeColors.star }]} />
              <View style={[styles.barSegment, { flex: entryPct, backgroundColor: HomeColors.success }]} />
              <View style={[styles.barSegment, { flex: Math.max(2, 100 - (stayPct + travelPct + foodPct + entryPct)), backgroundColor: HomeColors.line }]} />
            </View>

            {/* Legend */}
            <View style={styles.legendRow}>
              <View style={styles.legendItem}>
                <View style={[styles.legendDot, { backgroundColor: HomeColors.blue }]} />
                <Text style={styles.legendLabel}>Stay {formatCurrency(breakdown.stay)}</Text>
              </View>
              <View style={styles.legendItem}>
                <View style={[styles.legendDot, { backgroundColor: HomeColors.ink }]} />
                <Text style={styles.legendLabel}>Travel {formatCurrency(breakdown.travel)}</Text>
              </View>
              <View style={styles.legendItem}>
                <View style={[styles.legendDot, { backgroundColor: HomeColors.star }]} />
                <Text style={styles.legendLabel}>Food {formatCurrency(breakdown.food)}</Text>
              </View>
              <View style={styles.legendItem}>
                <View style={[styles.legendDot, { backgroundColor: HomeColors.success }]} />
                <Text style={styles.legendLabel}>Entry {formatCurrency(breakdown.entry)}</Text>
              </View>
            </View>
          </View>


          </>}

          {/* Padding for bottom nav & FAB */}
          <View style={{ height: 24 }} />
        </ScrollView>

        {/* Live Voice Edit Overlay / Indicator when active */}
        {(isVoiceListening || isProcessingVoice) && (
          <View style={styles.voiceOverlayCard}>
            <View style={styles.voiceOverlayRow}>
              {isProcessingVoice ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <View style={styles.liveRedDot} />
              )}
              <Text style={styles.voiceOverlayText}>
                {isProcessingVoice
                  ? voiceStageText || 'Updating plan with Groq AI...'
                  : `Listening to edit (${voiceSeconds}s)... Tap mic to finish`}
              </Text>
            </View>
            <Text style={styles.voiceHintText}>
              Say e.g.: “Change day 2 to waterfalls” or “Reduce budget to 12000”
            </Text>
          </View>
        )}

        {!previousPlan && !isVoiceListening && !isProcessingVoice && (editQuestion || editError || editHeard) ? (
          <View style={styles.voiceOverlayCard}>
            <ScrollView style={styles.feedbackScroll} showsVerticalScrollIndicator>
              {editHeard ? <Text style={styles.heardText}>Heard: “{editHeard}”</Text> : null}
              <Text accessibilityRole={editError ? 'alert' : undefined} style={styles.feedbackQuestion}>
                {editError || editQuestion}
              </Text>
              <Text style={styles.voiceHintText}>{editError ? 'Tap the mic to retry.' : 'Tap the mic to answer. Your plan is unchanged.'}</Text>
            </ScrollView>
            <Pressable accessibilityRole="button" onPress={onDismissEdit} style={styles.dismissEdit}>
              <Text style={styles.dismissEditText}>Dismiss / start a different edit</Text>
            </Pressable>
          </View>
        ) : null}

        <View style={styles.bottomDock} testID="plan-action-dock">
          <Pressable accessibilityRole="button" disabled={!!previousPlan || isSaving || isVoiceListening || isProcessingVoice}
            onPress={() => onSaveTrip(displayPlan)} style={[styles.dockSave, (!!previousPlan || isSaving) && styles.dimmed]}>
            <Text style={styles.dockSaveText}>{previousPlan ? 'Review changes above' : isSaving ? 'Saving…' : isSaved ? '✓ Saved to Profile' : 'Save Trip to Profile'}</Text>
          </Pressable>
          <Pressable accessibilityRole="button" disabled={!!previousPlan || isSaving} onPress={onToggleVoiceEdit}
            accessibilityLabel={previousPlan ? 'Keep or undo the pending changes first' : isProcessingVoice ? 'Cancel voice edit' : isVoiceListening ? 'Stop voice edit' : editQuestion ? 'Answer the clarification by voice' : 'Edit trip plan with voice'}
            style={[styles.dockEdit, (!!previousPlan || isSaving) && styles.dimmed]}>
            <AppIcon name="mic" size={19} color="#FFFFFF" /><Text style={styles.dockEditText}>{isProcessingVoice ? 'Cancel' : isVoiceListening ? 'Stop' : 'Voice edit'}</Text>
          </Pressable>
        </View>
      </View>
    </SafeAreaView>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: HomeColors.background },
  container: { flex: 1, width: '100%', maxWidth: 620, alignSelf: 'center' },
  topNavRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 22, paddingTop: 10, paddingBottom: 4 },
  navTitle: { fontFamily: Outfit.semibold, fontSize: 17, color: HomeColors.ink },
  scrollView: { flex: 1 },
  scrollContent: { paddingHorizontal: 22, paddingTop: 12 },
  tripHero: { ...surfaces.card, padding: 20, marginBottom: 18 },
  heroDestination: { fontFamily: Outfit.semibold, fontSize: 31, lineHeight: 39, color: HomeColors.ink, marginTop: 4 },
  heroStyle: { fontFamily: Outfit.regular, fontSize: 14.5, lineHeight: 21, color: HomeColors.muted, marginTop: 2 },
  routeRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 12 },
  compactRoute: { flex: 1, fontFamily: Outfit.medium, fontSize: 13.5, lineHeight: 19, color: HomeColors.ink },
  heroFactsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 16 },
  heroFact: { flexGrow: 1, flexBasis: 88, paddingHorizontal: 10, paddingVertical: 11, borderRadius: 18, backgroundColor: HomeColors.background },
  heroFactLabel: { fontFamily: Outfit.semibold, fontSize: 9, letterSpacing: 0.8, color: HomeColors.muted, marginBottom: 4 },
  heroFactValue: { fontFamily: Outfit.semibold, fontSize: 13, color: HomeColors.ink },
  catalogRetry: { padding: 14, marginBottom: 14, borderRadius: 18, backgroundColor: HomeColors.warnTint },
  reviewBanner: { ...surfaces.card, padding: 18, marginBottom: 18, borderWidth: 1.5, borderColor: HomeColors.blue },
  reviewHeader: { marginBottom: 14 },
  reviewBadge: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: 6, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 14, backgroundColor: HomeColors.blueTint, marginBottom: 10 },
  reviewPulseDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: HomeColors.blue },
  reviewBadgeText: { fontFamily: Outfit.semibold, fontSize: 10, letterSpacing: 1, color: HomeColors.blue },
  reviewTitle: { fontFamily: Outfit.semibold, fontSize: 18, lineHeight: 24, color: HomeColors.ink, marginBottom: 4 },
  reviewSubtitle: { fontFamily: Outfit.regular, fontSize: 13, lineHeight: 19, color: HomeColors.muted },
  reviewHeard: { fontFamily: Outfit.regular, fontSize: 12.5, lineHeight: 18, color: HomeColors.muted, marginVertical: 8 },
  changeText: { fontFamily: Outfit.medium, fontSize: 13.5, lineHeight: 20, color: HomeColors.ink, marginBottom: 4 },
  reviewWarning: { fontFamily: Outfit.regular, fontSize: 12.5, lineHeight: 18, color: HomeColors.warn, marginTop: 7 },
  reviewActions: { flexDirection: 'row', gap: 10 },
  reviewButton: { flex: 1, paddingHorizontal: 12 },
  weatherBanner: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 18, paddingVertical: 14, borderRadius: 24, backgroundColor: HomeColors.warnTint, marginBottom: 18 },
  weatherText: { flex: 1, fontFamily: Outfit.medium, fontSize: 14, lineHeight: 20, color: HomeColors.ink },
  timelineHeading: { marginBottom: 12 },
  daySelector: { flexGrow: 0, marginBottom: 14, marginHorizontal: -22 },
  daySelectorContent: { gap: 10, paddingHorizontal: 22 },
  timelineList: { ...surfaces.card, paddingVertical: 4, paddingHorizontal: 16, marginBottom: 18 },
  dayRowContainer: { paddingVertical: 14 },
  dayDivider: { borderBottomWidth: 1, borderBottomColor: HomeColors.line },
  dayHeaderPressable: { flexDirection: 'row', alignItems: 'center' },
  dayIconCircle: { width: 46, height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center', backgroundColor: HomeColors.background, marginRight: 14 },
  dayIconCircleEdited: { borderWidth: 2, borderColor: '#E06D38' },
  dayIconText: { fontFamily: Outfit.bold, fontSize: 17 },
  dayInfoColumn: { flex: 1 },
  dayHeaderTopRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 2 },
  dayNumberLabel: { fontFamily: Outfit.regular, fontSize: 12, color: HomeColors.muted },
  dayUpdatedBadge: { paddingHorizontal: 7, paddingVertical: 2, borderRadius: 8, backgroundColor: '#FFE9DC' },
  dayUpdatedBadgeText: { fontFamily: Outfit.semibold, fontSize: 9.5, letterSpacing: 0.5, color: '#B04A16' },
  dayTitleText: { fontFamily: Outfit.semibold, fontSize: 16, lineHeight: 21, color: HomeColors.ink, marginBottom: 2 },
  oldDayTitleCrossed: { fontFamily: Outfit.medium, fontSize: 13.5, color: HomeColors.error, textDecorationLine: 'line-through', marginBottom: 2 },
  newDayTitleText: { fontFamily: Outfit.semibold, fontSize: 16, color: HomeColors.success, marginBottom: 2 },
  daySubtext: { fontFamily: Outfit.regular, fontSize: 13, color: HomeColors.muted },
  chevronWrap: { padding: 4 },
  chevronRotated: { transform: [{ rotate: '90deg' }] },
  expandedDrawer: { width: '100%', marginTop: 12, paddingTop: 14, paddingHorizontal: 4, borderTopWidth: 1, borderTopColor: HomeColors.line },
  drawerDiffContainer: { width: '100%' },
  drawerSection: { width: '100%', marginBottom: 8 },
  drawerSectionTitleCrossed: { fontFamily: Outfit.semibold, fontSize: 11, letterSpacing: 0.6, textTransform: 'uppercase', color: HomeColors.error, marginBottom: 6 },
  bulletRow: { flexDirection: 'row', alignItems: 'flex-start', width: '100%', marginBottom: 4 },
  bulletDot: { fontFamily: Outfit.regular, fontSize: 13, lineHeight: 18, color: HomeColors.ink, marginRight: 6 },
  drawerBullet: { flex: 1, flexWrap: 'wrap', fontFamily: Outfit.regular, fontSize: 13, lineHeight: 18, color: HomeColors.ink },
  drawerMetaRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, width: '100%', marginTop: 4 },
  drawerMetaLabel: { width: 76, fontFamily: Outfit.regular, fontSize: 13, lineHeight: 19, color: HomeColors.muted },
  drawerMetaValue: { flex: 1, flexWrap: 'wrap', fontFamily: Outfit.medium, fontSize: 13, lineHeight: 19, color: HomeColors.ink },
  drawerMetaDiffCol: { flex: 1, gap: 2 },
  newMetaText: { fontFamily: Outfit.semibold, color: HomeColors.success },
  crossedOutText: { textDecorationLine: 'line-through', color: HomeColors.error, opacity: 0.8 },
  budgetToggle: { ...surfaces.card, flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 60, paddingHorizontal: 18, paddingVertical: 12, marginTop: 4, marginBottom: 14 },
  budgetToggleText: { flex: 1, fontFamily: Outfit.semibold, fontSize: 14.5, color: HomeColors.ink },
  budgetCard: { ...surfaces.card, padding: 20, marginBottom: 14 },
  sectionEyebrow: { fontFamily: Outfit.semibold, fontSize: 10.5, letterSpacing: 1.5, color: HomeColors.muted, marginBottom: 10 },
  budgetAmountRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 12 },
  budgetLeft: { flexDirection: 'row', flexShrink: 1, alignItems: 'center', gap: 8 },
  budgetDiffWrap: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  oldBudgetCrossed: { fontFamily: Outfit.semibold, fontSize: 16, color: HomeColors.error, textDecorationLine: 'line-through' },
  budgetSpentText: { fontFamily: Outfit.bold, fontSize: 23, color: HomeColors.ink },
  budgetTotalText: { fontFamily: Outfit.regular, fontSize: 14, color: HomeColors.muted },
  estimateNote: { fontFamily: Outfit.regular, fontSize: 12, lineHeight: 17, color: HomeColors.muted, marginBottom: 14 },
  segmentedProgressBar: { flexDirection: 'row', gap: 2, height: 8, borderRadius: 4, overflow: 'hidden', marginBottom: 14 },
  barSegment: { height: '100%', borderRadius: 2 },
  legendRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 16 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  legendDot: { width: 8, height: 8, borderRadius: 4 },
  legendLabel: { fontFamily: Outfit.medium, fontSize: 12.5, color: HomeColors.muted },
  voiceOverlayCard: { marginHorizontal: 18, marginTop: 6, marginBottom: 10, padding: 18, borderRadius: 26, backgroundColor: HomeColors.ink, boxShadow: '0px 8px 24px rgba(14, 18, 34, 0.28)' },
  voiceOverlayRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 6 },
  liveRedDot: { width: 9, height: 9, borderRadius: 5, backgroundColor: HomeColors.alert },
  voiceOverlayText: { flex: 1, fontFamily: Outfit.semibold, fontSize: 14, color: '#FFFFFF' },
  voiceHintText: { fontFamily: Outfit.regular, fontSize: 12.5, lineHeight: 18, color: '#C3C9E0' },
  feedbackScroll: { maxHeight: 180 },
  heardText: { fontFamily: Outfit.regular, fontSize: 12.5, lineHeight: 18, color: '#C3C9E0', marginBottom: 8 },
  feedbackQuestion: { fontFamily: Outfit.semibold, fontSize: 15.5, lineHeight: 22, color: '#FFFFFF', marginBottom: 7 },
  dismissEdit: { minHeight: 40, justifyContent: 'center', marginTop: 4 },
  dismissEditText: { fontFamily: Outfit.semibold, fontSize: 13, color: '#8CC8F5' },
  bottomDock: { flexDirection: 'row', gap: 10, paddingHorizontal: 20, paddingVertical: 12, borderTopWidth: 1, borderTopColor: HomeColors.line },
  dockSave: { flex: 1, minHeight: 52, paddingHorizontal: 10, borderRadius: 26, alignItems: 'center', justifyContent: 'center', backgroundColor: HomeColors.blue },
  dockSaveText: { fontFamily: Outfit.semibold, fontSize: 14.5, textAlign: 'center', color: '#FFFFFF' },
  dockEdit: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, minWidth: 124, minHeight: 52, paddingHorizontal: 16, borderRadius: 26, backgroundColor: HomeColors.ink },
  dockEditText: { fontFamily: Outfit.semibold, fontSize: 13.5, color: '#FFFFFF' },
  dimmed: { opacity: 0.45 },
});
