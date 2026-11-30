import { requestPlannerResponse } from '../utils/planner-request';
import { Platform } from 'react-native';
import Constants from 'expo-constants';
import {
  type VoicePlannerContext,
  type VoiceLanguage,
} from '@/utils/profile-settings';
import { applyTripIntakeToPlan, extractTripIntakeDetails, getNextTripIntakeQuestion } from '@/utils/trip-intake';

import {
  TripPlanResult,
  normalizeTripPlan,
} from '../utils/plan-diff';

import { parsePlanEditResponse, type PlanEditResponse } from '@/utils/plan-edit-response';

export * from '../utils/plan-diff';

export interface ConversationMessage {
  role: 'user' | 'assistant';
  content: string;
}

export type AgentResponse =
  | {
      type: 'question';
      text: string;
    }
  | {
      type: 'plan';
      plan: TripPlanResult;
    };

export function getApiBaseUrl(): string {
  if (process.env.EXPO_PUBLIC_API_URL) {
    return process.env.EXPO_PUBLIC_API_URL;
  }
  if (typeof window !== 'undefined' && window.location && window.location.hostname) {
    if (window.location.hostname !== 'localhost' && window.location.hostname !== '127.0.0.1') {
      return `http://${window.location.hostname}:3000`;
    }
  }
  // Expo Go on physical device (iOS / Android)
  const hostUri = Constants.expoConfig?.hostUri;
  if (hostUri) {
    const ip = hostUri.split(':')[0];
    if (ip) {
      return `http://${ip}:3000`;
    }
  }
  if (Platform.OS === 'android') {
    return 'http://10.0.2.2:3000';
  }
  return 'http://192.168.29.98:3000';
}

export const VoiceAgent = {
  /**
   * Interact with Safar Voice Agent: returns either a clarifying question or a proposed plan.
   */
  async interact(
    messages: ConversationMessage[],
    travelerContext?: VoicePlannerContext
  ): Promise<AgentResponse> {
    const intakeContext = {
      homeCity: travelerContext?.homeCity || '',
      defaultBudget: travelerContext?.defaultBudget || 0,
      language: travelerContext?.voiceSettings.language || 'en-IN',
    };
    const intakeQuestion = getNextTripIntakeQuestion(messages, intakeContext);
    if (intakeQuestion) return { type: 'question', text: intakeQuestion.text };
    const tripDetails = extractTripIntakeDetails(messages, intakeContext);
    const response = await requestPlannerResponse(getApiBaseUrl(), messages, travelerContext);
    if (response.type === 'question') return response;
    if (tripDetails.durationDays && (response.plan.itinerary.length !== tripDetails.durationDays
      || response.plan.itinerary.some((day, index) => day.day !== index + 1))) {
      throw new Error('Draft duration does not match the requested trip.');
    }
    return { type: 'plan', plan: normalizeTripPlan(applyTripIntakeToPlan(response.plan, tripDetails)) };
  },

  /**
   * Edit an existing trip plan based on voice input instructions (e.g. "change day 2 to waterfalls").
   */
  async editPlan(
    currentPlan: TripPlanResult,
    messages: ConversationMessage[],
    language: VoiceLanguage = 'en-IN'
  ): Promise<PlanEditResponse> {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 35000);
    try {
      const response = await fetch(getApiBaseUrl() + '/api/agent/plan/edit', {
        method: 'POST', signal: controller.signal,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ plan: currentPlan, messages, language }),
      });
      const body = await response.json() as { response?: unknown };
      if (body.response) return parsePlanEditResponse(body.response, currentPlan);
      throw new Error('The edit could not be completed. Your plan is unchanged.');
    } finally {
      clearTimeout(timeout);
    }
  },
};
