import React, { useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';

import { plainInput } from '@/components/auth/auth-theme';
import { textStyles } from '@/components/home/home-parts';
import { SheetSkirt } from '@/components/ui/keyboard-follow';
import { Button, SheetHeader, sheetStyles, surfaces } from '@/components/ui/screen-parts';
import { HomeColors, Outfit } from '@/constants/home-theme';
import type { PaymentMethodSummary } from '@/services/api-client';
import { validateUpiId } from '@/utils/profile-settings';

type ProfileSettingsSheetProps = {
  mode: 'payment' | 'alerts';
  visible: boolean;
  paymentMethod: PaymentMethodSummary;
  tripAlertsEnabled: boolean;
  tripAlertSummary: string;
  onClose: () => void;
  onSavePaymentMethod: (paymentMethod: PaymentMethodSummary) => Promise<void>;
  onSaveTripAlerts: (enabled: boolean) => Promise<void>;
};

export function ProfileSettingsSheet({
  mode,
  visible,
  paymentMethod,
  tripAlertsEnabled,
  tripAlertSummary,
  onClose,
  onSavePaymentMethod,
  onSaveTripAlerts,
}: ProfileSettingsSheetProps) {
  const [upiId, setUpiId] = useState(() => paymentMethod.identifier);
  const [alertsEnabled, setAlertsEnabled] = useState(() => tripAlertsEnabled);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSavePayment = async () => {
    const identifier = upiId.trim();
    const validationError = validateUpiId(identifier);
    if (validationError) {
      setError(validationError);
      return;
    }

    setIsSaving(true);
    setError(null);
    try {
      await onSavePaymentMethod({
        label: paymentMethod.label || 'UPI',
        identifier,
        status: identifier ? 'saved' : 'not added',
      });
      onClose();
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'Could not save payment method.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleAlertsToggle = async (enabled: boolean) => {
    const previousValue = alertsEnabled;
    setAlertsEnabled(enabled);
    setIsSaving(true);
    setError(null);
    try {
      await onSaveTripAlerts(enabled);
    } catch (saveError) {
      setAlertsEnabled(previousValue);
      setError(saveError instanceof Error ? saveError.message : 'Could not update trip alerts.');
    } finally {
      setIsSaving(false);
    }
  };

  const isPayment = mode === 'payment';

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView
        style={sheetStyles.overlay}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <Pressable
          style={sheetStyles.backdrop}
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel={`Close ${isPayment ? 'payment methods' : 'trip alerts'} settings`}
        />

        <View>
        <View style={sheetStyles.sheet} accessibilityViewIsModal>
          <View style={sheetStyles.grabber} />
          <SheetHeader title={isPayment ? 'Payment methods' : 'Trip alerts'} onClose={onClose} closeLabel="Close settings" />

          {isPayment ? (
            <>
              <Text style={textStyles.muted}>
                Save a UPI ID for quick reference when planning your trips.
              </Text>
              <Text style={styles.label}>UPI ID</Text>
              <TextInput
                style={[styles.input, plainInput]}
                value={upiId}
                onChangeText={(value) => {
                  setUpiId(value);
                  setError(null);
                }}
                placeholder="name@bank"
                placeholderTextColor={HomeColors.placeholder}
                autoCapitalize="none"
                autoCorrect={false}
                keyboardType="email-address"
                accessibilityLabel="UPI ID"
              />
              {paymentMethod.identifier ? (
                <Pressable
                  style={styles.removeButton}
                  onPress={() => setUpiId('')}
                  accessibilityRole="button">
                  <Text style={styles.removeText}>Remove saved UPI ID</Text>
                </Pressable>
              ) : null}
              {error ? <Text style={styles.errorText}>{error}</Text> : null}
              <Button label={isSaving ? 'Saving…' : 'Save payment method'} onPress={handleSavePayment} disabled={isSaving} style={styles.submit} />
            </>
          ) : (
            <>
              <View style={styles.alertRow}>
                <View style={styles.alertCopy}>
                  <Text style={styles.alertTitle}>Travel updates</Text>
                  <Text style={textStyles.muted}>{tripAlertSummary}</Text>
                </View>
                <Switch
                  value={alertsEnabled}
                  onValueChange={handleAlertsToggle}
                  disabled={isSaving}
                  trackColor={{ false: '#D3D8DF', true: HomeColors.blue }}
                  thumbColor="#FFFFFF"
                  accessibilityLabel="Enable trip alerts"
                />
              </View>
              <Text style={styles.helperText}>
                {alertsEnabled
                  ? 'You’ll receive useful route, weather, and transport updates for your trips.'
                  : 'Trip alerts are paused. You can turn them back on any time.'}
              </Text>
              {error ? <Text style={styles.errorText}>{error}</Text> : null}
              <Button tone="dark" label="Done" onPress={onClose} style={styles.submit} />
            </>
          )}
        </View>
        <SheetSkirt />
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  label: { fontFamily: Outfit.medium, fontSize: 13.5, color: HomeColors.ink, marginTop: 18, marginBottom: 8 },
  input: { minHeight: 52, paddingHorizontal: 18, borderRadius: 26, borderWidth: 1, borderColor: HomeColors.line, backgroundColor: HomeColors.surface, fontFamily: Outfit.regular, fontSize: 16, color: HomeColors.ink },
  removeButton: { alignSelf: 'flex-start', minHeight: 44, justifyContent: 'center' },
  removeText: { fontFamily: Outfit.semibold, fontSize: 13.5, color: HomeColors.error },
  errorText: { fontFamily: Outfit.regular, fontSize: 13, lineHeight: 18, color: HomeColors.error, marginTop: 10 },
  submit: { marginTop: 18 },
  alertRow: { ...surfaces.card, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 18, paddingVertical: 16 },
  alertCopy: { flex: 1, paddingRight: 12 },
  alertTitle: { fontFamily: Outfit.semibold, fontSize: 15.5, color: HomeColors.ink, marginBottom: 3 },
  helperText: { fontFamily: Outfit.regular, fontSize: 13, lineHeight: 19, color: HomeColors.muted, marginTop: 14 },
});
