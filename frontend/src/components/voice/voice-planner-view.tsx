import React, { useEffect, useRef } from 'react';
import {
  ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView,
  StyleSheet, Text, TextInput, View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { plainInput } from '@/components/auth/auth-theme';
import { AppIcon } from '@/components/ui/app-icon';
import { HomeColors, Outfit, softShadow } from '@/constants/home-theme';
import { AudioWaveform } from './audio-waveform';
import { getVoiceDetailChips, getVoiceReplyOptions, voiceText } from '@/utils/voice-presentation';
import type { VoiceLanguage } from '@/utils/profile-settings';
import type { TripIntakeDetails, TripIntakeField } from '@/utils/trip-intake';

interface Props {
  language: VoiceLanguage;
  details: TripIntakeDetails;
  question: string | null;
  questionField: TripIntakeField | null;
  error: string | null;
  transcript: string;
  listening: boolean;
  processing: boolean;
  starting: boolean;
  processingStage: string;
  recordingSeconds: number;
  ready: boolean;
  showTypedInput: boolean;
  typedInput: string;
  onChangeText: (text: string) => void;
  onToggleType: () => void;
  onSubmit: () => void;
  onReply: (value: string) => void;
  onCorrectDetail: (field: TripIntakeField) => void;
  onToggleMic: () => void;
  onBack: () => void;
  onRetry: () => void;
}

export function VoicePlannerView(props: Props) {
  const insets = useSafeAreaInsets();
  const t = (text: string) => voiceText(props.language, text);
  const inputRef = useRef<React.ComponentRef<typeof TextInput>>(null);
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const busy = props.processing || props.listening || props.starting;
  const chips = getVoiceDetailChips(props.details, props.language);
  const choices = getVoiceReplyOptions(props.questionField, props.language);
  const questionParts = props.question?.match(/^([\s\S]*?\?)\s+([\s\S]+)$/);
  const languageName = { 'en-IN': 'English', 'hi-IN': 'हिन्दी', 'en-hi': 'Hinglish' }[props.language];
  const recordingTime = `${Math.floor(props.recordingSeconds / 60)}:${String(props.recordingSeconds % 60).padStart(2, '0')}`;
  const micLabel = props.starting ? 'Opening microphone…' : props.listening ? 'Stop' : props.processing ? 'Cancel' : 'Tap to speak';

  useEffect(() => {
    if (!props.showTypedInput) return;
    const timer = setTimeout(() => inputRef.current?.focus(), 150);
    return () => clearTimeout(timer);
  }, [props.showTypedInput]);

  useEffect(() => {
    scrollRef.current?.scrollTo({ y: 0, animated: true });
  }, [props.question, props.error]);

  return (
    <View testID="voice-safe-area" style={[styles.safeArea, {
      paddingTop: insets.top, paddingBottom: insets.bottom,
      paddingLeft: insets.left, paddingRight: insets.right,
    }]}>
      <StatusBar style="dark" />
      <KeyboardAvoidingView style={styles.container} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={styles.brandRow} testID="voice-header">
          <View style={styles.brand}>
            <View style={styles.brandIcon}><AppIcon name="sparkle" size={21} color={HomeColors.blue} /></View>
            <View style={styles.brandCopy}>
              <Text style={styles.brandText}>Safar</Text>
              <Text style={styles.brandSubtitle}>{t('Trip assistant')}</Text>
            </View>
          </View>
          <Text style={styles.language}>{languageName}</Text>
        </View>

        <ScrollView ref={scrollRef} style={styles.scroll} contentContainerStyle={styles.scrollInner}
          keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
          <Text style={[styles.title, props.question && styles.followUpTitle]}>{t(props.question ? 'Let’s shape your trip.' : 'Let’s find your next story.')}</Text>
          {!props.question && <Text style={styles.subtitle}>{t('Tell me a place, or the kind of break you need.')}</Text>}

          {props.error && <View style={styles.errorCard} accessibilityLiveRegion="polite">
            <Text style={styles.errorTitle}>{t('LET’S TRY THAT AGAIN')}</Text>
            <Text style={styles.errorText}>{t(props.error)}</Text>
            <Pressable onPress={props.onRetry} disabled={busy || !props.ready} accessibilityRole="button" style={styles.retryButton}>
              <Text style={styles.retryText}>{t('Retry')}</Text>
            </Pressable>
          </View>}

          {props.question && <View style={styles.questionCard}>
            <View style={styles.questionHeading}><View style={styles.questionDot} /><Text style={styles.questionEyebrow}>{t('ONE MORE THING')}</Text></View>
            <Text style={styles.questionText} accessibilityLiveRegion="polite">{questionParts?.[1] || props.question}</Text>
            <Text style={styles.questionHint}>{questionParts?.[2] || t('Speak, type, or choose an answer below.')}</Text>
            {choices.length > 0 && <View style={styles.choices}>{choices.map(choice => <Pressable key={choice.value}
              accessibilityRole="button" onPress={() => props.onReply(choice.value)} disabled={busy || !props.ready}
              style={({ pressed }) => [styles.choice, pressed && styles.choicePressed, busy && styles.dimmed]}>
              <Text style={styles.choiceText}>{choice.label}</Text>
            </Pressable>)}</View>}
          </View>}

          {chips.length > 0 && <View style={styles.summary}>
            <Text style={styles.eyebrow}>{t('YOUR TRIP SO FAR')}</Text>
            <View style={styles.chips}>{chips.map(chip => <Pressable key={chip.field} style={styles.detailChip}
              onPress={() => props.onCorrectDetail(chip.field)} disabled={busy || !props.ready}
              accessibilityRole="button" accessibilityLabel={`${chip.label}: ${chip.value}. ${t('Tap a detail to change it')}`}>
              <Text style={styles.chipLabel}>{chip.label}</Text><Text style={styles.chipValue}>{chip.value} <Text style={styles.editMark}>↗</Text></Text>
            </Pressable>)}</View>
            <Text style={styles.summaryHint}>{t('Tap a detail to change it')}</Text>
          </View>}

          {props.transcript.length > 0 && <View style={styles.reply}>
            <Text style={styles.eyebrow}>{t('YOUR LATEST REPLY')}</Text>
            <Text style={styles.replyText}>“{props.transcript}”</Text>
          </View>}

          {!props.question && !props.transcript && !props.error && <View style={styles.example}>
            <Text style={styles.eyebrow}>{t('A QUICK EXAMPLE')}</Text>
            <Text style={styles.exampleText}>{t('“A quiet weekend in Munnar, with good food and nature.”')}</Text>
          </View>}
        </ScrollView>

        <View style={styles.bottomArea} testID="voice-bottom-controls">
          <View style={styles.voiceStatus} accessibilityLiveRegion="polite">
            {props.listening ? <>
              <View style={styles.recordingLine}><View style={styles.recordingDot} /><Text style={styles.statusText}>{t('Listening…')} {recordingTime}</Text></View>
              <AudioWaveform isListening color={HomeColors.blue} />
              <Text style={styles.statusHint}>{t(Platform.OS === 'web' ? 'Tap stop when you’re done.' : 'Your words will appear after transcription.')}</Text>
            </> : props.processing || props.starting ? <View style={styles.processingRow}>
              <ActivityIndicator size="small" color={HomeColors.blue} /><Text style={styles.statusText}>{t(props.starting ? 'Opening microphone…' : props.processingStage)}</Text>
            </View> : !props.ready ? <Text style={styles.statusHint}>{t('Profile is loading. Please wait before replying.')}</Text> : null}
          </View>

          {props.showTypedInput && <View style={styles.composer}>
            <TextInput ref={inputRef} style={[styles.input, plainInput]} value={props.typedInput} onChangeText={props.onChangeText}
              multiline maxLength={1200} placeholder={t(props.question ? 'Your reply…' : 'Your trip idea…')}
              placeholderTextColor="#9BA1AE" accessibilityLabel="Type a trip idea or reply" editable={!busy && props.ready} />
            <Pressable onPress={props.onSubmit} accessibilityRole="button" disabled={!props.typedInput.trim() || busy || !props.ready}
              style={[styles.send, (!props.typedInput.trim() || busy || !props.ready) && styles.dimmed]}>
              <Text style={styles.sendText}>{t('Send reply →')}</Text>
            </Pressable>
          </View>}

          <View style={styles.dock}>
            <Pressable onPress={props.onBack} accessibilityRole="button" accessibilityLabel="Close voice planner" style={styles.sideControl}>
              <View style={styles.sideIcon}><AppIcon name="back" size={24} color={HomeColors.ink} /></View><Text style={styles.controlText}>{t('Back')}</Text>
            </Pressable>
            <Pressable onPress={props.onToggleMic} disabled={props.starting || !props.ready} accessibilityRole="button"
              accessibilityLabel={t(micLabel)} accessibilityState={{ disabled: props.starting || !props.ready }}
              style={({ pressed }) => [styles.mic, props.listening && styles.micRecording, pressed && styles.micPressed, (props.starting || !props.ready) && styles.dimmed]}>
              {props.listening ? <View style={styles.stopIcon} /> : props.processing ? <Text style={styles.cancelIcon}>×</Text> : <AppIcon name="mic" size={34} color="#FFFFFF" />}
            </Pressable>
            <Pressable onPress={props.onToggleType} disabled={busy || !props.ready} accessibilityRole="button"
              accessibilityLabel={t(props.showTypedInput ? 'Voice' : 'Type')} accessibilityState={{ expanded: props.showTypedInput, disabled: busy || !props.ready }}
              style={[styles.sideControl, (busy || !props.ready) && styles.dimmed]}>
              <View style={styles.sideIcon}><AppIcon name={props.showTypedInput ? 'mic' : 'keyboard'} size={23} color={HomeColors.ink} /></View>
              <Text style={styles.controlText}>{t(props.showTypedInput ? 'Voice' : 'Type')}</Text>
            </Pressable>
          </View>
          <Text style={styles.micCaption}>{t(micLabel)}</Text>
        </View>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: HomeColors.background },
  container: { flex: 1 },
  brandRow: { paddingHorizontal: 22, paddingVertical: 10, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 },
  brandIcon: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center', backgroundColor: HomeColors.surface, ...softShadow },
  brandCopy: { flexShrink: 1 },
  brandText: { fontFamily: Outfit.semibold, color: HomeColors.ink, fontSize: 18, lineHeight: 22 },
  brandSubtitle: { fontFamily: Outfit.regular, color: HomeColors.muted, fontSize: 12, lineHeight: 16 },
  language: { fontFamily: Outfit.medium, color: HomeColors.ink, fontSize: 12.5, lineHeight: 17, paddingVertical: 9, paddingHorizontal: 15, backgroundColor: HomeColors.surface, borderWidth: 1, borderColor: HomeColors.line, borderRadius: 20, flexShrink: 0, overflow: 'hidden' },
  scroll: { flex: 1 },
  scrollInner: { paddingHorizontal: 24, paddingTop: 12, paddingBottom: 20 },
  title: { fontFamily: Outfit.semibold, color: HomeColors.ink, fontSize: 30, lineHeight: 37, maxWidth: 340 },
  followUpTitle: { fontSize: 24, lineHeight: 30, marginBottom: 18 },
  subtitle: { fontFamily: Outfit.regular, color: HomeColors.muted, fontSize: 15, lineHeight: 22, marginTop: 8, marginBottom: 22 },
  summary: { marginBottom: 20 },
  eyebrow: { fontFamily: Outfit.semibold, color: HomeColors.muted, fontSize: 10.5, letterSpacing: 1.5, marginBottom: 10 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  detailChip: { backgroundColor: HomeColors.surface, borderWidth: 1, borderColor: HomeColors.line, paddingHorizontal: 16, paddingVertical: 8, borderRadius: 24, minHeight: 50, maxWidth: '100%', justifyContent: 'center' },
  chipLabel: { fontFamily: Outfit.regular, fontSize: 10.5, color: HomeColors.muted },
  chipValue: { fontFamily: Outfit.semibold, fontSize: 13.5, color: HomeColors.ink, flexShrink: 1 },
  editMark: { color: HomeColors.blue },
  summaryHint: { fontFamily: Outfit.regular, color: HomeColors.muted, fontSize: 11.5, marginTop: 9 },
  questionCard: { backgroundColor: HomeColors.surface, borderRadius: 25, padding: 22, marginBottom: 18, ...softShadow },
  questionHeading: { flexDirection: 'row', alignItems: 'center', gap: 7, marginBottom: 12 },
  questionDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: HomeColors.blue },
  questionEyebrow: { fontFamily: Outfit.semibold, color: HomeColors.blue, fontSize: 10.5, letterSpacing: 1.5 },
  questionText: { fontFamily: Outfit.semibold, color: HomeColors.ink, fontSize: 22, lineHeight: 29 },
  questionHint: { fontFamily: Outfit.regular, color: HomeColors.muted, fontSize: 13, lineHeight: 19, marginTop: 10 },
  choices: { flexDirection: 'row', flexWrap: 'wrap', gap: 9, marginTop: 16 },
  choice: { borderRadius: 24, minHeight: 44, justifyContent: 'center', paddingHorizontal: 18, paddingVertical: 10, borderWidth: 1, borderColor: HomeColors.line, backgroundColor: HomeColors.surface },
  choicePressed: { backgroundColor: HomeColors.blueTint, borderColor: HomeColors.blue },
  choiceText: { fontFamily: Outfit.medium, color: HomeColors.ink, fontSize: 14 },
  reply: { backgroundColor: HomeColors.blueTint, borderRadius: 25, padding: 18 },
  replyText: { fontFamily: Outfit.medium, color: HomeColors.ink, fontSize: 15.5, lineHeight: 23 },
  example: { marginTop: 4, padding: 20, borderRadius: 25, backgroundColor: HomeColors.surface, ...softShadow },
  exampleText: { fontFamily: Outfit.medium, color: HomeColors.ink, fontSize: 19, lineHeight: 27 },
  errorCard: { backgroundColor: '#FFF3E9', borderRadius: 25, padding: 20, marginBottom: 18 },
  errorTitle: { fontFamily: Outfit.semibold, color: '#9A5B16', fontSize: 10.5, letterSpacing: 1.2, marginBottom: 8 },
  errorText: { fontFamily: Outfit.regular, color: HomeColors.ink, fontSize: 14, lineHeight: 21 },
  retryButton: { minHeight: 44, justifyContent: 'center', alignSelf: 'flex-start', paddingRight: 20, marginTop: 4 },
  retryText: { fontFamily: Outfit.semibold, color: HomeColors.blue, fontSize: 14 },
  bottomArea: { backgroundColor: HomeColors.surface, paddingHorizontal: 22, paddingTop: 10, paddingBottom: 8, borderTopLeftRadius: 30, borderTopRightRadius: 30, boxShadow: '0px -6px 26px rgba(25, 40, 70, 0.09)' },
  voiceStatus: { minHeight: 22, alignItems: 'center', justifyContent: 'center', paddingVertical: 6 },
  recordingLine: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  recordingDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: HomeColors.alert },
  statusText: { fontFamily: Outfit.medium, color: HomeColors.ink, fontSize: 13.5, lineHeight: 19, flexShrink: 1, textAlign: 'center' },
  statusHint: { fontFamily: Outfit.regular, color: HomeColors.muted, fontSize: 12.5, lineHeight: 18, textAlign: 'center' },
  processingRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  composer: { backgroundColor: HomeColors.background, borderRadius: 24, padding: 10, marginTop: 4, marginBottom: 8, borderWidth: 1, borderColor: HomeColors.line },
  input: { fontFamily: Outfit.regular, color: HomeColors.ink, fontSize: 16, lineHeight: 22, minHeight: 48, maxHeight: 105, padding: 8, textAlignVertical: 'top' },
  send: { alignSelf: 'flex-end', backgroundColor: HomeColors.blue, minHeight: 44, borderRadius: 22, justifyContent: 'center', paddingHorizontal: 20, marginTop: 4 },
  sendText: { fontFamily: Outfit.semibold, color: '#FFFFFF', fontSize: 13.5 },
  dock: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-around', gap: 18, paddingTop: 6 },
  sideControl: { minWidth: 64, minHeight: 64, alignItems: 'center', justifyContent: 'center', gap: 4 },
  sideIcon: { width: 46, height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center', backgroundColor: HomeColors.background },
  controlText: { fontFamily: Outfit.medium, fontSize: 12, color: HomeColors.ink },
  mic: { width: 76, height: 76, borderRadius: 38, backgroundColor: HomeColors.ink, alignItems: 'center', justifyContent: 'center', boxShadow: '0px 0px 0px 9px rgba(10, 123, 216, 0.14)' },
  micRecording: { backgroundColor: HomeColors.blue, boxShadow: '0px 0px 0px 11px rgba(10, 123, 216, 0.22)' },
  micPressed: { transform: [{ scale: 0.95 }] },
  stopIcon: { width: 22, height: 22, borderRadius: 5, backgroundColor: '#FFFFFF' },
  cancelIcon: { color: '#FFFFFF', fontSize: 38, lineHeight: 42 },
  micCaption: { fontFamily: Outfit.regular, color: HomeColors.muted, fontSize: 11.5, lineHeight: 17, marginTop: 8, textAlign: 'center' },
  dimmed: { opacity: 0.45 },
});
