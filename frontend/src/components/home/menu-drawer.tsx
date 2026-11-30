import React from 'react';
import { Pressable, StyleSheet, Text, View, type GestureResponderEvent } from 'react-native';
import { router } from 'expo-router';
import { AppIcon } from '@/components/ui/app-icon';
import { HomeColors, Outfit, softShadow } from '@/constants/home-theme';
import { useAuth } from '@/context/auth-state';
import { homeText } from '@/utils/home-copy';
import { buildHomeIdentity, buildSavedTripBudget, selectSavedTrip, type PlaceRegion } from '@/utils/home-data';
import { openVoice } from '@/utils/open-voice';
import { StateCard, textStyles } from './home-parts';
import { OverlayPanel } from './overlay-panel';
import { PhotoRowCard } from './place-cards';
import { SavedPlanCard } from './saved-plan-card';

const REGION_PHOTO = 'osm_node_2013145760';

interface MenuDrawerProps {
  visible: boolean;
  onClose: () => void;
  canPlan: boolean;
  regions: PlaceRegion[];
  onPreviewProfile: () => void;
  onSelectRegion: () => void;
}

export function MenuDrawer({ visible, onClose, canPlan, regions, onPreviewProfile, onSelectRegion }: MenuDrawerProps) {
  const { profile, isDemoSession, profileStatus } = useAuth();
  const language = profile.voiceSettings.language;
  const t = (text: string, values?: Record<string, string | number>) => homeText(language, text, values);
  const identity = buildHomeIdentity(profile.fullName, new Date().getHours(), language);
  const activeTrip = canPlan ? selectSavedTrip(profile.savedTrips) : null;
  const hasSaved = profile.savedTrips.length > 0;

  const go = (route: '/chat' | '/trips', tripId?: string) => {
    onClose();
    if (route === '/trips') router.replace(tripId ? { pathname: '/trips', params: { tripId } } : '/trips');
    else router.replace(route);
  };
  const planFirstTrip = (event: GestureResponderEvent) => {
    if (hasSaved) { go('/trips'); return; }
    onClose();
    openVoice(event);
  };

  return (
    <OverlayPanel visible={visible} onClose={onClose} side="left" closeLabel="Close menu">
      <Pressable style={styles.person} onPress={onPreviewProfile} accessibilityRole="button" accessibilityLabel="Preview your profile">
        <View style={styles.avatar}><Text style={styles.initials}>{identity.initials}</Text></View>
        <View style={styles.personCopy}>
          <View style={styles.nameRow}>
            <Text style={styles.name} numberOfLines={1}>{identity.name ? profile.fullName.trim() : 'Traveler'}</Text>
            {isDemoSession && <Text style={styles.demo}>DEMO</Text>}
          </View>
          <Text style={textStyles.muted}>{t('Preview your profile')}</Text>
        </View>
      </Pressable>
      <Pressable style={styles.person} onPress={() => go('/chat')} accessibilityRole="button" accessibilityLabel="Open chat">
        <View style={styles.avatar}><AppIcon name="chat" size={23} color={HomeColors.blue} /></View>
        <View style={styles.personCopy}>
          <Text style={styles.name}>{t('Chat')}</Text>
          <Text style={textStyles.muted}>{t('Messages with local agents')}</Text>
        </View>
      </Pressable>

      <View style={styles.section}>
        <View style={styles.sectionCopy}>
          <Text style={textStyles.eyebrow}>{t('PICK UP YOUR NEXT CHAPTER')}</Text>
          <Text style={textStyles.sectionTitle}>{t('Continue planning')}</Text>
        </View>
        {canPlan && hasSaved && (
          <Pressable style={styles.seeAll} onPress={() => go('/trips')} accessibilityRole="button"><Text style={textStyles.link}>{t('See all →')}</Text></Pressable>
        )}
      </View>
      {profileStatus === 'loading' ? <StateCard title={t('Loading your saved plans…')} />
        : profileStatus === 'error' ? <StateCard title={t('Your saved trips will appear once your profile loads.')} />
          : activeTrip ? (
            <SavedPlanCard
              destination={activeTrip.destination}
              fallbackImageId={REGION_PHOTO}
              eyebrow={t('SAVED PLAN')}
              lines={[
                `${activeTrip.duration}${activeTrip.plan?.origin ? ` · ${t('From {city}', { city: activeTrip.plan.origin })}` : ''}`,
                buildSavedTripBudget(activeTrip, language),
              ]}
              onPress={() => go('/trips', activeTrip.id)}
            />
          ) : (
            <StateCard
              title={hasSaved ? t('Your saved places are waiting.') : t('Your first trip starts here.')}
              text={hasSaved ? t('These older records do not have full itineraries attached. Open Saved Trips to review them.') : t('Choose somewhere above or tell us your idea. Your saved itinerary will appear here.')}
              action={hasSaved ? t('Open saved trips →') : t('Plan your first trip →')}
              onAction={planFirstTrip}
            />
          )}

      {!!regions.length && (
        <>
          <View style={styles.section}>
            <View style={styles.sectionCopy}>
              <Text style={textStyles.eyebrow}>{t('LOCAL KNOWLEDGE FIRST')}</Text>
              <Text style={textStyles.sectionTitle}>{t('Our planning regions')}</Text>
            </View>
          </View>
          <View style={styles.regions}>
            {regions.map(region => (
              <PhotoRowCard
                key={region.id}
                imageId={REGION_PHOTO}
                eyebrow={t('Planning region')}
                title={region.name}
                lines={[t('{count} places with planning details', { count: region.placeCount })]}
                onPress={onSelectRegion}
                accessibilityLabel={`Browse ${region.placeCount} supported places in ${region.name}`}
              />
            ))}
          </View>
          <Text style={styles.footnote}>{t('More regions will appear as their data is curated. Suggestions are places to plan around, not live bookings or availability.')}</Text>
        </>
      )}
      <Text style={styles.credits}>
        {isDemoSession ? t('DEMO SESSION · YOUR CHANGES ARE TEMPORARY') : t('MADE FOR YOUR KIND OF JOURNEY')}{'\n'}{t('Places: OpenStreetMap and Wikidata. Text: Wikipedia. Photos: Wikimedia Commons.')}
      </Text>
    </OverlayPanel>
  );
}

