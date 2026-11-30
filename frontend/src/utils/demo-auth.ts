import type { SessionUser } from './auth-session';

export const DEMO_OTP_CODE = '246810';

export function verifyDemoPhoneOtp(phone: string, code: string): SessionUser | null {
  const digits = phone.replace(/\D/g, '').replace(/^91(?=\d{10}$)/, '');
  if (!/^[6-9]\d{9}$/.test(digits) || code !== DEMO_OTP_CODE) return null;

  return {
    id: `demo-${digits}`,
    phone: `+91${digits}`,
    role: 'traveler',
    created_at: new Date().toISOString(),
  };
}
