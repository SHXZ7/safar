import type { UserProfileData } from '../services/api-client';

const DEFAULT_TRAVEL_PREFERENCES: UserProfileData['travelPreferences'] = {
  accommodation: 'homestay',
  transport: 'mixed',
  activities: ['trek'],
  budgetStyle: 'comfortable',
};
const DEFAULT_VOICE_SETTINGS: UserProfileData['voiceSettings'] = {
  language: 'en-IN',
  speakResponses: false,
};

export function normalizeUserProfile(
  responseProfile: Partial<UserProfileData>,
  fallback: UserProfileData
): UserProfileData {
  return {
    ...fallback,
    ...responseProfile,
    preferences: responseProfile.preferences ?? fallback.preferences,
    travelPreferences: responseProfile.travelPreferences ?? fallback.travelPreferences ?? DEFAULT_TRAVEL_PREFERENCES,
    voiceSettings: responseProfile.voiceSettings ?? fallback.voiceSettings ?? DEFAULT_VOICE_SETTINGS,
    savedTrips: responseProfile.savedTrips ?? fallback.savedTrips,
    paymentMethod: responseProfile.paymentMethod ?? fallback.paymentMethod,
    tripAlertsEnabled: responseProfile.tripAlertsEnabled ?? fallback.tripAlertsEnabled,
    tripAlertSummary: responseProfile.tripAlertSummary ?? fallback.tripAlertSummary,
  };
}

export async function loadProfileRequest(
  url: string, fallback: UserProfileData, fetcher: typeof fetch = fetch
): Promise<UserProfileData> {
  const response = await fetcher(url);
  const body = await response.json().catch(() => null) as { success?: boolean; data?: Partial<UserProfileData> } | null;
  if (!response.ok || !body?.success || !body.data) throw new Error('Could not load your profile. Please retry.');
  if (body.data.userId !== fallback.userId) throw new Error('Profile account did not match. Please sign in again.');
  return normalizeUserProfile(body.data, fallback);
}

export async function saveProfileRequest(
  url: string,
  profile: UserProfileData,
  fetcher: typeof fetch = fetch
): Promise<UserProfileData> {
  let response: Response;
  try {
    response = await fetcher(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(profile),
    });
  } catch {
    throw new Error('Unable to reach the server. Check your connection and try again.');
  }

  const body = (await response.json().catch(() => null)) as
    | { success: boolean; data?: Partial<UserProfileData>; error?: string }
    | null;
  if (!response.ok || !body?.success || !body.data) {
    throw new Error(body?.error || 'Could not save profile. Please try again.');
  }

  if (
    !body.data.paymentMethod ||
    typeof body.data.tripAlertsEnabled !== 'boolean' ||
    !body.data.tripAlertSummary
  ) {
    throw new Error('The server does not support the latest profile settings yet. Update the backend first.');
  }

  return normalizeUserProfile(body.data, profile);
}

export async function removeSavedTripRequest(
  url: string,
  profile: UserProfileData,
  fetcher: typeof fetch = fetch
): Promise<UserProfileData> {
  let response: Response;
  try {
    response = await fetcher(url, { method: 'DELETE' });
  } catch {
    throw new Error('Unable to reach the server. Check your connection and try again.');
  }

  const body = (await response.json().catch(() => null)) as
    | { success: boolean; data?: Partial<UserProfileData>; error?: string }
    | null;
  if (!response.ok || !body?.success || !body.data) {
    throw new Error(body?.error || 'Could not remove the saved trip. Please try again.');
  }

  return normalizeUserProfile(body.data, profile);
}
