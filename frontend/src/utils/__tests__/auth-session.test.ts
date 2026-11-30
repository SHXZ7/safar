import { test } from 'node:test';
import assert from 'node:assert/strict';
import { AuthSessionClient, authRequest } from '../auth-session.ts';

const user = { id: 'user-1', role: 'traveler', created_at: '2026-11-29' };
const session = { accessToken: 'access', refreshToken: 'refresh', expiresAt: Math.floor(Date.now() / 1000) + 3600 };
const storage = () => {
  let value: string | null = null;
  return { get: async () => value, set: async (next: string) => { value = next; }, remove: async () => { value = null; } };
};
test('offline and malformed responses never authenticate', async () => {
  const offline = await authRequest('/login', {}, async () => { throw new Error('offline'); });
  assert.equal(offline.success, false);
  assert.equal((await authRequest('/login', {}, async () => Response.json({ success: true, user }))).success, false);
  assert.equal((await authRequest('/signup', {}, async () => Response.json({ success: true, requiresEmailConfirmation: true }))).success, true);
  assert.equal((await authRequest('/api/auth/email/resend-otp', {}, async () => Response.json({ success: true, message: 'Code resent.' }))).success, true);
});
test('session persists, restores with server identity and sends bearer token', async () => {
  const store = storage();
  const client = new AuthSessionClient('/api', store, async (_url, init) => {
    assert.equal(new Headers(init?.headers).get('authorization'), 'Bearer access');
    return Response.json({ success: true, user });
  });
  await client.accept({ success: true, user, session });
  const restored = new AuthSessionClient('/api', store, async () => Response.json({ success: true, user }));
  assert.equal((await restored.restore())?.id, user.id);
  await client.fetch('/profile');
  await client.clear();
  assert.equal(await new AuthSessionClient('/api', store).restore(), null);
});
test('expired access token rotates refresh token and retries once', async () => {
  const store = storage(); let refreshes = 0;
  const client = new AuthSessionClient('/api', store, async (url, init) => {
    if (String(url).endsWith('/session/refresh')) {
      refreshes++;
      return Response.json({ success: true, user, session: { ...session, accessToken: 'new-access', refreshToken: 'new-refresh' } });
    }
    assert.equal(new Headers(init?.headers).get('authorization'), 'Bearer new-access');
    return Response.json({ success: true });
  });
  await client.accept({ success: true, user, session: { ...session, expiresAt: 1 } });
  await Promise.all([client.fetch('/one'), client.fetch('/two')]);
  assert.equal(refreshes, 1);
  assert.match((await store.get())!, /new-refresh/);
});
test('invalid refresh clears authentication and never sends protected request', async () => {
  const store = storage();
  const client = new AuthSessionClient('/api', store, async () => Response.json({ success: false, error: 'Expired' }, { status: 401 }));
  await client.accept({ success: true, user, session: { ...session, expiresAt: 1 } });
  await assert.rejects(client.fetch('/profile'), /log in/i);
  assert.equal(await store.get(), null);
});

test('storage failure cannot produce a persisted authenticated session', async () => {
  const client = new AuthSessionClient('/api', { get: async () => null, set: async () => { throw new Error('Keychain unavailable'); }, remove: async () => {} });
  await assert.rejects(client.accept({ success: true, user, session }), /Keychain/);
  await assert.rejects(client.fetch('/profile'), /log in/i);
});

test('logout revokes on the server before clearing local credentials', async () => {
  const store = storage(); let canLogout = false;
  const client = new AuthSessionClient('/api', store, async (_url, init) => {
    assert.equal(init?.method, 'POST');
    assert.equal(new Headers(init?.headers).get('authorization'), 'Bearer access');
    assert.equal(new Headers(init?.headers).get('content-type'), 'application/json');
    return Response.json({ success: canLogout }, { status: canLogout ? 200 : 503 });
  });
  await client.accept({ success: true, user, session });
  await assert.rejects(client.logout(), /sign out/i);
  assert.notEqual(await store.get(), null);
  canLogout = true; await client.logout();
  assert.equal(await store.get(), null);
});

test('a delayed token refresh cannot restore a cleared session', async () => {
  const store = storage(); let finish: ((response: Response) => void) | undefined;
  const client = new AuthSessionClient('/api', store, async () => new Promise<Response>(resolve => { finish = resolve; }));
  await client.accept({ success: true, user, session: { ...session, expiresAt: 1 } });
  const request = client.fetch('/profile');
  await client.clear();
  finish!(Response.json({ success: true, user, session }));
  await assert.rejects(request, /log in/i);
  assert.equal(await store.get(), null);
});

test('authenticated requests preserve the browser fetch receiver when restoring a session', async () => {
  const store = storage();
  const browserFetch: typeof fetch = async function (this: unknown) {
    if (this !== globalThis) throw new TypeError('Illegal invocation');
    return Response.json({ success: true, user });
  };
  const client = new AuthSessionClient('/api', store, browserFetch);
  await client.accept({ success: true, user, session });
  assert.equal((await client.fetch('/profile')).status, 200);
  const restored = new AuthSessionClient('/api', store, browserFetch);
  assert.equal((await restored.restore())?.id, user.id);
});
