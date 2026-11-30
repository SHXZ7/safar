// React Native's Alert does nothing in a browser, so the app draws the pop-up itself.
import React, { useSyncExternalStore } from 'react';
import { Modal, Pressable, StyleSheet, Text, View, type AlertButton } from 'react-native';
import { Button, sheetStyles, surfaces } from '@/components/ui/screen-parts';
import { HomeColors, Outfit } from '@/constants/home-theme';

interface PendingAlert { id: number; title: string; message?: string; buttons: AlertButton[] }

// Pop-ups wait their turn, so a second one never replaces a question that is still open.
let queue: PendingAlert[] = [];
let nextId = 0;
const listeners = new Set<() => void>();
const publish = (next: PendingAlert[]) => { queue = next; listeners.forEach(listener => listener()); };
const subscribe = (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener); }; };
const current = () => queue[0] ?? null;
const nothing = () => null;

export function showAlert(title: string, message?: string, buttons?: AlertButton[]) {
  publish([...queue, { id: ++nextId, title, message, buttons: buttons?.length ? buttons : [{ text: 'OK' }] }]);
}

export function AlertHost() {
  const alert = useSyncExternalStore(subscribe, current, nothing);
  if (!alert) return null;

  const answer = (button?: AlertButton) => {
    publish(queue.filter(item => item.id !== alert.id));
    button?.onPress?.();
  };
  // Escape and a tap outside never pick an action; they only cancel.
  const dismiss = () => answer(alert.buttons.find(button => button.style === 'cancel'));
  const ordered = [...alert.buttons].sort((a, b) => Number(a.style === 'cancel') - Number(b.style === 'cancel'));

  return (
    <Modal key={alert.id} visible transparent animationType="fade" onRequestClose={dismiss}>
      <View style={[sheetStyles.overlay, styles.centre]}>
        <Pressable style={sheetStyles.backdrop} onPress={dismiss} accessible={false} tabIndex={-1} />
        <View style={styles.card} role="alertdialog" aria-label={alert.title}>
          <Text style={styles.title} accessibilityRole="header">{alert.title}</Text>
          {!!alert.message && <Text style={styles.message}>{alert.message}</Text>}
          <View style={styles.actions}>
            {ordered.map((button, index) => (
              <Button
                key={`${button.text}-${index}`}
                label={button.text || 'OK'}
                tone={button.style === 'destructive' ? 'danger' : button.style === 'cancel' ? 'plain' : 'dark'}
                onPress={() => answer(button)}
              />
            ))}
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  centre: { justifyContent: 'center', alignItems: 'center', padding: 24 },
  card: { ...surfaces.card, width: '100%', maxWidth: 380, padding: 24, backgroundColor: HomeColors.background },
  title: { fontFamily: Outfit.semibold, fontSize: 21, lineHeight: 27, color: HomeColors.ink },
  message: { fontFamily: Outfit.regular, fontSize: 14.5, lineHeight: 21, color: HomeColors.muted, marginTop: 8 },
  actions: { gap: 10, marginTop: 20 },
});
