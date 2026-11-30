import { z } from 'zod';
import { config } from '../config.js';

export interface UserSession {
  id: string;
  phone?: string | null;
  email?: string | null;
  role: 'traveler' | 'agent' | 'admin';
  created_at: string;
}
export interface AuthTokens { accessToken: string; refreshToken: string; expiresAt: number }
export interface AuthResult {
  success: boolean; user?: UserSession; session?: AuthTokens; error?: string; message?: string;
  requiresEmailConfirmation?: boolean;
}
const providerUser = z.object({ id: z.string().min(1), email: z.string().nullable().optional(),
  phone: z.string().nullable().optional(), created_at: z.string() });
const providerSession = z.object({ access_token: z.string().min(1), refresh_token: z.string().min(1),
  expires_in: z.number().positive(), user: providerUser });
const phoneNumber = (phone: string) => {
  const digits = phone.replace(/\D/g, '').replace(/^91(?=\d{10}$)/, '');
  if (!/^[6-9]\d{9}$/.test(digits)) throw new Error('Enter a valid 10-digit Indian mobile number.');
  return `+91${digits}`;
};
const toUser = (value: z.infer<typeof providerUser>): UserSession => ({ ...value, role: 'traveler' });

async function provider(path: string, body?: unknown, token?: string) {
  if (!config.SUPABASE_URL || !config.SUPABASE_ANON_KEY) throw new Error('Authentication is not configured. Set the Supabase URL and anon key on the backend.');
  const response = await fetch(`${config.SUPABASE_URL.replace(/\/$/, '')}/auth/v1/${path}`, {
    method: body === undefined ? 'GET' : 'POST', signal: AbortSignal.timeout(15000),
    headers: { apikey: config.SUPABASE_ANON_KEY, 'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  const data: unknown = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = z.object({ msg: z.string().optional(), message: z.string().optional(), error_description: z.string().optional() }).safeParse(data);
    throw new Error(error.success ? error.data.msg || error.data.message || error.data.error_description || 'Authentication failed. Please try again.' : 'Authentication failed. Please try again.');
  }
  return data;
}
function authenticated(data: unknown): AuthResult {
  const parsed = providerSession.parse(data);
  return { success: true, user: toUser(parsed.user), session: {
    accessToken: parsed.access_token, refreshToken: parsed.refresh_token,
    expiresAt: Math.floor(Date.now() / 1000) + parsed.expires_in,
  } };
}
async function attempt(action: () => Promise<AuthResult>): Promise<AuthResult> {
  try { return await action(); } catch (error) {
    return { success: false, error: error instanceof z.ZodError ? 'Invalid authentication response. Please try again.'
      : error instanceof Error && !/fetch failed|abort|timeout/i.test(error.message) ? error.message
        : 'Unable to reach the authentication service. Please try again.' };
  }
}

export class AuthService {
  static requestPhoneOtp(phone: string): Promise<AuthResult> {
    return attempt(async () => {
      await provider('otp', { phone: phoneNumber(phone), create_user: true, channel: 'sms' });
      return { success: true, message: 'Verification code sent. Check your SMS messages.' };
    });
  }
  static verifyPhoneOtp(phone: string, code: string): Promise<AuthResult> {
    return attempt(async () => authenticated(await provider('verify', { phone: phoneNumber(phone), token: code, type: 'sms' })));
  }
  static signupWithEmail(email: string, password: string): Promise<AuthResult> {
    return attempt(async () => {
      const data = await provider('signup', { email: email.trim().toLowerCase(), password });
      if (providerSession.safeParse(data).success) {
        return { success: false, error: 'Email confirmation must be enabled in Supabase to require a verification code.' };
      }
      z.union([providerUser, z.object({ user: providerUser })]).parse(data);
      return { success: true, requiresEmailConfirmation: true, message: 'Enter the verification code we sent to your email to finish creating your account.' };
    });
  }
  static verifyEmailSignupOtp(email: string, code: string): Promise<AuthResult> {
    return attempt(async () => authenticated(await provider('verify', {
      email: email.trim().toLowerCase(), token: code, type: 'signup',
    })));
  }
  static resendEmailSignupOtp(email: string): Promise<AuthResult> {
    return attempt(async () => {
      await provider('resend', { email: email.trim().toLowerCase(), type: 'signup' });
      return { success: true, message: 'A new verification code was sent to your email.' };
    });
  }
  static loginWithEmail(email: string, password: string): Promise<AuthResult> {
    return attempt(async () => authenticated(await provider('token?grant_type=password', { email: email.trim().toLowerCase(), password })));
  }
  static refreshSession(refreshToken: string): Promise<AuthResult> {
    return attempt(async () => authenticated(await provider('token?grant_type=refresh_token', { refresh_token: refreshToken })));
  }
  static async getUser(token: string): Promise<UserSession | null> {
    try { return toUser(providerUser.parse(await provider('user', undefined, token))); } catch { return null; }
  }
  static async logout(token: string): Promise<boolean> {
    try { await provider('logout?scope=local', {}, token); return true; } catch { return false; }
  }
}
