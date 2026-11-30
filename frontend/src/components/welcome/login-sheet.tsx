import React, { useCallback, useEffect, useState } from 'react';
import {
  Animated,
  BackHandler,
  Keyboard,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useReducedMotion } from 'react-native-reanimated';
import { router, useFocusEffect } from 'expo-router';

import { AuthButton, EmailButton, PhoneField } from '@/components/auth/auth-controls';
import { AuthColors } from '@/components/auth/auth-theme';
import { ShieldCheckIcon } from '@/components/icons';
import { KeyboardFollow, SheetSkirt } from '@/components/ui/keyboard-follow';
import { useAuth } from '@/context/auth-state';
import { cleanPhoneNumber, formatPhoneNumber, isValidIndianMobile } from '@/utils/phone';
import { Outfit } from '@/constants/home-theme';

const useNativeDriver = Platform.OS !== 'web';

export function LoginSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const { startDemoPhoneOtp } = useAuth();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const reduceMotion = useReducedMotion();
  const [progress] = useState(() => new Animated.Value(0));
  const [mounted, setMounted] = useState(visible);
  const [phoneNumber, setPhoneNumber] = useState('');
  const [isOpeningDemo, setIsOpeningDemo] = useState(false);
  const [error, setError] = useState('');

  // Stay mounted after `visible` turns false so the closing animation can play.
  if (visible && !mounted) setMounted(true);

  useEffect(() => {
    const animation = Animated.timing(progress, {
      toValue: visible ? 1 : 0, duration: reduceMotion ? 0 : 260, useNativeDriver,
    });
    animation.start(({ finished }) => {
      if (finished && !visible) setMounted(false);
    });
    return () => animation.stop();
  }, [visible, progress, reduceMotion]);

  const close = useCallback(() => {
    Keyboard.dismiss();
    onClose();
  }, [onClose]);

  // Android back closes the sheet, but only while this screen is in front.
  useFocusEffect(useCallback(() => {
    if (!visible) return;
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      close();
      return true;
    });
    return () => subscription.remove();
  }, [visible, close]));

  const handlePhoneChange = (text: string) => {
    setPhoneNumber(formatPhoneNumber(text));
    setError('');
  };

  const handleContinue = async () => {
    if (isOpeningDemo) return;
    if (!isValidIndianMobile(phoneNumber)) {
      setError('Enter a valid 10-digit Indian mobile number, like 98765 43210.');
      return;
    }
    setIsOpeningDemo(true);
    try {
      await startDemoPhoneOtp(cleanPhoneNumber(phoneNumber));
      Keyboard.dismiss();
      router.push('/otp');
    } catch {
      setError('Could not open the demo because the previous session did not clear. Please try again.');
    } finally {
      setIsOpeningDemo(false);
    }
  };

  if (!mounted) return null;

  return (
    <View style={styles.overlay} accessibilityViewIsModal>
      <Animated.View style={[styles.backdrop, { opacity: progress }]}>
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={close}
          accessibilityRole="button"
          accessibilityLabel="Dismiss login"
        />
      </Animated.View>
      <View style={styles.dock}>
        <KeyboardFollow>
          <Animated.View
            style={[styles.slide, { transform: [{ translateY: progress.interpolate({ inputRange: [0, 1], outputRange: [600, 0] }) }] }]}>
            <View style={[styles.sheet, { maxHeight: height - insets.top - 12 }]}>
              <ScrollView
                bounces={false}
                showsVerticalScrollIndicator={false}
                keyboardShouldPersistTaps="handled"
                contentContainerStyle={[styles.content, { paddingBottom: Math.max(insets.bottom, 16) + 6 }]}>
                <View style={styles.grabber} />
                <View style={styles.heading}>
                  <View style={styles.headingCopy}>
                    <Text style={styles.title} accessibilityRole="header">Log in or sign up</Text>
                    <Text style={styles.description}>Use your phone number or email.</Text>
                  </View>
                  <Pressable style={styles.close} onPress={close} accessibilityRole="button" accessibilityLabel="Close login">
                    <Text style={styles.closeText}>✕</Text>
                  </Pressable>
                </View>

                <View style={styles.form}>
                  <PhoneField
                    keyboardType="phone-pad"
                    autoComplete="tel-national"
                    placeholder="98765 43210"
                    value={phoneNumber}
                    onChangeText={handlePhoneChange}
                    maxLength={11}
                    returnKeyType="go"
                    onSubmitEditing={handleContinue}
                    accessibilityLabel="Mobile number input"
                    error={error}
                  />
                  <AuthButton
                    label={isOpeningDemo ? 'Opening Safar…' : 'Continue with phone'}
                    busy={isOpeningDemo}
                    onPress={handleContinue}
                    accessibilityLabel="Try phone demo"
                  />
                  <View style={styles.noteRow}>
                    <ShieldCheckIcon size={14} color={AuthColors.muted} />
                    <Text style={styles.note}>Demo only · no SMS is sent · saved on this device</Text>
                  </View>
                </View>

                <View style={styles.orRow}>
                  <View style={styles.orLine} />
                  <Text style={styles.orText}>or</Text>
                  <View style={styles.orLine} />
                </View>

                <EmailButton onPress={() => { Keyboard.dismiss(); router.push('/auth'); }} />
              </ScrollView>
            </View>
            <SheetSkirt maxWidth={520} />
          </Animated.View>
        </KeyboardFollow>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: { ...StyleSheet.absoluteFill },
  backdrop: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(14, 18, 34, 0.5)' },
  dock: { flex: 1, justifyContent: 'flex-end', pointerEvents: 'box-none' },
  slide: { pointerEvents: 'box-none' },
  sheet: {
    width: '100%',
    maxWidth: 520,
    alignSelf: 'center',
    backgroundColor: AuthColors.background,
    borderTopLeftRadius: 30,
    borderTopRightRadius: 30,
    overflow: 'hidden',
  },
  content: { paddingHorizontal: 22, paddingTop: 10 },
  grabber: { alignSelf: 'center', width: 40, height: 4, borderRadius: 2, backgroundColor: '#CBD1D9' },
  heading: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, marginTop: 14, marginBottom: 18 },
  headingCopy: { flex: 1 },
  title: { fontFamily: Outfit.semibold, fontSize: 24, color: AuthColors.ink },
  description: { fontFamily: Outfit.regular, marginTop: 4, fontSize: 14, color: AuthColors.muted },
  close: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: AuthColors.disabled },
  closeText: { fontSize: 15, color: AuthColors.ink },
  form: { gap: 12 },
  noteRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
  note: { fontFamily: Outfit.regular, flexShrink: 1, fontSize: 11, lineHeight: 15, color: AuthColors.muted },
  orRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginVertical: 18 },
  orLine: { flex: 1, height: 1, backgroundColor: AuthColors.line },
  orText: { fontFamily: Outfit.regular, fontSize: 12, color: AuthColors.muted },
});
