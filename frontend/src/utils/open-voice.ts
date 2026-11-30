import type { GestureResponderEvent } from 'react-native';
import { router } from 'expo-router';

export interface PlannerLaunchOptions {
  initialPrompt?: string;
  inputMode?: 'text' | 'voice';
  revealX?: number;
  revealY?: number;
}

export function openPlanner(options: PlannerLaunchOptions = {}) {
  router.push({ pathname: '/voice', params: {
    ...(Number.isFinite(options.revealX) ? { revealX: String(options.revealX) } : {}),
    ...(Number.isFinite(options.revealY) ? { revealY: String(options.revealY) } : {}),
    ...(options.initialPrompt?.trim() ? { initialPrompt: options.initialPrompt.trim().slice(0, 1500) } : {}),
    ...(options.inputMode ? { inputMode: options.inputMode } : {}),
  } });
}

export function openVoice(event: GestureResponderEvent, options: PlannerLaunchOptions = {}) {
  openPlanner({ ...options, revealX: event.nativeEvent.pageX, revealY: event.nativeEvent.pageY });
}
