export interface SessionUser {
  id: string; phone?: string | null; email?: string | null;
  role: 'traveler' | 'agent' | 'admin'; created_at: string;
}
export interface AuthTokens { accessToken: string; refreshToken: string; expiresAt: number }
export interface AuthResponse {
  success: boolean; user?: SessionUser; session?: AuthTokens;
  error?: string; message?: string; requiresEmailConfirmation?: boolean;
}
interface Storage { get(): Promise<string | null>; set(value: string): Promise<void>; remove(): Promise<void> }
function validUser(value: unknown): value is SessionUser {
  const user = value as SessionUser | null;
  return !!user && typeof user.id === 'string' && !!user.id && typeof user.created_at === 'string' && ['traveler', 'agent', 'admin'].includes(user.role);
}
function validTokens(value: unknown): value is AuthTokens {
  const tokens = value as AuthTokens | null;
  return !!tokens && typeof tokens.accessToken === 'string' && !!tokens.accessToken && typeof tokens.refreshToken === 'string' && !!tokens.refreshToken && Number.isFinite(tokens.expiresAt);
}
export async function authRequest(url: string, payload: unknown, fetcher: typeof fetch = fetch): Promise<AuthResponse> {
  try {
    const response = await fetcher(url, { method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload), signal: AbortSignal.timeout(20000) });
    const body = await response.json() as AuthResponse;
    if (!response.ok || body?.success !== true) return { success: false, error: body?.error || 'Authentication failed. Please try again.' };
    if (body.requiresEmailConfirmation === true) return { success: true, requiresEmailConfirmation: true, message: body.message };
    // Sending an OTP is not authentication. Never accept a user without tokens.
    if (body.user || body.session) {
      if (!validUser(body.user) || !validTokens(body.session)) return { success: false, error: 'Invalid session received. Please log in again.' };
      return { success: true, user: body.user, session: body.session };
    }
    if (url.endsWith('/send-otp') || url.endsWith('/resend-otp') || url.endsWith('/logout')) return { success: true, message: body.message };
    return { success: false, error: 'No authenticated session received. Please try again.' };
  } catch { return { success: false, error: 'Unable to reach the server. Check your connection and try again.' }; }
}

export class AuthSessionClient {
  private base: string;
  private storage: Storage;
  private fetcher: typeof fetch;
  private tokens: AuthTokens | null = null;
  private refreshing: Promise<boolean> | null = null;
  private generation = 0;
  private writes: Promise<void> = Promise.resolve();
  onInvalid: (() => void) | undefined;
  constructor(base: string, storage: Storage, fetcher: typeof fetch = fetch) {
    this.base = base; this.storage = storage; this.fetcher = fetcher.bind(globalThis);
  }
  private persist(value: AuthTokens | null) {
    const action = () => value ? this.storage.set(JSON.stringify(value)) : this.storage.remove();
    this.writes = this.writes.catch(() => {}).then(action);
    return this.writes;
  }
  async accept(result: AuthResponse) {
    if (!result.success || !validUser(result.user) || !validTokens(result.session)) throw new Error('No valid session received.');
    const generation = ++this.generation;
    await this.persist(result.session);
    if (generation === this.generation) this.tokens = result.session;
  }
  async clear() {
    this.generation++; this.tokens = null;
    await this.persist(null);
  }
  private refresh(): Promise<boolean> {
    if (this.refreshing) return this.refreshing;
    const generation = this.generation;
    const token = this.tokens?.refreshToken;
    this.refreshing = (async () => {
      if (!token) return false;
      const result = await authRequest(`${this.base}/auth/session/refresh`, { refreshToken: token }, this.fetcher);
      if (generation !== this.generation) return false;
      if (!result.success || !result.session || !result.user) {
        await this.clear(); this.onInvalid?.(); return false;
      }
      await this.accept(result);
      return true;
    })().finally(() => { this.refreshing = null; });
    return this.refreshing;
  }
  async fetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
    if (!this.tokens) throw new Error('Please log in again.');
    if (this.tokens.expiresAt <= Date.now() / 1000 + 60 && !await this.refresh()) throw new Error('Please log in again.');
    const send = () => {
      const headers = new Headers(init?.headers);
      headers.set('Authorization', `Bearer ${this.tokens!.accessToken}`);
      return this.fetcher(input instanceof URL ? input.toString() : input, { ...init, headers, signal: init?.signal || AbortSignal.timeout(20000) });
    };
    let response = await send();
    if (response.status === 401) {
      if (!await this.refresh()) throw new Error('Please log in again.');
      response = await send();
      if (response.status === 401) { await this.clear(); this.onInvalid?.(); throw new Error('Please log in again.'); }
    }
    return response;
  }
  async restore(): Promise<SessionUser | null> {
    try {
      const saved = await this.storage.get();
      if (!saved) return null;
      const tokens: unknown = JSON.parse(saved);
      if (!validTokens(tokens)) { await this.clear(); return null; }
      this.tokens = tokens;
      const response = await this.fetch(`${this.base}/auth/session`);
      const result = await response.json() as AuthResponse;
      if (!response.ok || !result.success || !validUser(result.user)) { await this.clear(); return null; }
      return result.user;
    } catch { this.tokens = null; return null; }
  }
  async logout(): Promise<void> {
    if (this.tokens) {
      // Phones add no usable content type of their own, and the server refuses a body without one.
      const response = await this.fetch(`${this.base}/auth/logout`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' });
      const result = await response.json() as AuthResponse;
      if (!response.ok || !result.success) throw new Error(result.error || 'Could not sign out. Check your connection and retry.');
    }
    await this.clear();
  }
}
