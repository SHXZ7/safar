import { AuthService } from '../services/auth-service.js';
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { buildServer } from '../server.js';
import { ProfileService, UserProfileData } from '../services/profile-service.js';
import { createClient } from '@supabase/supabase-js';

test('profile storage failures are not presented as an empty new account', async () => {
  const unavailable = createClient('https://database.example.com', 'test-key', {
    global: { fetch: async () => Response.json({ message: 'Storage unavailable', code: 'UNAVAILABLE' }, { status: 403 }) },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  await assert.rejects(ProfileService.getProfile('test-user', unavailable), /load.*profile/i);
});

describe('ProfileService & Routes', () => {
  const originalGetUser = AuthService.getUser;
  test.before(() => { AuthService.getUser = async token => token === 'owner-token'
    ? { id: 'test-user-999', role: 'traveler', created_at: new Date().toISOString() } : null; });
  test.after(() => { AuthService.getUser = originalGetUser; });
  test('profile endpoints reject missing sessions and other users', async () => {
    const app = buildServer();
    try {
      assert.equal((await app.inject({ method: 'GET', url: '/api/user/profile/test-user-999' })).statusCode, 401);
      assert.equal((await app.inject({ method: 'GET', url: '/api/user/profile/other-user', headers: { authorization: 'Bearer owner-token' } })).statusCode, 403);
      assert.equal((await app.inject({ method: 'DELETE', url: '/api/user/profile/other-user/saved-trips/1', headers: { authorization: 'Bearer owner-token' } })).statusCode, 403);
      assert.equal((await app.inject({ method: 'POST', url: '/api/user/profile', headers: { authorization: 'Bearer owner-token' }, payload: ProfileService.getDefaultProfile('other-user') })).statusCode, 403);
    } finally { await app.close(); }
  });
  test('ProfileService.getDefaultProfile returns a blank new traveler profile', () => {
    const profile = ProfileService.getDefaultProfile('test-user-id');
    assert.equal(profile.fullName, 'Traveler');
    assert.equal(profile.homeCity, '');
    assert.equal(profile.defaultBudget, 15000);
    assert.equal(profile.tripsCount, 0);
    assert.equal(profile.citiesCount, 0);
    assert.equal(profile.rating, 0);
    assert.deepEqual(profile.paymentMethod, { label: 'UPI', identifier: '', status: 'not added' });
    assert.deepEqual(profile.savedTrips, []);
    assert.equal(profile.tripAlertsEnabled, true);
    assert.ok(profile.preferences.includes('Hinglish'));
  });

  test('saving minimal profile input never adds another traveler’s identity or payment details', async () => {
    const app = buildServer();
    try {
      const response = await app.inject({
        method: 'POST', url: '/api/user/profile',
        headers: { authorization: 'Bearer owner-token' },
        payload: { userId: 'test-user-999', defaultBudget: 500 },
      });
      assert.equal(response.statusCode, 200);
      const profile = response.json().data;
      assert.equal(profile.fullName, 'Traveler');
      assert.equal(profile.tripsCount, 0);
      assert.equal(profile.citiesCount, 0);
      assert.equal(profile.rating, 0);
      assert.deepEqual(profile.paymentMethod, { label: 'UPI', identifier: '', status: 'not added' });
    } finally { await app.close(); }
  });

  test('POST /api/user/profile saves profile and GET retrieves it', async () => {
    const app = buildServer();
    const mockProfile: UserProfileData = {
      userId: 'test-user-999',
      fullName: 'Shaaz Khan',
      homeCity: 'Bengaluru',
      travellingSince: 2025,
      tripsCount: 8,
      citiesCount: 14,
      rating: 4.95,
      defaultBudget: 20000,
      preferences: ['Hinglish', 'Homestays', 'Treks'],
      travelPreferences: {
        accommodation: 'homestay',
        transport: 'train',
        activities: ['trek'],
        budgetStyle: 'comfortable',
      },
      voiceSettings: { language: 'en-IN', speakResponses: false },
      paymentMethod: { label: 'UPI', identifier: 'shaaz@okaxis', status: 'saved' },
      tripAlertsEnabled: false,
      tripAlertSummary: 'Rain & buses',
      savedTrips: [
        { id: 'trip-1', destination: 'Munnar', duration: '4 days', cost: '₹12,840', status: 'saved' },
      ],
    };

    // Save
    const saveRes = await app.inject({
      method: 'POST',
      headers: { authorization: 'Bearer owner-token' },
      url: '/api/user/profile',
      payload: mockProfile,
    });
    assert.equal(saveRes.statusCode, 200);
    const saveBody = JSON.parse(saveRes.payload);
    assert.equal(saveBody.success, true);
    assert.equal(saveBody.data.fullName, 'Shaaz Khan');

    // Fetch
    const getRes = await app.inject({
      method: 'GET',
      headers: { authorization: 'Bearer owner-token' },
      url: '/api/user/profile/test-user-999',
    });
    assert.equal(getRes.statusCode, 200);
    const getBody = JSON.parse(getRes.payload);
    assert.equal(getBody.success, true);
    assert.equal(getBody.data.fullName, 'Shaaz Khan');
    assert.equal(getBody.data.defaultBudget, 20000);
    assert.deepEqual(getBody.data.paymentMethod, mockProfile.paymentMethod);
    assert.equal(getBody.data.tripAlertsEnabled, false);

    const deleteRes = await app.inject({
      method: 'DELETE',
      headers: { authorization: 'Bearer owner-token' },
      url: '/api/user/profile/test-user-999/saved-trips/trip-1',
    });
    assert.equal(deleteRes.statusCode, 200);
    const deleteBody = JSON.parse(deleteRes.payload);
    assert.equal(deleteBody.success, true);
    assert.deepEqual(deleteBody.data.savedTrips, []);
  });

  test('POST /api/user/profile rejects an invalid budget or empty profile name', async () => {
    const app = buildServer();
    const response = await app.inject({
      method: 'POST',
      headers: { authorization: 'Bearer owner-token' },
      url: '/api/user/profile',
      payload: {
        ...ProfileService.getDefaultProfile('test-user-999'),
        fullName: '  ',
        defaultBudget: 0,
      },
    });

    assert.equal(response.statusCode, 400);
  });
});

