export const DEFAULT_PROFILE_SETTINGS = {
  paymentMethod: { label: 'UPI', identifier: 'shaaz@okaxis', status: 'saved' },
  tripAlertsEnabled: true,
  tripAlertSummary: 'Rain & buses',
} as const;

export type VoiceLanguage = 'en-IN' | 'hi-IN' | 'en-hi';
export type AccommodationPreference = 'homestay' | 'hotel' | 'mixed';
export type TransportPreference = 'train' | 'bus' | 'cab' | 'mixed';
export type BudgetStyle = 'backpacker' | 'comfortable' | 'premium';
export type ActivityPreference = 'trek' | 'nature' | 'culture' | 'food';

export interface TravelPreferences {
  accommodation: AccommodationPreference;
  transport: TransportPreference;
  activities: ActivityPreference[];
  budgetStyle: BudgetStyle;
}

export interface VoiceSettings {
  language: VoiceLanguage;
  speakResponses: boolean;
}

export interface VoicePlannerContext {
  homeCity: string;
  defaultBudget: number;
  travelPreferences: TravelPreferences;
  voiceSettings: VoiceSettings;
}

export const DEFAULT_TRAVEL_PREFERENCES: TravelPreferences = {
  accommodation: 'homestay',
  transport: 'mixed',
  activities: ['trek'],
  budgetStyle: 'comfortable',
};

export const DEFAULT_VOICE_SETTINGS: VoiceSettings = {
  language: 'en-IN',
  speakResponses: false,
};

export function normalizeProfileName(value: string): string {
  const normalized = value.trim().split(/\s+/).filter(Boolean).join(' ');
  return normalized || 'Traveler';
}

export function parseBudgetInput(value: string): { value: number | null; error: string | null } {
  const normalized = value.trim().replace(/^₹\s*/, '').replace(/,/g, '');
  if (!/^\d+$/.test(normalized)) {
    return { value: null, error: 'Enter a valid budget.' };
  }

  const budget = Number.parseInt(normalized, 10);
  if (!Number.isFinite(budget) || budget <= 0) {
    return { value: null, error: 'Enter a budget greater than ₹0.' };
  }
  if (budget > 10_000_000) {
    return { value: null, error: 'Budget must be ₹1,00,00,000 or less.' };
  }

  return { value: budget, error: null };
}

export function validateUpiId(value: string): string | null {
  const identifier = value.trim();
  if (!identifier) return null;
  return /^[a-zA-Z0-9._-]{2,256}@[a-zA-Z0-9.-]{2,64}$/.test(identifier)
    ? null
    : 'Enter a valid UPI ID or leave it blank to remove it.';
}

export function togglePreference(preferences: string[], preference: string): string[] {
  return preferences.includes(preference)
    ? preferences.filter((item) => item !== preference)
    : [...preferences, preference];
}

const ACCOMMODATIONS: AccommodationPreference[] = ['homestay', 'hotel', 'mixed'];
const TRANSPORT_MODES: TransportPreference[] = ['train', 'bus', 'cab', 'mixed'];
const BUDGET_STYLES: BudgetStyle[] = ['backpacker', 'comfortable', 'premium'];
const ACTIVITIES: ActivityPreference[] = ['trek', 'nature', 'culture', 'food'];
const VOICE_LANGUAGES: VoiceLanguage[] = ['en-IN', 'hi-IN', 'en-hi'];

export function normalizeTravelPreferences(
  value?: Partial<TravelPreferences> | null
): TravelPreferences {
  const accommodation = ACCOMMODATIONS.includes(value?.accommodation as AccommodationPreference)
    ? (value?.accommodation as AccommodationPreference)
    : DEFAULT_TRAVEL_PREFERENCES.accommodation;
  const transport = TRANSPORT_MODES.includes(value?.transport as TransportPreference)
    ? (value?.transport as TransportPreference)
    : DEFAULT_TRAVEL_PREFERENCES.transport;
  const budgetStyle = BUDGET_STYLES.includes(value?.budgetStyle as BudgetStyle)
    ? (value?.budgetStyle as BudgetStyle)
    : DEFAULT_TRAVEL_PREFERENCES.budgetStyle;
  const activities = Array.from(
    new Set((value?.activities || []).filter((activity): activity is ActivityPreference => ACTIVITIES.includes(activity)))
  );

  return {
    accommodation,
    transport,
    activities: activities.length > 0 ? activities : DEFAULT_TRAVEL_PREFERENCES.activities,
    budgetStyle,
  };
}

export function normalizeVoiceSettings(value?: Partial<VoiceSettings> | null): VoiceSettings {
  return {
    language: VOICE_LANGUAGES.includes(value?.language as VoiceLanguage)
      ? (value?.language as VoiceLanguage)
      : DEFAULT_VOICE_SETTINGS.language,
    speakResponses:
      typeof value?.speakResponses === 'boolean'
        ? value.speakResponses
        : DEFAULT_VOICE_SETTINGS.speakResponses,
  };
}

export function buildVoicePlannerInstructions(context: VoicePlannerContext): string {
  const language =
    context.voiceSettings.language === 'hi-IN'
      ? 'Hindi'
      : context.voiceSettings.language === 'en-hi'
        ? 'natural Hinglish written in Latin script'
        : 'English';
  const activities = context.travelPreferences.activities.join(', ') || 'no activity preference';
  return [
    `Traveler home city: ${context.homeCity || 'ask the traveler for their departure city'}.`,
    `Default trip budget: ₹${context.defaultBudget.toLocaleString('en-IN')}; use it only when the request does not give a budget.`,
    `Preferred accommodation: ${context.travelPreferences.accommodation}.`,
    `Preferred transport: ${context.travelPreferences.transport}.`,
    `Preferred activities: ${activities}.`,
    `Budget style: ${context.travelPreferences.budgetStyle}.`,
    `Respond in ${language}.`,
  ].join('\n');
}

export function toSarvamLanguageCode(language: VoiceLanguage): string {
  return language === 'en-hi' ? 'unknown' : language;
}

export function toSpeechRecognitionLocale(language: VoiceLanguage): 'en-IN' | 'hi-IN' {
  return language === 'en-IN' ? 'en-IN' : 'hi-IN';
}

export function toSpeechSynthesisLocale(language: VoiceLanguage): 'en-IN' | 'hi-IN' {
  return language === 'hi-IN' ? 'hi-IN' : 'en-IN';
}

export function removeSavedTrip<T extends { id: string }>(trips: T[], tripId: string): T[] {
  return trips.filter((trip) => trip.id !== tripId);
}

export function validateProfileDraft(input: {
  fullName: string;
  homeCity: string;
  travellingSince: string;
  defaultBudget: string;
}): string | null {
  const name = input.fullName.trim();
  const city = input.homeCity.trim();
  if (!name || name.length > 80) return 'Enter a name between 1 and 80 characters.';
  if (!city || city.length > 100) return 'Enter a home city between 1 and 100 characters.';

  const year = Number(input.travellingSince.trim());
  if (!/^\d{4}$/.test(input.travellingSince.trim()) || year < 1900 || year > 2100) {
    return 'Enter a travelling-since year between 1900 and 2100.';
  }

  return parseBudgetInput(input.defaultBudget).error;
}
