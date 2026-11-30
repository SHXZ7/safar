import test from 'node:test';
import assert from 'node:assert/strict';
import { AuthService } from '../services/auth-service.js';
import { config } from '../config.js';
import { buildServer } from '../server.js';

const user = { id: 'user-1', email: 'test@example.com', phone: '919876543210', created_at: '2026-11-29T00:00:00Z' };
const session = { access_token: 'access', refresh_token: 'refresh', expires_in: 3600, user };

test('auth fails closed when provider is unconfigured', async () => {
  const url = config.SUPABASE_URL; config.SUPABASE_URL = '';
  try {
    assert.equal((await AuthService.loginWithEmail('test@example.com', 'password')).success, false);
    assert.equal((await AuthService.requestPhoneOtp('9876543210')).success, false);
  } finally { config.SUPABASE_URL = url; }
});

test('provider auth: email confirmation, credentials, OTP, refresh, identity and logout', async () => {
  const originalFetch = globalThis.fetch;
  const url = config.SUPABASE_URL, key = config.SUPABASE_ANON_KEY;
  config.SUPABASE_URL = 'https://auth.example.com'; config.SUPABASE_ANON_KEY = 'public-test-key';
  let providerResponse: unknown = session;
  let status = 200;
  let called = ''; let sent: Record<string, unknown> = {};
  globalThis.fetch = (async (input, init) => {
    called = String(input); sent = JSON.parse(String(init?.body || '{}'));
    return Response.json(providerResponse, { status });
  }) as typeof fetch;
  try {
    const login = await AuthService.loginWithEmail(' TEST@example.com ', 'password');
    assert.equal(login.success, true); assert.equal(login.session?.accessToken, 'access');
    assert.equal(login.user?.id, user.id); assert.equal(sent.email, 'test@example.com');
    assert.match(called, /grant_type=password/);
    providerResponse = { user };
    const signup = await AuthService.signupWithEmail('test@example.com', 'password');
    assert.equal(signup.success, true); assert.equal(signup.requiresEmailConfirmation, true);
    assert.equal(signup.session, undefined);
    providerResponse = {}; const otp = await AuthService.requestPhoneOtp('9876543210');
    assert.equal(otp.success, true); assert.equal('testOtp' in otp, false);
    assert.equal(sent.phone, '+919876543210'); assert.ok(called.endsWith('/otp'));
    providerResponse = session;
    assert.equal((await AuthService.verifyPhoneOtp('9876543210', '123456')).user?.id, user.id);
    assert.equal(sent.type, 'sms');
    assert.equal((await AuthService.refreshSession('refresh')).session?.refreshToken, 'refresh');
    providerResponse = user;
    assert.equal((await AuthService.getUser('access'))?.id, user.id);
    assert.equal(await AuthService.logout('access'), true);
    status = 400; providerResponse = { msg: 'Invalid login credentials' };
    assert.equal((await AuthService.loginWithEmail('test@example.com', 'wrong')).success, false);
    assert.equal((await AuthService.verifyPhoneOtp('9876543210', '000000')).success, false);
    globalThis.fetch = async () => { throw new Error('offline'); };
    assert.equal((await AuthService.loginWithEmail('test@example.com', 'password')).success, false);
  } finally { globalThis.fetch = originalFetch; config.SUPABASE_URL = url; config.SUPABASE_ANON_KEY = key; }
});

test('email signup delivers a code and verifies the signup OTP before creating a session', async () => {
  const originalFetch = globalThis.fetch;
  const url = config.SUPABASE_URL, key = config.SUPABASE_ANON_KEY;
  config.SUPABASE_URL = 'https://auth.example.com'; config.SUPABASE_ANON_KEY = 'public-test-key';
  let providerResponse: unknown = { user };
  let called = ''; let sent: Record<string, unknown> = {};
  globalThis.fetch = (async (input, init) => {
    called = String(input); sent = JSON.parse(String(init?.body || '{}'));
    return Response.json(providerResponse);
  }) as typeof fetch;
  try {
    const signup = await AuthService.signupWithEmail(' TEST@example.com ', 'password123');
    assert.equal(signup.success, true);
    assert.equal(signup.requiresEmailConfirmation, true);
    assert.equal(sent.email, 'test@example.com');
    assert.ok(called.endsWith('/auth/v1/signup'));

    providerResponse = session;
    const verified = await AuthService.verifyEmailSignupOtp(' TEST@example.com ', '12345678');
    assert.equal(verified.success, true);
    assert.equal(verified.user?.id, user.id);
    assert.equal(verified.session?.accessToken, 'access');
    assert.ok(called.endsWith('/auth/v1/verify'));
    assert.deepEqual(sent, { email: 'test@example.com', token: '12345678', type: 'signup' });

    providerResponse = {};
    const resent = await AuthService.resendEmailSignupOtp(' TEST@example.com ');
    assert.equal(resent.success, true);
    assert.ok(called.endsWith('/auth/v1/resend'));
    assert.deepEqual(sent, { email: 'test@example.com', type: 'signup' });
  } finally {
    globalThis.fetch = originalFetch; config.SUPABASE_URL = url; config.SUPABASE_ANON_KEY = key;
  }
});

