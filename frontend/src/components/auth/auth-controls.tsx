import React, { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View, type TextInputProps } from 'react-native';
import { MailIcon } from '@/components/icons';
import { AuthColors, plainInput } from './auth-theme';
import { Outfit } from '@/constants/home-theme';

type InputProps = TextInputProps & { inputRef?: React.Ref<React.ComponentRef<typeof TextInput>> };

function useFocusState({ onFocus, onBlur }: TextInputProps) {
  const [focused, setFocused] = useState(false);
  return {
    focused,
    handlers: {
      onFocus: ((event) => { setFocused(true); onFocus?.(event); }) as NonNullable<TextInputProps['onFocus']>,
      onBlur: ((event) => { setFocused(false); onBlur?.(event); }) as NonNullable<TextInputProps['onBlur']>,
    },
  };
}

export function AuthField({ label, error, hint, trailing, inputRef, style, ...props }:
  InputProps & { label: string; error?: string; hint?: string; trailing?: React.ReactNode }) {
  const { focused, handlers } = useFocusState(props);
  return (
    <View>
      <View style={[styles.field, focused && styles.fieldFocused, !!error && styles.fieldError]}>
        <View style={styles.fieldBody}>
          <Text style={styles.label}>{label}</Text>
          <TextInput
            {...props}
            {...handlers}
            ref={inputRef}
            style={[styles.input, plainInput, style]}
            placeholderTextColor={AuthColors.placeholder}
          />
        </View>
        {trailing}
      </View>
      {error ? <Text style={styles.error} accessibilityLiveRegion="polite">{error}</Text>
        : hint ? <Text style={styles.hint}>{hint}</Text> : null}
    </View>
  );
}

export function PhoneField({ error, inputRef, ...props }: InputProps & { error?: string }) {
  const { focused, handlers } = useFocusState(props);
  return (
    <View>
      <View style={[styles.field, styles.phoneField, focused && styles.fieldFocused, !!error && styles.fieldError]}>
        <View style={styles.country} accessible accessibilityLabel="India, country code plus 91">
          <View style={styles.flag}>
            <View style={[styles.flagStripe, styles.flagSaffron]} />
            <View style={[styles.flagStripe, styles.flagWhite]}><View style={styles.flagWheel} /></View>
            <View style={[styles.flagStripe, styles.flagGreen]} />
          </View>
          <Text style={styles.countryCode} maxFontSizeMultiplier={1.2}>+91</Text>
        </View>
        <View style={styles.fieldBody}>
          <Text style={styles.label}>Mobile number</Text>
          <TextInput
            {...props}
            {...handlers}
            ref={inputRef}
            style={[styles.input, styles.phoneInput, plainInput]}
            placeholderTextColor={AuthColors.placeholder}
          />
        </View>
      </View>
      {!!error && <Text style={styles.error} accessibilityLiveRegion="polite">{error}</Text>}
    </View>
  );
}

export function AuthButton({ label, onPress, disabled = false, busy = false, accessibilityLabel }:
  { label: string; onPress: () => void; disabled?: boolean; busy?: boolean; accessibilityLabel: string }) {
  const inactive = disabled && !busy;
  return (
    <Pressable
      style={({ pressed }) => [styles.button, pressed && styles.buttonPressed, inactive && styles.buttonDisabled]}
      disabled={disabled || busy}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ disabled: disabled || busy, busy }}
      accessibilityLabel={accessibilityLabel}>
      {busy && <ActivityIndicator size="small" color="#FFFFFF" />}
      <Text style={[styles.buttonText, inactive && styles.buttonTextDisabled]}>{label}</Text>
    </Pressable>
  );
}

export function EmailButton({ onPress }: { onPress: () => void }) {
  return (
    <Pressable
      style={({ pressed }) => [styles.emailButton, pressed && styles.emailButtonPressed]}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel="Continue with email">
      <View style={styles.emailIcon}><MailIcon size={18} color={AuthColors.accent} /></View>
      <Text style={styles.emailText}>Continue with email</Text>
      <View style={styles.chevron} />
    </Pressable>
  );
}