const styles = StyleSheet.create({
  person: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 66, marginBottom: 10, paddingVertical: 10, paddingLeft: 10, paddingRight: 14, borderRadius: 33, backgroundColor: HomeColors.surface, ...softShadow },
  avatar: { width: 46, height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center', backgroundColor: HomeColors.blueTint },
  initials: { fontFamily: Outfit.bold, fontSize: 15, color: HomeColors.blue },
  personCopy: { flex: 1 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  name: { flexShrink: 1, fontFamily: Outfit.semibold, fontSize: 16, lineHeight: 21, color: HomeColors.ink },
  demo: { fontFamily: Outfit.bold, fontSize: 10, color: '#725A2C', backgroundColor: '#F5EAD2', borderRadius: 8, paddingVertical: 3, paddingHorizontal: 7 },
  section: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', gap: 10, marginTop: 10, marginBottom: 10 },
  sectionCopy: { flex: 1 },
  seeAll: { minHeight: 32, justifyContent: 'flex-end', paddingBottom: 3 },
  regions: { gap: 10 },
  footnote: { marginTop: 10, paddingHorizontal: 4, fontFamily: Outfit.regular, fontSize: 11.5, lineHeight: 16, color: HomeColors.muted },
  credits: { marginTop: 16, textAlign: 'center', fontFamily: Outfit.regular, fontSize: 10.5, lineHeight: 17, letterSpacing: 0.4, color: '#8A90A0' },
});
