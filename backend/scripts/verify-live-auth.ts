// Opt-in check against the configured Safar project. Sends no email or SMS.
// Creates one temporary, confirmed synthetic account and deletes only that account.
import 'dotenv/config';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { createClient } from '@supabase/supabase-js';
import { buildServer } from '../src/server.js';
import { config } from '../src/config.js';

if (process.argv[2] !== '--confirm-synthetic-account') throw new Error('Explicit live-check flag required.');
if (config.SUPABASE_URL !== 'https://rapivptqsuntxsrjjwkn.supabase.co') throw new Error('Unexpected project.');
if (!config.SUPABASE_SERVICE_ROLE_KEY) throw new Error('Service-role key required.');

const admin = createClient(config.SUPABASE_URL, config.SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
});
const email = `safar-auth-check-${randomUUID()}@example.com`;
const password = `Check!${randomUUID()}`;
const app = buildServer();
let id: string | undefined;
const passed: string[] = [];

try {
  const created = await admin.auth.admin.createUser({ email, password, email_confirm: true });
  assert.equal(created.error, null, 'Synthetic account creation must succeed.');
  id = created.data.user?.id;
  assert.ok(id);
  const { data: mirror, error: mirrorError } = await admin.from('users').select('id').eq('id', id).single();
  assert.equal(mirrorError, null);
  assert.equal(mirror?.id, id);
  passed.push('Auth identity sync trigger');

  const login = await app.inject({ method: 'POST', url: '/api/auth/email/login', payload: { email, password } });
  assert.equal(login.statusCode, 200);
  assert.ok(login.json().session?.accessToken);
  const headers = { authorization: `Bearer ${login.json().session.accessToken}` };
  passed.push('Real email/password login through backend');

  const own = await app.inject({ method: 'GET', url: `/api/user/profile/${id}`, headers });
  assert.equal(own.statusCode, 200);
  const profile = { ...own.json().data, fullName: 'Temporary auth check', defaultBudget: 500,
    voiceSettings: { language: 'hi-IN', speakResponses: true },
    travelPreferences: { accommodation: 'hotel', transport: 'bus', activities: ['food'], budgetStyle: 'backpacker' },
    savedTrips: [{ id: 'auth-check-trip', destination: 'Kannur', duration: '1 day', cost: '500', status: 'saved' }] };
  const saved = await app.inject({ method: 'POST', url: '/api/user/profile', headers, payload: profile });
  assert.equal(saved.statusCode, 200);
  const loaded = await app.inject({ method: 'GET', url: `/api/user/profile/${id}`, headers });
  assert.equal(loaded.json().data.defaultBudget, 500);
  assert.deepEqual(loaded.json().data.voiceSettings, profile.voiceSettings);
  assert.deepEqual(loaded.json().data.travelPreferences, profile.travelPreferences);
  assert.equal(loaded.json().data.savedTrips.length, 1);
  passed.push('Profile, voice settings, travel preferences and saved trip persisted');

  const removed = await app.inject({ method: 'DELETE', url: `/api/user/profile/${id}/saved-trips/auth-check-trip`, headers });
  assert.equal(removed.statusCode, 200);
  const afterRemove = await app.inject({ method: 'GET', url: `/api/user/profile/${id}`, headers });
  assert.deepEqual(afterRemove.json().data.savedTrips, []);
  passed.push('Saved-trip removal persisted');

  assert.equal((await app.inject({ method: 'GET', url: `/api/user/profile/${id}` })).statusCode, 401);
  assert.equal((await app.inject({ method: 'GET', url: `/api/user/profile/${id}`, headers: { authorization: 'Bearer demo-9876543210' } })).statusCode, 401);
  assert.equal((await app.inject({ method: 'GET', url: `/api/user/profile/${randomUUID()}`, headers })).statusCode, 403);
  const publicRead = await fetch(`${config.SUPABASE_URL}/rest/v1/traveler_profiles?select=user_id&limit=1`, {
    headers: { apikey: config.SUPABASE_ANON_KEY }, signal: AbortSignal.timeout(15000),
  });
  assert.ok([401, 403].includes(publicRead.status));
  passed.push('Anonymous, demo-token, other-owner and direct-public access blocked');

  const refreshed = await app.inject({ method: 'POST', url: '/api/auth/session/refresh', payload: { refreshToken: login.json().session.refreshToken } });
  assert.equal(refreshed.statusCode, 200);
  const refreshedHeaders = { authorization: `Bearer ${refreshed.json().session.accessToken}` };
  assert.equal((await app.inject({ method: 'GET', url: '/api/auth/session', headers: refreshedHeaders })).json().user.id, id);
  const logout = await app.inject({ method: 'POST', url: '/api/auth/logout', headers: refreshedHeaders });
  assert.equal(logout.statusCode, 200);
  const reused = await app.inject({ method: 'POST', url: '/api/auth/session/refresh', payload: { refreshToken: refreshed.json().session.refreshToken } });
  assert.equal(reused.json().success, false);
  passed.push('Session identity, refresh, logout and refresh-token revocation');
} finally {
  await app.close();
  if (id) {
    const { error: mirrorDeleteError } = await admin.from('users').delete().eq('id', id);
    const { error: authDeleteError } = await admin.auth.admin.deleteUser(id);
    if (mirrorDeleteError || authDeleteError) throw new Error(`Synthetic cleanup failed for ${id}; manual cleanup required.`);
    console.log('Temporary synthetic account and its profile removed.');
  }
}
console.log(JSON.stringify({ passed, checkCount: passed.length, emailOrSmsSent: false }));
