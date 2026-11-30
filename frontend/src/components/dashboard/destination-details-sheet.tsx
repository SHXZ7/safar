import React, { useState } from 'react';
import { Linking, Modal, Pressable, ScrollView, StyleSheet, Text, View, type GestureResponderEvent } from 'react-native';
import { Image } from 'expo-image';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppIcon, type IconName } from '@/components/ui/app-icon';
import { placePhoto } from '@/components/home/place-photo';
import { HomeColors, Outfit } from '@/constants/home-theme';
import { categoryLabelKey, categoryName, formatVisitTime, seasonLabel, sentenceCase } from '@/utils/home-cards';
import { homeText } from '@/utils/home-copy';
import type { HomeDestination } from '@/utils/home-data';

interface Props {
  place: HomeDestination | null;
  reason?: string;
  saved: boolean;
  onToggleSaved: () => void;
  onClose: () => void;
  onDismiss: () => void;
  onMessage: () => void;
  onPlan: (event: GestureResponderEvent) => void;
  canPlan: boolean;
  language?: string;
}

function Chip({ icon, label }: { icon: IconName; label: string }) {
  return (
    <View style={styles.chip}>
      <AppIcon name={icon} size={19} color={HomeColors.ink} />
      <Text style={styles.chipText}>{label}</Text>
    </View>
  );
}

export function DestinationDetailsSheet(props: Props) {
  const { place, reason, onClose, onDismiss, canPlan, language = 'en-IN' } = props;
  return (
    <Modal visible={!!place} animationType="slide" onRequestClose={onClose} onDismiss={onDismiss} statusBarTranslucent navigationBarTranslucent>
      {place && <PlacePage {...props} place={place} reason={reason} canPlan={canPlan} language={language} />}
    </Modal>
  );
}

