import React from 'react';
import { homeText } from '@/utils/home-copy';
import { Pressable, StyleSheet, Text, View, type GestureResponderEvent } from 'react-native';
import { ArrowRightIcon, MicIcon, SparkleIcon } from '@/components/icons';

export function VoiceHeroCard({ onMicPress, onTypePress, languageLabel, disabled, language = 'en-IN' }: {
  onMicPress: (event: GestureResponderEvent) => void; onTypePress: () => void;
  languageLabel: string; disabled: boolean; language?: string;
}) {
  const t = (text: string) => homeText(language, text);
  return (
    <View style={styles.card}>
      <View style={styles.ring} />
      <View style={styles.labelRow}><SparkleIcon size={12} color="#CCEB9E" /><Text style={styles.eyebrow}>{t("YOUR NEXT GOOD STORY")}</Text></View>
      <View style={styles.main}>
        <View style={styles.copy}><Text style={styles.title}>{t('A good trip starts\nwith your idea.')}</Text>
          <Text style={styles.hint}>{disabled ? t("Load your profile to personalize a plan.") : t("Say a place. We’ll work out the details.")}</Text>
        </View>
        <Pressable style={({ pressed }) => [styles.mic, pressed && styles.pressed, disabled && styles.disabled]} disabled={disabled}
          onPress={onMicPress} accessibilityRole="button" accessibilityLabel="Start planning by voice" accessibilityState={{ disabled }}>
          <MicIcon size={26} color="#203E27" />
        </Pressable>
      </View>
      <View style={styles.bottom}>
        <Text style={styles.language}>{languageLabel} · {t("from your profile")}</Text>
        <Pressable onPress={onTypePress} disabled={disabled} style={styles.typeButton} accessibilityRole="button" accessibilityLabel="Type your trip idea">
          <Text style={styles.typeText}>{t("Type instead")}</Text><ArrowRightIcon size={12} color="#ECF5E4" />
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: '#1A4331', borderRadius: 24, paddingHorizontal: 20, paddingTop: 19, paddingBottom: 8, overflow: 'hidden' },
  ring: { width: 190, height: 190, borderWidth: 30, borderColor: 'rgba(228,242,196,0.035)', borderRadius: 95, position: 'absolute', right: -65, top: -33 },
  labelRow: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  eyebrow: { fontSize: 9, fontWeight: '700', letterSpacing: 1.6, color: '#CBE0B6' },
  main: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingTop: 13, paddingBottom: 16 },
  copy: { flex: 1 },
  title: { color: '#FAF9EB', fontSize: 24, lineHeight: 29, fontWeight: '600', letterSpacing: -0.5 },
  hint: { color: '#B5C8B5', fontSize: 11.5, lineHeight: 17, marginTop: 9 },
  mic: { width: 62, height: 62, borderRadius: 31, backgroundColor: '#D6EF99', alignItems: 'center', justifyContent: 'center', borderWidth: 5, borderColor: '#436849' },
  pressed: { transform: [{ scale: 0.95 }], backgroundColor: '#E2F5B8' }, disabled: { opacity: 0.5 },
  bottom: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', borderTopWidth: 1, borderTopColor: '#345641', gap: 8 },
  language: { fontSize: 10.5, color: '#B5C8B5', flexShrink: 1 },
  typeButton: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 7 },
  typeText: { color: '#F2F5E5', fontSize: 11.5, fontWeight: '600' },
});