export function FormMessage({ message, tone = 'error' }: { message: string; tone?: 'error' | 'success' }) {
  if (!message) return null;
  const success = tone === 'success';
  return (
    <View style={[styles.message, success && styles.messageSuccess]} accessibilityLiveRegion="polite">
      <Text style={[styles.messageText, success && styles.messageTextSuccess]}>{message}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 66,
    paddingHorizontal: 18,
    paddingVertical: 10,
    gap: 12,
    borderRadius: 20,
    borderWidth: 1.5,
    borderColor: AuthColors.line,
    backgroundColor: AuthColors.surface,
  },
  fieldFocused: { borderColor: AuthColors.accent },
  fieldError: { borderColor: AuthColors.error },
  fieldBody: { flex: 1, minWidth: 0, gap: 3 },
  label: { fontFamily: Outfit.medium, fontSize: 11.5, letterSpacing: 0.2, color: AuthColors.muted },
  input: { fontFamily: Outfit.medium, padding: 0, minHeight: 24, fontSize: 16, color: AuthColors.ink },
  phoneField: { paddingLeft: 9 },
  phoneInput: { fontSize: 17, letterSpacing: 0.6 },
  country: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    alignSelf: 'stretch',
    minHeight: 44,
    paddingHorizontal: 12,
    borderRadius: 13,
    backgroundColor: AuthColors.tint,
  },
  flag: { width: 22, height: 15, borderRadius: 3, overflow: 'hidden', borderWidth: StyleSheet.hairlineWidth, borderColor: '#D3D8DF' },
  flagStripe: { flex: 1 },
  flagSaffron: { backgroundColor: '#FF9933' },
  flagWhite: { backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' },
  flagWheel: { width: 3, height: 3, borderRadius: 1.5, backgroundColor: '#1F3A93' },
  flagGreen: { backgroundColor: '#138808' },
  countryCode: { fontFamily: Outfit.semibold, fontSize: 16, color: AuthColors.ink },
  error: { fontFamily: Outfit.regular, marginTop: 8, paddingHorizontal: 6, fontSize: 12.5, lineHeight: 18, color: AuthColors.error },
  hint: { fontFamily: Outfit.regular, marginTop: 8, paddingHorizontal: 6, fontSize: 12.5, lineHeight: 18, color: AuthColors.muted },
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    minHeight: 58,
    paddingHorizontal: 20,
    borderRadius: 29,
    backgroundColor: AuthColors.accent,
  },
  buttonPressed: { backgroundColor: AuthColors.accentPressed },
  buttonDisabled: { backgroundColor: AuthColors.disabled },
  buttonText: { fontFamily: Outfit.semibold, fontSize: 16, letterSpacing: 0.1, color: '#FFFFFF', textAlign: 'center' },
  buttonTextDisabled: { color: AuthColors.disabledText },
  emailButton: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 60,
    paddingLeft: 9,
    paddingRight: 22,
    gap: 12,
    borderRadius: 30,
    borderWidth: 1.5,
    borderColor: AuthColors.line,
    backgroundColor: AuthColors.surface,
  },
  emailButtonPressed: { backgroundColor: '#EEF1F5' },
  emailIcon: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center', backgroundColor: AuthColors.tint },
  emailText: { fontFamily: Outfit.semibold, flex: 1, fontSize: 15.5, color: AuthColors.ink },
  chevron: {
    width: 8,
    height: 8,
    borderTopWidth: 1.8,
    borderRightWidth: 1.8,
    borderColor: AuthColors.muted,
    transform: [{ rotate: '45deg' }],
  },
  message: { padding: 14, borderRadius: 16, backgroundColor: AuthColors.errorTint },
  messageSuccess: { backgroundColor: AuthColors.tint },
  messageText: { fontFamily: Outfit.regular, fontSize: 13, lineHeight: 19, color: AuthColors.error },
  messageTextSuccess: { color: AuthColors.accent },
});
