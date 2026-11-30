import React, { useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput } from 'react-native';
import { router } from 'expo-router';

import { AuthButton, AuthField, FormMessage } from '@/components/auth/auth-controls';
import { AuthShell } from '@/components/auth/auth-shell';
import { AuthColors } from '@/components/auth/auth-theme';
import { useAuth } from '@/context/auth-state';
import { isValidEmail, validatePassword } from '@/utils/auth';
import { Outfit } from '@/constants/home-theme';

export default function AuthScreen() {
  const { loginWithEmail, signupWithEmail } = useAuth();
  const [mode, setMode] = useState<'login' | 'signup'>('signup');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [hasSubmitted, setHasSubmitted] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState('');
  const passwordRef = useRef<React.ComponentRef<typeof TextInput>>(null);

  const isLogin = mode === 'login';
  const isEmailValid = isValidEmail(email);
  const passwordCheck = validatePassword(password);

  const toggleMode = () => {
    setMode((prev) => (prev === 'login' ? 'signup' : 'login'));
    setHasSubmitted(false);
    setFormError('');
  };

  const handleSubmit = async () => {
    if (isSubmitting) return;
    setHasSubmitted(true);
    setFormError('');
    if (!isEmailValid || !passwordCheck.isValid) return;

    setIsSubmitting(true);
    try {
      const res = isLogin
        ? await loginWithEmail(email, password)
        : await signupWithEmail(email, password);

      if (!isLogin && res.success && res.requiresEmailConfirmation) {
        setPassword('');
        setHasSubmitted(false);
        router.push('/email-otp');
      } else if (!res.success || !res.user || !res.session) {
        setFormError(res.error || (isLogin ? 'Could not log you in. Please try again.' : 'Could not create your account. Please try again.'));
      }
    } catch {
      setFormError('Unable to complete authentication. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AuthShell
      photoHeader
      backLabel="Return home"
      title={isLogin ? 'Good to see\nyou again.' : 'Create your\nSafar account.'}
      subtitle={isLogin
        ? 'Sign in and pick up where your next adventure begins.'
        : 'Save your plans and find your next favorite place.'}
      footer={
        <Pressable
          onPress={toggleMode}
          style={styles.switch}
          accessibilityRole="button"
          accessibilityLabel={isLogin ? 'Switch to sign up' : 'Switch to log in'}>
          <Text style={styles.switchText}>
            {isLogin ? 'New to Safar?  ' : 'Already have an account?  '}
            <Text style={styles.switchAction}>{isLogin ? 'Create an account' : 'Log in'}</Text>
          </Text>
        </Pressable>
      }>
      <AuthField
        label="Email address"
        placeholder="you@example.com"
        value={email}
        onChangeText={(value) => { setEmail(value); setFormError(''); }}
        error={hasSubmitted && !isEmailValid ? 'Enter a valid email address, like you@example.com.' : ''}
        autoCapitalize="none"
        keyboardType="email-address"
        autoCorrect={false}
        autoComplete="email"
        returnKeyType="next"
        submitBehavior="submit"
        onSubmitEditing={() => passwordRef.current?.focus()}
        accessibilityLabel="Email input"
      />
      <AuthField
        inputRef={passwordRef}
        label="Password"
        placeholder={isLogin ? 'Enter your password' : 'Create a password'}
        value={password}
        onChangeText={(value) => { setPassword(value); setFormError(''); }}
        error={hasSubmitted ? passwordCheck.error : ''}
        hint={isLogin ? '' : 'Use at least 6 characters.'}
        secureTextEntry={!showPassword}
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete={isLogin ? 'current-password' : 'new-password'}
        returnKeyType="go"
        onSubmitEditing={handleSubmit}
        accessibilityLabel="Password input"
        trailing={
          <Pressable
            style={styles.reveal}
            onPress={() => setShowPassword((prev) => !prev)}
            accessibilityRole="button"
            accessibilityLabel={showPassword ? 'Hide password' : 'Show password'}>
            <Text style={styles.revealText}>{showPassword ? 'Hide' : 'Show'}</Text>
          </Pressable>
        }
      />
      <FormMessage message={formError} />
      <AuthButton
        label={isSubmitting
          ? isLogin ? 'Logging in…' : 'Sending code…'
          : isLogin ? 'Log in' : 'Send verification code'}
        busy={isSubmitting}
        onPress={handleSubmit}
        accessibilityLabel={isLogin ? 'Log in' : 'Send verification code'}
      />
      {!isLogin && <Text style={styles.note}>We’ll email you a code before your account is created.</Text>}
    </AuthShell>
  );
}

const styles = StyleSheet.create({
  reveal: { minWidth: 48, minHeight: 44, alignItems: 'flex-end', justifyContent: 'center' },
  revealText: { fontFamily: Outfit.semibold, fontSize: 13, color: AuthColors.accent },
  note: { fontFamily: Outfit.regular, paddingHorizontal: 12, fontSize: 12.5, lineHeight: 18, textAlign: 'center', color: AuthColors.muted },
  switch: { minHeight: 48, justifyContent: 'center', paddingHorizontal: 12 },
  switchText: { fontFamily: Outfit.regular, fontSize: 14, textAlign: 'center', color: AuthColors.muted },
  switchAction: { fontFamily: Outfit.semibold, color: AuthColors.accent },
});
