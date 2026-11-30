import { Platform } from 'react-native';
import Constants from 'expo-constants';
import type { TripPlanResult } from './voice-agent';
import {
  DEFAULT_PROFILE_SETTINGS,
  DEFAULT_TRAVEL_PREFERENCES,
  DEFAULT_VOICE_SETTINGS,
  type TravelPreferences,
  type VoiceSettings,
} from '@/utils/profile-settings';
import {
  loadProfileRequest,
  removeSavedTripRequest,
  saveProfileRequest,
} from '@/utils/profile-api';

import { AuthSessionClient, authRequest, type AuthResponse } from '../utils/auth-session';
import { sessionStorageAdapter } from './session-storage';

// Default to localhost for web/iOS simulator or 10.0.2.2 for Android emulator
function getBaseUrl(): string {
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

export type { SessionUser as UserSession, AuthResponse as AuthApiResponse } from '../utils/auth-session';

const API_BASE_URL = getBaseUrl();

export const authSession = new AuthSessionClient(API_BASE_URL + '/api', sessionStorageAdapter);
const authenticatedFetch: typeof fetch = (input, init) => authSession.fetch(input, init);

async function authenticate(path: string, payload: unknown): Promise<AuthResponse> {
  const result = await authRequest(API_BASE_URL + path, payload);
  if (result.success && result.session && result.user) await authSession.accept(result);
  return result;
}
export const ApiClient = {
  sendPhoneOtp: (phone: string) => authRequest(API_BASE_URL + '/api/auth/phone/send-otp', { phone: phone.replace(/\D/g, '') }),
  verifyPhoneOtp: (phone: string, code: string) => authenticate('/api/auth/phone/verify-otp', { phone, code }),
  signupWithEmail: (email: string, password: string) => authenticate('/api/auth/email/signup', { email, password }),
  verifyEmailSignupOtp: (email: string, code: string) => authenticate('/api/auth/email/verify-otp', { email, code }),
  resendEmailSignupOtp: (email: string) => authRequest(API_BASE_URL + '/api/auth/email/resend-otp', { email }),
  loginWithEmail: (email: string, password: string) => authenticate('/api/auth/email/login', { email, password }),
  /**
   * Retrieve user profile from Supabase.
   */
  async getUserProfile(userId: string): Promise<UserProfileData> {
    return loadProfileRequest(`${API_BASE_URL}/api/user/profile/${encodeURIComponent(userId)}`,
      createDefaultUserProfile(userId), authenticatedFetch);
  },

  /**
   * Save user profile changes to Supabase.
   */
  async saveUserProfile(profile: UserProfileData): Promise<UserProfileData> {
    return saveProfileRequest(`${API_BASE_URL}/api/user/profile`, profile, authenticatedFetch);
  },

  async removeSavedTrip(
    userId: string,
    tripId: string,
    fallbackProfile: UserProfileData = createDefaultUserProfile(userId)
  ): Promise<UserProfileData> {
    return removeSavedTripRequest(
      `${API_BASE_URL}/api/user/profile/${encodeURIComponent(userId)}/saved-trips/${encodeURIComponent(tripId)}`,
      fallbackProfile,
      authenticatedFetch
    );
  },
};

export interface SavedTripItem {
  id: string;
  destination: string;
  duration: string;
  cost: string;
  status: 'saved' | 'draft';
  plan?: TripPlanResult;
}

export interface UserProfileData {
  userId: string;
  fullName: string;
  homeCity: string;
  travellingSince: number;
  tripsCount: number;
  citiesCount: number;
  rating: number;
  defaultBudget: number;
  preferences: string[];
  travelPreferences: TravelPreferences;
  voiceSettings: VoiceSettings;
  paymentMethod: PaymentMethodSummary;
  tripAlertsEnabled: boolean;
  tripAlertSummary: string;
  savedTrips: SavedTripItem[];
}

export interface PaymentMethodSummary {
  label: string;
  identifier: string;
  status: string;
}

export function createDefaultUserProfile(userId: string): UserProfileData {
  return {
    userId,
    fullName: 'Traveler',
    homeCity: '',
    travellingSince: 2025,
    tripsCount: 0,
    citiesCount: 0,
    rating: 0,
    defaultBudget: 15000,
    preferences: ['Hinglish', 'Homestays', 'Trains', 'Treks'],
    travelPreferences: { ...DEFAULT_TRAVEL_PREFERENCES },
    voiceSettings: { ...DEFAULT_VOICE_SETTINGS },
    paymentMethod: { label: 'UPI', identifier: '', status: 'not added' },
    tripAlertsEnabled: DEFAULT_PROFILE_SETTINGS.tripAlertsEnabled,
    tripAlertSummary: DEFAULT_PROFILE_SETTINGS.tripAlertSummary,
    savedTrips: [],
  };
}

