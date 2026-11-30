import React, { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { router } from 'expo-router';

import { AuthButton, FormMessage } from '@/components/auth/auth-controls';
import { AuthShell } from '@/components/auth/auth-shell';
import { AuthColors } from '@/components/auth/auth-theme';
import { CodeInput } from '@/components/auth/code-input';
import { ShieldCheckIcon } from '@/components/icons';
import { useAuth } from '@/context/auth-state';
import { Outfit } from '@/constants/home-theme';

export default function EmailOtpScreen() {
  const { pendingSignupEmail, verifyEmailSignupOtp, resendEmailSignupOtp } = useAuth();
  const [code, setCode] = useState('');
  const [secondsLeft, setSecondsLeft] = useState(60);
  const [isVerifying, setIsVerifying] = useState(false);
  const [isResending, setIsResending] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const verifyingRef = useRef(false);
  const inputRef = useRef<React.ComponentRef<typeof TextInput>>(null);
  const isCodeReady = /^\d{6,8}$/.test(code);

  useEffect(() => {
    const timer = setTimeout(() => inputRef.current?.focus(), 250);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (secondsLeft <= 0) return;
    const timer = setTimeout(() => setSecondsLeft((current) => current - 1), 1000);
    return () => clearTimeout(timer);
  }, [secondsLeft]);

  const handleVerify = async () => {
    if (verifyingRef.current) return;
    if (!pendingSignupEmail) {
      setError('This sign-up has expired. Go back and enter your details again.');
      return;
    }
    if (!isCodeReady) {
      setError('Enter the verification code from your email.');
      return;
    }

    verifyingRef.current = true;
    setIsVerifying(true);
    setError('');
    setNotice('');
    try {
      const result = await verifyEmailSignupOtp(code);
      if (!result.success || !result.user || !result.session) {
        setError(result.error || 'Check the code and try again.');
      }
      // The authenticated route guard moves the new account into the app.
    } catch {
      setError('Could not verify your email. Check your connection and try again.');
    } finally {
      verifyingRef.current = false;
      setIsVerifying(false);
    }
  };

  const handleResend = async () => {
    if (!pendingSignupEmail || isResending || isVerifying || secondsLeft > 0) return;
    setIsResending(true);
    setNotice('');
    try {
      const result = await resendEmailSignupOtp();
      if (!result.success) throw new Error(result.error || 'Could not send another code.');
      setSecondsLeft(60);
      setCode('');
      setError('');
      setNotice(`A new code is on its way to ${pendingSignupEmail}.`);
      inputRef.current?.focus();
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Could not resend the code. Please try again.');
    } finally {
      setIsResending(false);
    }
  };

  return (
    <AuthShell
      backLabel="Back to sign up"
      title="Verify your email."
      subtitle={
        <>
          Enter the verification code we sent to{'\n'}
          <Text style={styles.email}>{pendingSignupEmail || 'your email address'}</Text>
        </>
      }
      footer={
        <View style={styles.trust}>
          <ShieldCheckIcon size={15} color={AuthColors.muted} />
          <Text style={styles.trustText}>Keep your email verification code private</Text>
        </View>
      }>
      <CodeInput
        inputRef={inputRef}
        value={code}
        onChangeCode={(value) => { setCode(value); setError(''); }}
        minLength={6}
        maxLength={8}
        hasError={!!error}
        autoComplete="one-time-code"
        returnKeyType="done"
        onSubmitEditing={handleVerify}
        accessibilityLabel="Email verification code"
      />
      <FormMessage message={error} />
      <FormMessage message={notice} tone="success" />
      <AuthButton
        label={isVerifying ? 'Verifying…' : 'Verify and create account'}
        busy={isVerifying}
        disabled={!isCodeReady || !pendingSignupEmail}
        onPress={handleVerify}
        accessibilityLabel="Verify email and create account"
      />
      <View style={styles.links}>
        {secondsLeft > 0 ? (
          <Text style={styles.prompt}>Didn’t get it? Resend in <Text style={styles.timer}>{secondsLeft}s</Text></Text>
        ) : (
          <Pressable
            style={styles.link}
            onPress={handleResend}
            disabled={isResending || isVerifying || !pendingSignupEmail}
            accessibilityRole="button">
            <Text style={styles.linkText}>{isResending ? 'Sending…' : 'Send a new code'}</Text>
          </Pressable>
        )}
        <Pressable style={styles.link} onPress={() => router.back()} accessibilityRole="button">
          <Text style={styles.changeText}>Use a different email</Text>
        </Pressable>
      </View>
    </AuthShell>
  );
}

const styles = StyleSheet.create({
  email: { fontFamily: Outfit.semibold, color: AuthColors.ink },
  links: { alignItems: 'center', marginTop: 4 },
  prompt: { fontFamily: Outfit.regular, paddingVertical: 8, fontSize: 13.5, color: AuthColors.muted },
  timer: { fontFamily: Outfit.semibold, color: AuthColors.ink },
  link: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 12 },
  linkText: { fontFamily: Outfit.semibold, fontSize: 14, color: AuthColors.accent },
  changeText: { fontFamily: Outfit.medium, fontSize: 13.5, color: AuthColors.muted, textDecorationLine: 'underline' },
  trust: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7 },
  trustText: { fontFamily: Outfit.regular, flexShrink: 1, fontSize: 12, color: AuthColors.muted },
});