test('email signup refuses an auto-confirmed session so the OTP step cannot be skipped', async () => {
  const originalFetch = globalThis.fetch;
  const url = config.SUPABASE_URL, key = config.SUPABASE_ANON_KEY;
  config.SUPABASE_URL = 'https://auth.example.com'; config.SUPABASE_ANON_KEY = 'public-test-key';
  globalThis.fetch = (async () => Response.json(session)) as typeof fetch;
  try {
    const result = await AuthService.signupWithEmail('test@example.com', 'password123');
    assert.equal(result.success, false);
    assert.match(result.error || '', /email confirmation.*enabled/i);
    assert.equal(result.session, undefined);
  } finally {
    globalThis.fetch = originalFetch; config.SUPABASE_URL = url; config.SUPABASE_ANON_KEY = key;
  }
});

test('email OTP endpoints reject invalid verification codes and email addresses', async () => {
  const app = buildServer();
  try {
    const invalidCode = await app.inject({ method: 'POST', url: '/api/auth/email/verify-otp', payload: { email: 'test@example.com', code: '123' } });
    assert.equal(invalidCode.statusCode, 400);
    const invalidEmail = await app.inject({ method: 'POST', url: '/api/auth/email/resend-otp', payload: { email: 'not-an-email' } });
    assert.equal(invalidEmail.statusCode, 400);
  } finally { await app.close(); }
});

test('email signup verification accepts an eight-digit Supabase OTP', async () => {
  const app = buildServer();
  const originalVerify = AuthService.verifyEmailSignupOtp;
  let verifiedCode = '';
  AuthService.verifyEmailSignupOtp = async (_email, code) => {
    verifiedCode = code;
    return {
      success: true,
      user: { ...user, role: 'traveler' },
      session: { accessToken: 'access', refreshToken: 'refresh', expiresAt: 1 },
    };
  };
  try {
    const response = await app.inject({
      method: 'POST',
      url: '/api/auth/email/verify-otp',
      payload: { email: 'test@example.com', code: '12345678' },
    });
    assert.equal(response.statusCode, 200);
    assert.equal(verifiedCode, '12345678');
  } finally {
    AuthService.verifyEmailSignupOtp = originalVerify;
    await app.close();
  }
});

test('auth endpoints validate phone, OTP, sessions and failed delivery', async () => {
  const app = buildServer();
  const send = AuthService.requestPhoneOtp;
  try {
    const invalid = await app.inject({ method: 'POST', url: '/api/auth/phone/send-otp', payload: { phone: 'abcdefghij' } });
    assert.equal(invalid.statusCode, 400);
    AuthService.requestPhoneOtp = async () => ({ success: false, error: 'SMS provider not configured' });
    const failed = await app.inject({ method: 'POST', url: '/api/auth/phone/send-otp', payload: { phone: '9876543210' } });
    assert.equal(failed.statusCode, 400); assert.equal(failed.json().success, false);
    assert.equal((await app.inject({ method: 'GET', url: '/api/auth/session' })).statusCode, 401);
    assert.equal((await app.inject({ method: 'POST', url: '/api/auth/session/refresh', payload: {} })).statusCode, 400);
  } finally { AuthService.requestPhoneOtp = send; await app.close(); }
});

test('login to protected profile runs through the real route and provider adapters', async () => {
  const originalFetch = globalThis.fetch;
  const url = config.SUPABASE_URL, anon = config.SUPABASE_ANON_KEY, service = config.SUPABASE_SERVICE_ROLE_KEY;
  config.SUPABASE_URL = 'https://auth.example.com'; config.SUPABASE_ANON_KEY = 'anon-test'; config.SUPABASE_SERVICE_ROLE_KEY = 'server-test';
  globalThis.fetch = (async (input, init) => {
    if (String(input).includes('grant_type=password')) return Response.json(session);
    if (String(input).endsWith('/user') && new Headers(init?.headers).get('authorization') === 'Bearer access') return Response.json(user);
    return Response.json({ msg: 'Invalid token' }, { status: 401 });
  }) as typeof fetch;
  const app = buildServer();
  try {
    const login = await app.inject({ method: 'POST', url: '/api/auth/email/login', payload: { email: 'test@example.com', password: 'password123' } });
    assert.equal(login.statusCode, 200);
    const access = login.json().session.accessToken;
    assert.equal(access, 'access');
    const own = await app.inject({ method: 'GET', url: '/api/user/profile/user-1', headers: { authorization: `Bearer ${access}` } });
    assert.equal(own.statusCode, 200); assert.equal(own.json().data.userId, user.id);
    assert.equal((await app.inject({ method: 'GET', url: '/api/user/profile/user-1', headers: { authorization: 'Bearer forged-token' } })).statusCode, 401);
  } finally {
    await app.close(); globalThis.fetch = originalFetch;
    config.SUPABASE_URL = url; config.SUPABASE_ANON_KEY = anon; config.SUPABASE_SERVICE_ROLE_KEY = service;
  }
});
