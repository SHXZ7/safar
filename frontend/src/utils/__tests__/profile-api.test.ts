import { test } from 'node:test';
import assert from 'node:assert/strict';

import { loadProfileRequest, removeSavedTripRequest, saveProfileRequest } from '../profile-api.ts';
import type { UserProfileData } from '../../services/api-client.ts';
import { DEFAULT_TRAVEL_PREFERENCES, DEFAULT_VOICE_SETTINGS } from '../profile-settings.ts';

const profile: UserProfileData = {
  userId: 'user-1',
  fullName: 'Shaaz Khan',
  homeCity: 'Bengaluru',
  travellingSince: 2025,
  tripsCount: 7,
  citiesCount: 12,
  rating: 4.9,
  defaultBudget: 15000,
  preferences: ['Hinglish', 'Trains'],
  travelPreferences: { ...DEFAULT_TRAVEL_PREFERENCES },
  voiceSettings: { ...DEFAULT_VOICE_SETTINGS },
  paymentMethod: { label: 'UPI', identifier: 'shaaz@okaxis', status: 'saved' },
  tripAlertsEnabled: false,
  tripAlertSummary: 'Rain & buses',
  savedTrips: [],
};

test('profile loading reports server failures and refuses a different account instead of showing empty defaults', async () => {
  await assert.rejects(loadProfileRequest('/profile', profile, async () => Response.json({ success: false }, { status: 503 })), /load your profile/i);
  await assert.rejects(loadProfileRequest('/profile', profile, async () => Response.json({ success: true, data: { ...profile, userId: 'someone-else' } })), /account/i);
  const loaded = await loadProfileRequest('/profile', profile, async () => Response.json({ success: true, data: profile }));
  assert.equal(loaded.userId, 'user-1');
});

test('returns the saved profile from a successful API response', async () => {
  const saved = { ...profile, defaultBudget: 18000 };
  const result = await saveProfileRequest('/api/user/profile', profile, async () =>
    Response.json({ success: true, data: saved })
  );

  assert.deepEqual(result, saved);
});

test('rejects a save when an older backend omits the new settings fields', async () => {
  const olderResponse: Partial<UserProfileData> = { ...profile };
  delete olderResponse.paymentMethod;
  delete olderResponse.tripAlertsEnabled;
  delete olderResponse.tripAlertSummary;

  await assert.rejects(
    saveProfileRequest('/api/user/profile', profile, async () =>
      Response.json({ success: true, data: olderResponse })
    ),
    /server does not support the latest profile settings/
  );
});

test('surfaces server validation errors instead of reporting a successful local save', async () => {
  await assert.rejects(
    saveProfileRequest('/api/user/profile', profile, async () =>
      Response.json({ success: false, error: 'Budget must be positive.' }, { status: 400 })
    ),
    /Budget must be positive/
  );
});

test('surfaces a useful message when the profile API is unreachable', async () => {
  await assert.rejects(
    saveProfileRequest('/api/user/profile', profile, async () => {
      throw new Error('offline');
    }),
    /Unable to reach the server/
  );
});

test('normalizes missing voice and travel preference settings for older profiles', async () => {
  const olderProfile = { ...profile } as Partial<UserProfileData>;
  delete olderProfile.travelPreferences;
  delete olderProfile.voiceSettings;

  const result = await saveProfileRequest('/api/user/profile', profile, async () =>
    Response.json({
      success: true,
      data: olderProfile,
    })
  );

  assert.equal(result.voiceSettings.language, 'en-IN');
  assert.equal(result.voiceSettings.speakResponses, false);
  assert.equal(result.travelPreferences.accommodation, 'homestay');
});

test('removes a saved trip through the profile API and returns the updated profile', async () => {
  const updated = {
    ...profile,
    savedTrips: [{ id: 'trip-2', destination: 'Kasauli', duration: '3 days', cost: 'draft', status: 'draft' as const }],
  };
  let requestUrl = '';
  const result = await removeSavedTripRequest(
    '/api/user/profile/user-1/saved-trips/trip-1',
    profile,
    async (input) => {
      requestUrl = String(input);
      return Response.json({ success: true, data: updated });
    }
  );

  assert.equal(requestUrl, '/api/user/profile/user-1/saved-trips/trip-1');
  assert.deepEqual(result.savedTrips, updated.savedTrips);
});
