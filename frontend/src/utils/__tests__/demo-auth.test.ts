import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DEMO_OTP_CODE, verifyDemoPhoneOtp } from '../demo-auth.ts';

test('phone demo accepts only its visible code for a valid Indian mobile', () => {
  const user = verifyDemoPhoneOtp('98765 43210', DEMO_OTP_CODE);
  assert.equal(user?.id, 'demo-9876543210');
  assert.equal(user?.phone, '+919876543210');
  assert.equal(user?.role, 'traveler');
  assert.ok(Number.isFinite(Date.parse(user!.created_at)));
});

test('phone demo rejects incorrect codes and invalid phone numbers', () => {
  assert.equal(verifyDemoPhoneOtp('9876543210', '123456'), null);
  assert.equal(verifyDemoPhoneOtp('1234567890', DEMO_OTP_CODE), null);
  assert.equal(verifyDemoPhoneOtp('987654321', DEMO_OTP_CODE), null);
});