function PlacePage({ place, reason, saved, onToggleSaved, onClose, onMessage, onPlan, canPlan, language = 'en-IN' }:
  Omit<Props, 'place' | 'onDismiss'> & { place: HomeDestination }) {
  const t = (text: string) => homeText(language, text);
  const insets = useSafeAreaInsets();
  const [linkError, setLinkError] = useState('');
  const [menuOpen, setMenuOpen] = useState(false);
  const photo = placePhoto(place.id, place.photo);
  // Say plainly what nobody has recorded, so an empty space is never read as "free" or "always open".
  const unknown = [place.entryCostEstimate === undefined && t('entry fee'), !place.openingHours && t('opening hours'),
    !place.visitMinutes && t('visit time'), !place.seasons.length && t('season')].filter(Boolean).join(', ');
  const openSource = async (url: string) => {
    setMenuOpen(false);
    setLinkError('');
    try { await Linking.openURL(url); } catch { setLinkError('Could not open the source. Please try again.'); }
  };
  const menu = [
    { label: t(saved ? 'Remove from saved places' : 'Save place'), run: () => { setMenuOpen(false); onToggleSaved(); } },
    { label: t(place.sourceUrl.includes('wikidata.org') ? 'View place on Wikidata ↗' : 'View place on OpenStreetMap ↗'), run: () => openSource(place.sourceUrl) },
    ...(place.articleUrl ? [{ label: t('Read on Wikipedia ↗'), run: () => openSource(place.articleUrl!) }] : []),
    ...(photo ? [
      { label: t('Photo source ↗'), run: () => openSource(photo.sourceUrl) },
      { label: t('License ↗'), run: () => openSource(photo.licenseUrl) },
    ] : []),
  ];

  return (
    <View style={styles.page}>
      <StatusBar style="light" />
      <View style={styles.photo}>
        {!photo && <View style={styles.noPhoto}><AppIcon name="landscape" size={86} color="rgba(255, 255, 255, 0.45)" /></View>}
        {photo && <Image source={photo.source} style={StyleSheet.absoluteFill} contentFit="cover" />}
        <View style={styles.shade} />
        {photo && <Text style={styles.credit} numberOfLines={1}>Photo: {photo.credit}. {photo.license}. Display cropped.</Text>}
      </View>

      <View style={styles.panel}>
        <ScrollView style={styles.scroll} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false} bounces={false}>
          <View style={styles.titleRow}>
            <View style={styles.titleCopy}>
              <Text style={styles.title} accessibilityRole="header">{place.name}</Text>
              <Text style={styles.area}>{place.area} · Kerala</Text>
              {!!place.nameLocal && <Text style={styles.area}>{place.nameLocal}</Text>}
            </View>
            {(place.entryCostEstimate ?? 0) > 0 ? (
              <Text style={styles.price} accessibilityLabel={`${t('ENTRY ESTIMATE')} ₹${place.entryCostEstimate}`}>
                ₹{place.entryCostEstimate!.toLocaleString('en-IN')}<Text style={styles.per}> {t('/entry')}</Text>
              </Text>
            ) : (
              <View style={styles.unknownPrice}>
                <Text style={styles.per}>{t('Entry')}</Text>
                <Text style={styles.verify}>{t('Verify locally')}</Text>
              </View>
            )}
          </View>

          <View style={styles.chips}>
            {!!place.visitMinutes && <Chip icon="clock" label={formatVisitTime(place.visitMinutes)} />}
            <Chip icon="landscape" label={categoryLabelKey(place.category) === 'LOCAL DISCOVERIES' ? t(categoryName(place.category)) : sentenceCase(t(categoryLabelKey(place.category)))} />
            {!!place.seasons.length && <Chip icon="plans" label={seasonLabel(place.seasons)} />}
          </View>

          <Text style={styles.heading}>{t('Overview')}</Text>
          {!!reason && <Text style={styles.body}>{reason}</Text>}
          {!!place.description && <Text style={styles.body}>{place.description}</Text>}
          {!!place.description && <Text style={styles.source}>{t('Description: Wikipedia, CC BY-SA 4.0.')}</Text>}
          {!!place.openingHours && <Text style={styles.body}>{t('Hours on record:')} {place.openingHours}</Text>}
          {!!place.seasons.length && <Text style={styles.body}>{t('Catalog season guide:')} {seasonLabel(place.seasons)}.</Text>}
          {!!unknown && <Text style={styles.body}>{t('Not on record:')} {unknown}.</Text>}
          <Text style={styles.body}>{t(place.estimated
            ? 'Visit times, seasons and entry charges are planning estimates. Current access, weather and prices have not been verified. Travel and stays are separate.'
            : 'These details come from open data and have not been checked. Confirm access, hours and prices locally. Travel and stays are separate.')}</Text>
          {!!linkError && <Text style={styles.error} accessibilityLiveRegion="polite">{linkError}</Text>}
        </ScrollView>

        <View style={[styles.actions, { paddingBottom: Math.max(insets.bottom, 16) + 4 }]}>
          <Pressable style={({ pressed }) => [styles.button, styles.message, pressed && styles.pressed]} onPress={onMessage} accessibilityRole="button">
            <Text style={styles.messageText}>{t('Message')}</Text>
          </Pressable>
          <Pressable
            style={({ pressed }) => [styles.button, styles.plan, pressed && styles.pressed, !canPlan && styles.disabled]}
            disabled={!canPlan}
            onPress={onPlan}
            accessibilityRole="button"
            accessibilityState={{ disabled: !canPlan }}
            accessibilityLabel={canPlan ? 'Plan a trip here' : t('Load your profile to start planning')}>
            <Text style={styles.planText} numberOfLines={2}>{canPlan ? t('Plan a trip') : t('Load your profile to start planning')}</Text>
          </Pressable>
        </View>
      </View>

      <View style={[styles.top, { top: insets.top + 10 }]}>
        <Pressable style={styles.round} onPress={onClose} accessibilityRole="button" accessibilityLabel="Close destination details">
          <AppIcon name="back" size={22} color="#FFFFFF" />
        </Pressable>
        <Pressable style={styles.round} onPress={() => setMenuOpen(open => !open)} accessibilityRole="button" accessibilityState={{ expanded: menuOpen }} accessibilityLabel="More options">
          <AppIcon name="more" size={22} color="#FFFFFF" />
        </Pressable>
      </View>
      {menuOpen && (
        <>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setMenuOpen(false)} accessibilityRole="button" accessibilityLabel="Close options" />
          <View style={[styles.menu, { top: insets.top + 62 }]}>
            {menu.map(item => (
              <Pressable key={item.label} style={({ pressed }) => [styles.menuItem, pressed && styles.menuPressed]} onPress={item.run} accessibilityRole="button">
                <Text style={styles.menuText}>{item.label}</Text>
              </Pressable>
            ))}
          </View>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: HomeColors.surface },
  // Takes whatever height the panel leaves free.
  photo: { flex: 1, minHeight: 200, backgroundColor: '#8AA3B5' },
  noPhoto: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center', backgroundImage: 'linear-gradient(150deg, #5C8F86 0%, #2F5E73 55%, #26365C 100%)' },
  source: { marginTop: 3, fontFamily: Outfit.regular, fontSize: 11, color: HomeColors.muted },
  shade: { ...StyleSheet.absoluteFill, pointerEvents: 'none', backgroundImage: 'linear-gradient(180deg, rgba(0, 0, 0, 0.35) 0%, rgba(0, 0, 0, 0) 28%, rgba(0, 0, 0, 0) 70%, rgba(0, 0, 0, 0.45) 100%)' },
  credit: { position: 'absolute', left: 24, right: 24, bottom: 36, fontFamily: Outfit.regular, fontSize: 10, color: 'rgba(255, 255, 255, 0.85)' },
  panel: { maxHeight: '62%', width: '100%', maxWidth: 620, alignSelf: 'center', marginTop: -28, borderTopLeftRadius: 30, borderTopRightRadius: 30, backgroundColor: HomeColors.surface },
  scroll: { flexGrow: 0 },
  content: { paddingHorizontal: 24, paddingTop: 22, paddingBottom: 14 },
  titleRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 14 },
  titleCopy: { flex: 1 },
  title: { fontFamily: Outfit.semibold, fontSize: 24, lineHeight: 30, color: HomeColors.ink },
  area: { fontFamily: Outfit.regular, fontSize: 13.5, lineHeight: 19, color: HomeColors.muted },
  price: { fontFamily: Outfit.semibold, fontSize: 24, lineHeight: 30, color: HomeColors.ink },
  per: { fontFamily: Outfit.regular, fontSize: 17, color: '#4A4F60' },
  unknownPrice: { alignItems: 'flex-end' },
  verify: { fontFamily: Outfit.semibold, fontSize: 15, color: HomeColors.ink },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 18 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 40, maxWidth: '100%', paddingHorizontal: 14, borderRadius: 20, borderWidth: 1, borderColor: HomeColors.line },
  chipText: { flexShrink: 1, fontFamily: Outfit.medium, fontSize: 14, color: HomeColors.ink },
  heading: { marginTop: 20, marginBottom: 4, fontFamily: Outfit.semibold, fontSize: 18, color: HomeColors.ink },
  body: { marginTop: 4, fontFamily: Outfit.regular, fontSize: 14, lineHeight: 21, color: '#545A6C' },
  error: { marginTop: 8, fontFamily: Outfit.regular, fontSize: 13, color: HomeColors.error },
  actions: { flexDirection: 'row', gap: 14, paddingHorizontal: 22, paddingTop: 10 },
  button: { flex: 1, minHeight: 54, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 12, borderRadius: 27 },
  message: { backgroundColor: '#ECEDEF' },
  messageText: { fontFamily: Outfit.medium, fontSize: 16, color: HomeColors.ink },
  plan: { backgroundColor: HomeColors.blue },
  planText: { fontFamily: Outfit.medium, fontSize: 16, textAlign: 'center', color: '#FFFFFF' },
  pressed: { opacity: 0.85 },
  disabled: { opacity: 0.45 },
  top: { position: 'absolute', left: 22, right: 22, flexDirection: 'row', justifyContent: 'space-between', maxWidth: 580, marginHorizontal: 'auto' },
  round: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(40, 55, 65, 0.34)' },
  menu: { position: 'absolute', right: 22, minWidth: 220, maxWidth: 300, paddingVertical: 8, borderRadius: 22, backgroundColor: HomeColors.surface, boxShadow: '0px 10px 30px rgba(18, 19, 42, 0.22)' },
  menuItem: { minHeight: 46, justifyContent: 'center', paddingHorizontal: 20 },
  menuPressed: { backgroundColor: HomeColors.background },
  menuText: { fontFamily: Outfit.medium, fontSize: 14.5, color: HomeColors.ink },
});
