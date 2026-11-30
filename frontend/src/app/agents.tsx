import React, { useState, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
  TextInput,
  Modal,
  Linking,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';

import { plainInput } from '@/components/auth/auth-theme';
import { textStyles } from '@/components/home/home-parts';
import { FloatingBottomNav, navBarHeight } from '@/components/navigation/floating-bottom-nav';
import { showAlert } from '@/components/ui/app-alert';
import { AppIcon } from '@/components/ui/app-icon';
import { Avatar, Button, Chip, ScreenHeader, SheetHeader, sheetStyles, surfaces } from '@/components/ui/screen-parts';
import { HomeColors, Outfit, softShadow } from '@/constants/home-theme';
import { MOCK_AGENTS, Agent, filterAgents } from '@/data/mock-agents';
import { buildAgentDirectorySummary, getAgentCategoryLabel } from '@/utils/agent-directory';

type FilterChipKey = 'all' | 'driver' | 'trek' | 'stay' | 'hindi';

interface FilterChipItem {
  key: FilterChipKey;
  label: string;
}

const FILTER_CHIPS: FilterChipItem[] = [
  { key: 'all', label: 'All' },
  { key: 'driver', label: 'Drivers' },
  { key: 'trek', label: 'Trek guides' },
  { key: 'stay', label: 'Stays' },
  { key: 'hindi', label: 'Hindi-speaking' },
];

const LANGUAGE_LABELS: Record<string, string> = { EN: 'English', HI: 'Hindi', ML: 'Malayalam', TA: 'Tamil' };
const formatLanguage = (language: string) => LANGUAGE_LABELS[language.toUpperCase()] || language;

export default function AgentsScreen() {
  const insets = useSafeAreaInsets();
  const [searchLocation, setSearchLocation] = useState('');
  const [activeChip, setActiveChip] = useState<FilterChipKey>('all');
  const [selectedAgent, setSelectedAgent] = useState<Agent | null>(null);
  const [requestedAgentIds, setRequestedAgentIds] = useState<Record<string, boolean>>({});

  // Clean location string for header and counter
  const displayLocation = useMemo(() => {
    const raw = searchLocation.trim();
    if (!raw) return '';
    const firstWord = raw.split(',')[0].trim();
    return firstWord.charAt(0).toUpperCase() + firstWord.slice(1);
  }, [searchLocation]);

  // Dynamic search query derived from input
  const searchQueryText = useMemo(() => {
    const raw = searchLocation.trim();
    if (!raw) return '';
    return raw.split(',')[0].trim();
  }, [searchLocation]);

  // Compute filtered agent list
  const filteredAgents = useMemo(() => {
    const category = activeChip === 'driver' || activeChip === 'trek' || activeChip === 'stay' ? activeChip : undefined;
    const language = activeChip === 'hindi' ? 'HI' : undefined;
    return filterAgents(MOCK_AGENTS, searchQueryText, category, language);
  }, [searchQueryText, activeChip]);

  const directorySummary = buildAgentDirectorySummary(filteredAgents.length, displayLocation);

  const handleChipPress = (chipKey: FilterChipKey) => {
    setActiveChip((prev) => (prev === chipKey ? 'all' : chipKey));
  };

  const handleOpenRequest = (agent: Agent) => {
    setSelectedAgent(agent);
  };

  const handleWhatsAppContact = async (agent: Agent) => {
    const phone = agent.phone.replace(/\D/g, '');
    const message = encodeURIComponent(
      `Hello ${agent.name}, I found your profile on Safar for ${agent.primaryLocation} (${agent.roleTitle}). I'd like to check your availability.`
    );
    const url = `https://wa.me/${phone}?text=${message}`;
    try {
      const supported = await Linking.canOpenURL(url);
      if (supported) {
        await Linking.openURL(url);
      } else {
        showAlert('WhatsApp', `Message sent to ${agent.name} at ${agent.phone}`);
      }
    } catch {
      showAlert('Contact', `Contact ${agent.name} at ${agent.phone}`);
    }
  };

  const handlePhoneCall = async (agent: Agent) => {
    const url = `tel:${agent.phone}`;
    try {
      await Linking.openURL(url);
    } catch {
      showAlert('Phone Call', `Dial ${agent.phone} to call ${agent.name}`);
    }
  };

  const handleConfirmInAppBooking = (agent: Agent) => {
    setRequestedAgentIds((prev) => ({ ...prev, [agent.id]: true }));
    setSelectedAgent(null);
    showAlert(
      'Request Sent!',
      `Your booking inquiry has been forwarded to ${agent.name}. They will reach out to you within 30 minutes.`
    );
  };

  return (
    <View style={surfaces.screen}>
      <SafeAreaView style={surfaces.column} edges={['top', 'left', 'right']}>
        {/* Main Content ScrollView */}
        <ScrollView
          style={styles.scrollView}
          contentContainerStyle={{ paddingBottom: navBarHeight(insets.bottom) + 24 }}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}>

          <ScreenHeader
            eyebrow="LOCAL KNOWLEDGE, BETTER JOURNEYS"
            title={displayLocation ? `Meet locals in ${displayLocation}` : 'Guides & Drivers'}
            subtitle="Find a driver, trek guide or local stay host for the road ahead."
          />

          <View style={styles.inset}>
            <Text style={styles.searchLabel}>Where are you headed?</Text>
            <View style={styles.searchPill}>
              <AppIcon name="pin" size={21} color={HomeColors.muted} />
              <TextInput
                style={[styles.searchInput, plainInput]}
                value={searchLocation}
                onChangeText={setSearchLocation}
                placeholder="Search a place, e.g. Munnar"
                placeholderTextColor={HomeColors.placeholder}
                autoCorrect={false}
                returnKeyType="search"
                accessibilityLabel="Search guides and drivers by destination"
              />
              {!!searchLocation && <Pressable style={styles.clearSearch} onPress={() => setSearchLocation('')} accessibilityRole="button" accessibilityLabel="Clear destination search"><AppIcon name="close" size={18} color={HomeColors.muted} /></Pressable>}
            </View>
          </View>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.chipsRow}>
            {FILTER_CHIPS.map((chip) => (
              <Chip key={chip.key} label={chip.label} selected={activeChip === chip.key} onPress={() => handleChipPress(chip.key)} />
            ))}
          </ScrollView>

          <View style={[styles.inset, styles.resultsHeading]}>
            <Text style={textStyles.eyebrow}>A GOOD JOURNEY STARTS LOCALLY</Text>
            <Text style={textStyles.sectionTitle}>People who know the way</Text>
            <Text style={textStyles.muted}>{directorySummary}</Text>
          </View>

          {/* Agents List */}
          <View style={[styles.inset, styles.agentList]}>
            {filteredAgents.length === 0 ? (
              <View style={styles.emptyState}>
                <Text style={styles.emptyTitle}>No local experts found</Text>
                <Text style={styles.emptySubtitle}>
                  Try clearing filters or search another destination like Wayanad, Munnar, or Manali.
                </Text>
                <Button
                  tone="dark"
                  label="View all local experts"
                  onPress={() => {
                    setSearchLocation('');
                    setActiveChip('all');
                  }}
                />
              </View>
            ) : (
              filteredAgents.map((agent) => {
                const isRequested = !!requestedAgentIds[agent.id];
                const detailParts: string[] = [];
                if (agent.vehicle) detailParts.push(agent.vehicle);
                detailParts.push(...agent.languages.map(formatLanguage));
                const detailsSubtitle = detailParts.join(' · ');

                return (
                  <View key={agent.id} style={styles.agentCard}>
                    {/* Top Row: Avatar, Info, Rating */}
                    <View style={styles.cardHeaderRow}>
                      <Avatar text={agent.initial} size={56} />

                      {/* Middle Details */}
                      <View style={styles.agentInfoColumn}>
                        <View style={styles.nameRow}>
                          <Text style={styles.agentName} numberOfLines={1}>{agent.name}</Text>
                          {agent.verified && <AppIcon name="verified" size={17} color={HomeColors.blue} filled />}
                        </View>
                        <Text style={styles.agentRole} numberOfLines={1}>{agent.roleTitle}</Text>
                      </View>

                      {/* Star Rating */}
                      <View style={styles.ratingWrap}>
                        <View style={styles.ratingBadge}>
                          <AppIcon name="star" size={15} color={HomeColors.star} filled />
                          <Text style={styles.ratingNumber}>{agent.rating.toFixed(1)}</Text>
                        </View>
                        <Text style={styles.reviewCount}>{agent.reviewCount} reviews</Text>
                      </View>
                    </View>

                    <View style={styles.profileMetaRow}>
                      <Text style={styles.categoryTag}>{getAgentCategoryLabel(agent.category)}</Text>
                      <Text style={styles.agentDetailsText} numberOfLines={1}>{detailsSubtitle}</Text>
                    </View>

                    {/* Coverage Pill Row */}
                    <View style={styles.coveragePill}>
                      <AppIcon name="pin" size={17} color={HomeColors.ink} />
                      <Text style={styles.coverageText} numberOfLines={1}>
                        Covers {agent.covers.join(' · ')}
                      </Text>
                    </View>

                    {/* Bottom Price & Request Action Row */}
                    <View style={styles.priceSummary}>
                      <Text style={textStyles.eyebrow}>RATE</Text>
                      <Text style={styles.priceText}>{agent.pricePerUnit}</Text>
                    </View>

                    <View style={styles.cardActionsRow}>
                      <Button
                        tone="soft"
                        icon="chat"
                        label="Chat"
                        accessibilityLabel={`Chat with ${agent.name}`}
                        onPress={() => router.push(`/chat?agentId=${agent.id}`)}
                        style={styles.cardButton}
                      />
                      <Button
                        tone={isRequested ? 'dark' : 'primary'}
                        label={isRequested ? 'Requested ✓' : 'Request'}
                        accessibilityLabel={`Request ${agent.name}`}
                        onPress={() => handleOpenRequest(agent)}
                        style={styles.cardButton}
                      />
                    </View>
                  </View>
                );
              })
            )}
          </View>
        </ScrollView>
      </SafeAreaView>

      {/* Modal: Guide Request & Direct Contact */}
      <Modal
        visible={!!selectedAgent}
        transparent
        animationType="slide"
        onRequestClose={() => setSelectedAgent(null)}>
        <View style={[sheetStyles.overlay, { paddingTop: insets.top + 24 }]}>
          <Pressable style={sheetStyles.backdrop} onPress={() => setSelectedAgent(null)} accessibilityRole="button" accessibilityLabel="Close request options" />
          <View style={[sheetStyles.sheet, styles.requestSheet]} accessibilityViewIsModal>
            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: Math.max(insets.bottom, 16) + 8 }}>
              <View style={sheetStyles.grabber} />
              {selectedAgent && (
                <>
                  <SheetHeader title={selectedAgent.name} eyebrow="REQUEST OR CONTACT" onClose={() => setSelectedAgent(null)} closeLabel="Close request" />
                  <View style={styles.requestCard}>
                    <View style={styles.cardHeaderRow}>
                      <Avatar text={selectedAgent.initial} size={52} />
                      <View style={styles.agentInfoColumn}>
                        <View style={styles.nameRow}>
                          <Text style={styles.agentRole} numberOfLines={2}>{selectedAgent.roleTitle} · {selectedAgent.primaryLocation}</Text>
                          <AppIcon name="verified" size={17} color={HomeColors.blue} filled />
                        </View>
                      </View>
                      <View style={styles.ratingBadge}>
                        <AppIcon name="star" size={15} color={HomeColors.star} filled />
                        <Text style={styles.ratingNumber}>{selectedAgent.rating.toFixed(1)}</Text>
                      </View>
                    </View>

                    <View style={styles.divider} />

                    {([
                      ['Rate', selectedAgent.pricePerUnit],
                      ['Vehicle', selectedAgent.vehicle],
                      ['Speaks', selectedAgent.languages.map(formatLanguage).join(', ')],
                      ['Covers', selectedAgent.covers.join(' · ')],
                    ] as const).map(([label, value]) => value ? (
                      <View key={label} style={styles.infoRow}>
                        <Text style={styles.infoLabel}>{label}</Text>
                        <Text style={styles.infoValue}>{value}</Text>
                      </View>
                    ) : null)}
                  </View>

                  {/* Actions */}
                  <View style={styles.sheetActions}>
                    <Button label="Send Booking Request" onPress={() => handleConfirmInAppBooking(selectedAgent)} />
                    <Button
                      tone="dark"
                      label="Chat Directly with Guide"
                      onPress={() => {
                        const targetId = selectedAgent.id;
                        setSelectedAgent(null);
                        router.push(`/chat?agentId=${targetId}`);
                      }}
                    />
                    <Button tone="soft" label="Connect on WhatsApp" onPress={() => handleWhatsAppContact(selectedAgent)} />
                    <Button tone="plain" label="Call Directly" onPress={() => handlePhoneCall(selectedAgent)} />
                  </View>
                </>
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Floating Bottom Navigation */}
      <FloatingBottomNav activeTab="agents" bottomInset={insets.bottom} />
    </View>
  );
}

