// Phones use their own system pop-ups. The browser version is in app-alert.web.tsx.
import { Alert, type AlertButton } from 'react-native';

export function showAlert(title: string, message?: string, buttons?: AlertButton[]) {
  Alert.alert(title, message, buttons);
}

export function AlertHost() {
  return null;
}
