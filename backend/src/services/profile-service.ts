import { getSupabase, isSupabaseConfigured } from '../db/supabase.js';
import type { SupabaseClient } from '@supabase/supabase-js';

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
  travelPreferences: {
    accommodation: 'homestay' | 'hotel' | 'mixed';
    transport: 'train' | 'bus' | 'cab' | 'mixed';
    activities: Array<'trek' | 'nature' | 'culture' | 'food'>;
    budgetStyle: 'backpacker' | 'comfortable' | 'premium';
  };
  voiceSettings: {
    language: 'en-IN' | 'hi-IN' | 'en-hi';
    speakResponses: boolean;
  };
  paymentMethod: {
    label: string;
    identifier: string;
    status: string;
  };
  tripAlertsEnabled: boolean;
  tripAlertSummary: string;
  savedTrips: Array<{
    id: string;
    destination: string;
    duration: string;
    cost: string;
    status: 'saved' | 'draft';
    plan?: unknown;
  }>;
}

type DatabaseRecord = Record<string, unknown>;

// In-memory fallback for local development when Supabase is not configured.
const localProfileStore = new Map<string, UserProfileData>();

export class ProfileService {
  static async getProfile(userId: string, supabase: SupabaseClient | null = getSupabase()): Promise<UserProfileData> {
    let userRecord: DatabaseRecord | null = null;

    if (supabase) {
      try {
        const { data, error } = await supabase
          .from('users')
          .select('id, full_name, email, phone')
          .eq('id', userId)
          .maybeSingle();
        if (error) throw error;
        userRecord = data as DatabaseRecord | null;
      } catch (error) {
        throw new Error('Could not load your profile. Please try again.');
      }

      try {
        const { data, error } = await supabase
          .from('traveler_profiles')
          .select('*')
          .eq('user_id', userId)
          .maybeSingle();
        if (error) throw error;
        if (data) return mapTravelerRecord(userId, userRecord, data as DatabaseRecord);
      } catch (error) {
        throw new Error('Could not load your profile. Please try again.');
      }

      try {
        const { data: profileRecord, error } = await supabase
          .from('agent_profiles')
          .select('*')
          .eq('user_id', userId)
          .maybeSingle();
        if (error) throw error;
        if (profileRecord || userRecord) {
          return mapLegacyProfile(userId, userRecord, profileRecord as DatabaseRecord | null);
        }
      } catch (error) {
        throw new Error('Could not load your profile. Please try again.');
      }
    }

    return localProfileStore.get(userId) || this.getDefaultProfile(userId);
  }

  static async saveProfile(data: UserProfileData): Promise<UserProfileData> {
    const supabase = getSupabase();
    if (isSupabaseConfigured && supabase) {
      try {
        const { error: userError } = await supabase
          .from('users')
          .update({ full_name: data.fullName })
          .eq('id', data.userId);
        if (userError) throw userError;

        const { error: profileError } = await supabase
          .from('traveler_profiles')
          .upsert(
            {
              user_id: data.userId,
              full_name: data.fullName,
              home_city: data.homeCity,
              travelling_since: data.travellingSince,
              trips_count: data.tripsCount,
              cities_count: data.citiesCount,
              rating: data.rating,
              default_budget: data.defaultBudget,
              preferences: data.preferences,
              travel_preferences: data.travelPreferences,
              voice_settings: data.voiceSettings,
              saved_trips: data.savedTrips,
              payment_method: data.paymentMethod,
              trip_alerts_enabled: data.tripAlertsEnabled,
              trip_alert_summary: data.tripAlertSummary,
              updated_at: new Date().toISOString(),
            },
            { onConflict: 'user_id' }
          );
        if (profileError) throw profileError;
      } catch (error) {
        console.error('[ProfileService] Supabase saveProfile failed:', error);
        throw new Error('Could not save profile. Please try again.');
      }
    }

    localProfileStore.set(data.userId, data);
    return data;
  }

  static async removeSavedTrip(userId: string, tripId: string): Promise<UserProfileData> {
    const profile = await this.getProfile(userId);
    const savedTrips = profile.savedTrips.filter((trip) => trip.id !== tripId);
    return this.saveProfile({ ...profile, savedTrips });
  }

  static getDefaultProfile(userId: string): UserProfileData {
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
      travelPreferences: {
        accommodation: 'homestay',
        transport: 'mixed',
        activities: ['trek'],
        budgetStyle: 'comfortable',
      },
      voiceSettings: { language: 'en-IN', speakResponses: false },
      paymentMethod: { label: 'UPI', identifier: '', status: 'not added' },
      tripAlertsEnabled: true,
      tripAlertSummary: 'Rain & buses',
      savedTrips: [],
    };
  }
}

function mapTravelerRecord(
  userId: string,
  userRecord: DatabaseRecord | null,
  record: DatabaseRecord
): UserProfileData {
  const fallback = ProfileService.getDefaultProfile(userId);
  const paymentMethod = record.payment_method as UserProfileData['paymentMethod'] | null;
  const travelPreferences = record.travel_preferences as UserProfileData['travelPreferences'] | null;
  const voiceSettings = record.voice_settings as UserProfileData['voiceSettings'] | null;
  return {
    userId,
    fullName: (userRecord?.full_name as string) || (record.full_name as string) || fallback.fullName,
    homeCity: (record.home_city as string) || fallback.homeCity,
    travellingSince: (record.travelling_since as number) || fallback.travellingSince,
    tripsCount: (record.trips_count as number) ?? fallback.tripsCount,
    citiesCount: (record.cities_count as number) ?? fallback.citiesCount,
    rating: record.rating ? Number(record.rating) : fallback.rating,
    defaultBudget: (record.default_budget as number) || fallback.defaultBudget,
    preferences: (record.preferences as string[]) || fallback.preferences,
    travelPreferences: travelPreferences || fallback.travelPreferences,
    voiceSettings: voiceSettings || fallback.voiceSettings,
    paymentMethod: paymentMethod || fallback.paymentMethod,
    tripAlertsEnabled: record.trip_alerts_enabled !== false,
    tripAlertSummary: (record.trip_alert_summary as string) || fallback.tripAlertSummary,
    savedTrips: (record.saved_trips as UserProfileData['savedTrips']) || fallback.savedTrips,
  };
}

function mapLegacyProfile(
  userId: string,
  userRecord: DatabaseRecord | null,
  profileRecord: DatabaseRecord | null
): UserProfileData {
  const fallback = ProfileService.getDefaultProfile(userId);
  const priceRange = (profileRecord?.price_range as DatabaseRecord | undefined) || {};
  const vehicleDetails = (profileRecord?.vehicle_details as DatabaseRecord | undefined) || {};

  return {
    ...fallback,
    fullName: (userRecord?.full_name as string) || (priceRange.full_name as string) || fallback.fullName,
    homeCity: (priceRange.home_city as string) || fallback.homeCity,
    travellingSince: (priceRange.travelling_since as number) || fallback.travellingSince,
    tripsCount: (vehicleDetails.trips_count as number) ?? fallback.tripsCount,
    citiesCount: (vehicleDetails.cities_count as number) ?? fallback.citiesCount,
    rating: profileRecord?.rating ? Number(profileRecord.rating) : fallback.rating,
    defaultBudget: (priceRange.default_budget as number) || fallback.defaultBudget,
    preferences: (profileRecord?.services as string[]) || fallback.preferences,
    travelPreferences: fallback.travelPreferences,
    voiceSettings: fallback.voiceSettings,
    savedTrips: (vehicleDetails.saved_trips as UserProfileData['savedTrips']) || fallback.savedTrips,
  };
}