const styles = StyleSheet.create({
  scrollView: { flex: 1 },
  inset: { paddingHorizontal: 24 },
  searchLabel: { fontFamily: Outfit.medium, fontSize: 14, color: HomeColors.ink, marginTop: 14, marginBottom: 8 },
  searchPill: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 56, paddingLeft: 18, paddingRight: 8, borderRadius: 28, backgroundColor: HomeColors.surface, ...softShadow },
  searchInput: { flex: 1, minWidth: 0, minHeight: 44, paddingVertical: 0, fontFamily: Outfit.regular, fontSize: 16, color: HomeColors.ink },
  clearSearch: { width: 42, height: 44, alignItems: 'center', justifyContent: 'center' },
  chipsRow: { gap: 10, paddingHorizontal: 24, paddingTop: 16, paddingBottom: 6 },
  resultsHeading: { gap: 2, marginTop: 16, marginBottom: 14 },
  agentList: { gap: 16 },
  agentCard: { ...surfaces.card, padding: 16 },
  cardHeaderRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  agentInfoColumn: { flex: 1, minWidth: 0 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  agentName: { flexShrink: 1, fontFamily: Outfit.semibold, fontSize: 17, lineHeight: 22, color: HomeColors.ink },
  agentRole: { flexShrink: 1, fontFamily: Outfit.regular, fontSize: 13, lineHeight: 18, color: HomeColors.muted, marginTop: 2 },
  ratingWrap: { alignItems: 'flex-end', gap: 3 },
  ratingBadge: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 16, backgroundColor: HomeColors.background },
  ratingNumber: { fontFamily: Outfit.semibold, fontSize: 13.5, color: HomeColors.ink },
  reviewCount: { fontFamily: Outfit.regular, fontSize: 10.5, color: HomeColors.muted },
  profileMetaRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 14 },
  categoryTag: { overflow: 'hidden', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 11, backgroundColor: HomeColors.blueTint, fontFamily: Outfit.semibold, fontSize: 9.5, letterSpacing: 0.8, color: HomeColors.blue },
  agentDetailsText: { flex: 1, minWidth: 0, fontFamily: Outfit.regular, fontSize: 12.5, color: HomeColors.muted },
  coveragePill: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 46, marginTop: 12, paddingHorizontal: 14, borderRadius: 23, borderWidth: 1, borderColor: HomeColors.line },
  coverageText: { flex: 1, fontFamily: Outfit.medium, fontSize: 13, color: HomeColors.ink },
  priceSummary: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginTop: 14, marginBottom: 12 },
  priceText: { flexShrink: 1, textAlign: 'right', fontFamily: Outfit.bold, fontSize: 19, color: HomeColors.ink },
  cardActionsRow: { flexDirection: 'row', gap: 10 },
  cardButton: { flex: 1, paddingHorizontal: 12 },
  emptyState: { ...surfaces.card, alignItems: 'center', padding: 26 },
  emptyTitle: { fontFamily: Outfit.semibold, fontSize: 19, color: HomeColors.ink, marginBottom: 8 },
  emptySubtitle: { fontFamily: Outfit.regular, fontSize: 14, lineHeight: 21, color: HomeColors.muted, textAlign: 'center', marginBottom: 18 },
  requestSheet: { maxHeight: '100%', paddingBottom: 0, flexShrink: 1 },
  requestCard: { ...surfaces.card, padding: 16 },
  divider: { height: 1, backgroundColor: HomeColors.line, marginVertical: 14 },
  infoRow: { flexDirection: 'row', gap: 10, marginBottom: 6 },
  infoLabel: { width: 74, fontFamily: Outfit.regular, fontSize: 13.5, color: HomeColors.muted },
  infoValue: { flex: 1, fontFamily: Outfit.medium, fontSize: 13.5, lineHeight: 19, color: HomeColors.ink },
  sheetActions: { gap: 10, marginTop: 18 },
});
