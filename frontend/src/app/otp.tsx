import React, { useState, useEffect, useRef } from 'react';
import { View, Text, TextInput, Pressable, StyleSheet } from 'react-native';

import { AuthButton, FormMessage } from '@/components/auth/auth-controls';
import { AuthShell } from '@/components/auth/auth-shell';
import { AuthColors } from '@/components/auth/auth-theme';
import { CodeInput } from '@/components/auth/code-input';
import { ShieldCheckIcon } from '@/components/icons';
import { useAuth } from '@/context/auth-state';
import { formatPhoneNumber } from '@/utils/phone';
import { DEMO_OTP_CODE } from '@/utils/demo-auth';
import { Outfit } from '@/constants/home-theme';

export default function OtpScreen() {
  const { activeOtpPhone, verifyPhoneOtp, sendPhoneOtp, isDemoPhoneOtp } = useAuth();
  const [code, setCode] = useState('');
  const [secondsLeft, setSecondsLeft] = useState(30);
  const [isVerifying, setIsVerifying] = useState(false);
  const verifyingRef = useRef(false);
  const [isResending, setIsResending] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const inputRef = useRef<React.ComponentRef<typeof TextInput>>(null);

  const displayPhone = activeOtpPhone ? formatPhoneNumber(activeOtpPhone) : 'your number';

  useEffect(() => {
    // Focus keyboard on mount
    const timer = setTimeout(() => {
      inputRef.current?.focus();
    }, 200);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (secondsLeft <= 0) return;
    const interval = setInterval(() => {
      setSecondsLeft((prev) => prev - 1);
    }, 1000);
    return () => clearInterval(interval);
  }, [secondsLeft]);

  const handleCodeChange = (cleaned: string) => {
    setCode(cleaned);
    setError('');
    if (cleaned.length === 6) {
      handleVerify(cleaned);
    }
  };

  const handleVerify = async (codeToVerify?: string) => {
    if (verifyingRef.current) return;
    const targetCode = codeToVerify || code;
    if (targetCode.length !== 6) {
      setError('Enter all 6 digits of the code.');
      return;
    }

    verifyingRef.current = true;
    setIsVerifying(true);
    setError('');
    setNotice('');
    try {
      const res = await verifyPhoneOtp(targetCode);
      if (!res.success || !res.user || (!isDemoPhoneOtp && !res.session)) {
        setError(res.error || 'That code is not correct. Please try again.');
      }
    } catch {
      setError('Unable to verify the code. Please check your network connection.');
    } finally {
      verifyingRef.current = false;
      setIsVerifying(false);
    }
  };

  const handleResend = async () => {
    if (!activeOtpPhone || isResending || isVerifying || secondsLeft > 0) return;
    setIsResending(true);
    setNotice('');
    try {
      const result = await sendPhoneOtp(activeOtpPhone);
      if (!result.success) throw new Error(result.error || 'Could not resend code.');
      setSecondsLeft(30); setCode(''); setError('');
      setNotice('Code resent. Check your SMS messages.');
      inputRef.current?.focus();
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Could not resend the code. Please try again.');
    } finally { setIsResending(false); }
  };

  const isComplete = code.length === 6;

  return (
    <AuthShell
      backLabel="Back to phone number"
      title={'Check your\nphone.'}
      subtitle={
        <>
          {isDemoPhoneOtp ? 'Demo sign-in for ' : 'We sent a 6-digit code to '}
          <Text style={styles.phone}>+91 {displayPhone}</Text>
        </>
      }
      footer={
        <View style={styles.trust}>
          <ShieldCheckIcon size={15} color={AuthColors.muted} />
          <Text style={styles.trustText}>{isDemoPhoneOtp ? 'Demo session only · no account created' : 'Your session is protected and encrypted'}</Text>
        </View>
      }>
      {isDemoPhoneOtp && (
        <View style={styles.demo}>
          <View style={styles.demoCopy}>
            <Text style={styles.demoLabel}>Demo code</Text>
            <Text style={styles.demoNote}>No SMS is sent</Text>
          </View>
          <Text style={styles.demoCode} selectable>{DEMO_OTP_CODE}</Text>
        </View>
      )}
      <CodeInput
        inputRef={inputRef}
        value={code}
        onChangeCode={handleCodeChange}
        minLength={6}
        maxLength={6}
        hasError={!!error}
        autoComplete="sms-otp"
        editable={!isVerifying}
        accessibilityLabel="6-digit phone verification code"
      />
      <FormMessage message={error} />
      <FormMessage message={notice} tone="success" />
      <AuthButton
        label={isVerifying ? 'Verifying…' : 'Verify and continue'}
        busy={isVerifying}
        disabled={!isComplete}
        onPress={() => handleVerify()}
        accessibilityLabel="Verify and continue"
      />
      {isDemoPhoneOtp ? (
        <Text style={styles.resendNote}>This temporary profile is stored in memory only.</Text>
      ) : secondsLeft > 0 ? (
        <Text style={styles.resendNote}>
          Resend code in <Text style={styles.timer}>0:{secondsLeft < 10 ? `0${secondsLeft}` : secondsLeft}</Text>
        </Text>
      ) : (
        <Pressable onPress={handleResend} disabled={isResending || isVerifying} style={styles.resend} accessibilityRole="button">
          <Text style={styles.resendText}>{isResending ? 'Sending…' : 'Resend code'}</Text>
        </Pressable>
      )}
    </AuthShell>
  );
}

const styles = StyleSheet.create({
  phone: { fontFamily: Outfit.semibold, color: AuthColors.ink },
  demo: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 10,
    paddingHorizontal: 18,
    paddingVertical: 14,
    marginBottom: 6,
    borderRadius: 20,
    backgroundColor: AuthColors.tint,
  },
  demoCopy: { gap: 2 },
  demoLabel: { fontFamily: Outfit.semibold, fontSize: 13.5, color: AuthColors.accent },
  demoNote: { fontFamily: Outfit.regular, fontSize: 12, color: AuthColors.muted },
  demoCode: { fontFamily: Outfit.bold, fontSize: 22, letterSpacing: 3, color: AuthColors.accent },
  resendNote: { fontFamily: Outfit.regular, fontSize: 13, lineHeight: 19, textAlign: 'center', color: AuthColors.muted },
  timer: { fontFamily: Outfit.semibold, color: AuthColors.ink },
  resend: { alignSelf: 'center', minHeight: 44, justifyContent: 'center', paddingHorizontal: 12 },
  resendText: { fontFamily: Outfit.semibold, fontSize: 14, color: AuthColors.accent },
  trust: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7 },
  trustText: { fontFamily: Outfit.regular, flexShrink: 1, fontSize: 12, color: AuthColors.muted },
});
