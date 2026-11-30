import React, { useCallback, useState } from 'react';
import { Keyboard, Pressable, StyleSheet, Text, TextInput, View, type GestureResponderEvent } from 'react-native';
import { plainInput } from '@/components/auth/auth-theme';
import { AppIcon } from '@/components/ui/app-icon';
import { HomeColors, Outfit, softShadow } from '@/constants/home-theme';
import { useAuth } from '@/context/auth-state';
import { homeText } from '@/utils/home-copy';
import { buildHomeIdentity, buildPlanningPrompt, buildTypedPrompt, type DestinationFilter } from '@/utils/home-data';
import { openVoice } from '@/utils/open-voice';
import { RoundButton, textStyles } from './home-parts';
import { OverlayPanel } from './overlay-panel';

export function PlannerSheet({ visible, onClose, canPlan, filter }:
  { visible: boolean; onClose: () => void; canPlan: boolean; filter: DestinationFilter }) {
  const { profile, isDemoSession, profileStatus, updateProfile } = useAuth();
  const language = profile.voiceSettings.language;
  const t = (text: string, values?: Record<string, string>) => homeText(language, text, values);
  const identity = buildHomeIdentity(profile.fullName, new Date().getHours(), language);
  const languageName = { 'en-IN': 'English', 'hi-IN': 'Hindi', 'en-hi': 'Hinglish' }[language];
  const [editor, setEditor] = useState<'origin' | 'idea' | null>(null);
  const [origin, setOrigin] = useState('');
  const [idea, setIdea] = useState('');
  const [savingOrigin, setSavingOrigin] = useState(false);
  const [editorError, setEditorError] = useState('');

  const close = useCallback(() => {
    setEditor(null);
    setEditorError('');
    onClose();
  }, [onClose]);
  const cancel = () => { Keyboard.dismiss(); setEditor(null); setEditorError(''); };

  const saveOrigin = async () => {
    if (!origin.trim() || savingOrigin || !canPlan) return;
    setSavingOrigin(true); setEditorError('');
    try { await updateProfile({ homeCity: origin.trim() }); setEditor(null); Keyboard.dismiss(); }
    catch (error) { setEditorError(error instanceof Error ? error.message : t('Could not save your starting city.')); }
    finally { setSavingOrigin(false); }
  };
  const startVoice = (event: GestureResponderEvent) => {
    close();
    openVoice(event, { initialPrompt: buildPlanningPrompt('', filter) });
  };
  const startTyped = (event: GestureResponderEvent) => {
    if (!canPlan || !idea.trim()) return;
    Keyboard.dismiss();
    openVoice(event, { initialPrompt: buildTypedPrompt(idea, filter), inputMode: 'text' });
    setIdea('');
    close();
  };

  const originText = profileStatus === 'loading' ? t('Loading your profile…')
    : profileStatus === 'error' ? t('Your profile needs a retry')
      : profile.homeCity ? t('Starting from {city}', { city: profile.homeCity }) : t('Set your starting city');

  return (
    <OverlayPanel visible={visible} onClose={close} side="bottom" closeLabel="Dismiss planner" followKeyboard>
      <View style={styles.head}>
        <View style={styles.headCopy}>
          <Text style={textStyles.muted}>{identity.greeting}</Text>
          <Text style={styles.heading} accessibilityRole="header">{t('Where to next?')}</Text>
        </View>
        <RoundButton icon="close" label="Close planner" onPress={() => { Keyboard.dismiss(); close(); }} />
      </View>

      {editor === null && (
        <>
          <Pressable
            style={styles.origin}
            disabled={!canPlan}
            onPress={() => { setOrigin(profile.homeCity); setEditor('origin'); setEditorError(''); }}
            accessibilityRole="button"
            accessibilityLabel={profile.homeCity ? `Change starting city, currently ${profile.homeCity}` : t('Set your starting city')}>
            <View style={styles.originIcon}><AppIcon name="pin" size={21} color={HomeColors.ink} /></View>
            <Text style={styles.originText} numberOfLines={1}>{originText}</Text>
            {canPlan && <Text style={textStyles.link}>{profile.homeCity ? t('Change') : t('Add →')}</Text>}
          </Pressable>

          <View style={styles.voice}>
            <Text style={textStyles.eyebrow}>✦ {t('YOUR NEXT GOOD STORY')}</Text>
            <Text style={styles.voiceTitle}>{t('A good trip starts\nwith your idea.')}</Text>
            <Pressable
              style={({ pressed }) => [styles.mic, pressed && styles.pressed, !canPlan && styles.disabled]}
              disabled={!canPlan}
              onPress={startVoice}
              accessibilityRole="button"
              accessibilityState={{ disabled: !canPlan }}
              accessibilityLabel="Start planning by voice">
              <AppIcon name="mic" size={34} color="#FFFFFF" />
            </Pressable>
            <Text style={styles.voiceHint}>{canPlan ? t('Say a place. We’ll work out the details.') : t('Load your profile to personalize a plan.')}</Text>
            <Text style={styles.voiceLanguage}>{languageName} · {t('from your profile')}</Text>
          </View>

          <Pressable
            style={({ pressed }) => [styles.typeButton, pressed && styles.pressed, !canPlan && styles.disabled]}
            disabled={!canPlan}
            onPress={() => { setEditor('idea'); setEditorError(''); }}
            accessibilityRole="button"
            accessibilityLabel="Type your trip idea">
            <Text style={styles.typeText}>{t('Type instead')}</Text>
            <View style={styles.typeArrow}><AppIcon name="arrow" size={22} color={HomeColors.ink} /></View>
          </Pressable>
        </>
      )}

      {editor === 'origin' && (
        <View style={styles.editor}>
          <Text style={styles.editorTitle}>{t('Where will your trips start?')}</Text>
          <TextInput autoFocus style={[styles.input, plainInput]} value={origin} onChangeText={setOrigin} placeholder={t('City or locality')} placeholderTextColor="#9BA1AE" maxLength={100} editable={!savingOrigin} accessibilityLabel="Starting city" onSubmitEditing={saveOrigin} returnKeyType="done" />
          <Text style={textStyles.muted}>{t(isDemoSession ? 'Saved to this temporary demo profile. You can change it for individual trips.' : 'Saved to your account. You can change it for individual trips.')}</Text>
          {!!editorError && <Text style={styles.error} accessibilityLiveRegion="polite">{editorError}</Text>}
          <View style={styles.actions}>
            <Pressable style={[styles.solid, (!origin.trim() || savingOrigin) && styles.disabled]} disabled={!origin.trim() || savingOrigin} onPress={saveOrigin} accessibilityRole="button">
              <Text style={styles.solidText}>{savingOrigin ? t('Saving…') : t('Save starting city')}</Text>
            </Pressable>
            <Pressable style={styles.cancel} disabled={savingOrigin} onPress={cancel} accessibilityRole="button"><Text style={textStyles.link}>{t('Cancel')}</Text></Pressable>
          </View>
        </View>
      )}

      {editor === 'idea' && (
        <View style={styles.editor}>
          <Text style={styles.editorTitle}>{t('What kind of break are you thinking of?')}</Text>
          <TextInput autoFocus multiline style={[styles.input, styles.multiline, plainInput]} value={idea} onChangeText={setIdea} placeholder={t('A destination, a quick escape, or an idea…')} placeholderTextColor="#9BA1AE" maxLength={1200} accessibilityLabel="Your trip idea" />
          <View style={styles.actions}>
            <Pressable style={[styles.solid, !idea.trim() && styles.disabled]} disabled={!idea.trim() || !canPlan} onPress={startTyped} accessibilityRole="button">
              <Text style={styles.solidText}>{t('Let’s plan →')}</Text>
            </Pressable>
            <Pressable style={styles.cancel} onPress={cancel} accessibilityRole="button"><Text style={textStyles.link}>{t('Cancel')}</Text></Pressable>
          </View>
        </View>
      )}
    </OverlayPanel>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  headCopy: { flex: 1 },
  heading: { fontFamily: Outfit.semibold, fontSize: 26, lineHeight: 33, color: HomeColors.ink },
  origin: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 60, marginTop: 16, paddingLeft: 8, paddingRight: 18, borderRadius: 30, backgroundColor: HomeColors.surface, ...softShadow },
  originIcon: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: HomeColors.background },
  originText: { flex: 1, fontFamily: Outfit.medium, fontSize: 15.5, color: HomeColors.ink },
  voice: { alignItems: 'center', marginTop: 14, paddingVertical: 20, paddingHorizontal: 18, borderRadius: 25, backgroundColor: HomeColors.surface, ...softShadow },
  voiceTitle: { marginTop: 8, textAlign: 'center', fontFamily: Outfit.semibold, fontSize: 22, lineHeight: 28, color: HomeColors.ink },
  mic: { width: 76, height: 76, borderRadius: 38, marginTop: 20, marginBottom: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: HomeColors.ink, boxShadow: '0px 0px 0px 10px rgba(10, 123, 216, 0.12)' },
  voiceHint: { ...textStyles.muted, textAlign: 'center' },
  voiceLanguage: { marginTop: 4, fontFamily: Outfit.regular, fontSize: 12, color: HomeColors.muted },
  typeButton: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 60, marginTop: 14, paddingLeft: 24, paddingRight: 6, borderRadius: 32, backgroundColor: HomeColors.ink },
  typeText: { flex: 1, fontFamily: Outfit.semibold, fontSize: 16, color: '#FFFFFF' },
  typeArrow: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', backgroundColor: '#FFFFFF' },
  pressed: { opacity: 0.85 },
  disabled: { opacity: 0.45 },
  editor: { gap: 12, marginTop: 16, padding: 18, borderRadius: 25, backgroundColor: HomeColors.surface, ...softShadow },
  editorTitle: { fontFamily: Outfit.semibold, fontSize: 17, lineHeight: 23, color: HomeColors.ink },
  input: { minHeight: 56, paddingHorizontal: 20, paddingVertical: 14, borderRadius: 28, borderWidth: 1, borderColor: HomeColors.line, fontFamily: Outfit.regular, fontSize: 16, color: HomeColors.ink, backgroundColor: HomeColors.surface },
  multiline: { minHeight: 104, borderRadius: 22, textAlignVertical: 'top' },
  error: { fontFamily: Outfit.regular, fontSize: 13, color: HomeColors.error },
  actions: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 14 },
  solid: { minHeight: 48, justifyContent: 'center', paddingHorizontal: 22, borderRadius: 26, backgroundColor: HomeColors.ink },
  solidText: { fontFamily: Outfit.semibold, fontSize: 14.5, color: '#FFFFFF' },
  cancel: { minHeight: 44, justifyContent: 'center' },
});
