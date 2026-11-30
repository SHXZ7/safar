import test from 'node:test';
import assert from 'node:assert/strict';
import { isValidEmail, validatePassword } from '../auth.ts';

test('isValidEmail accepts standard emails', () => {
  assert.equal(isValidEmail('you@example.com'), true);
  assert.equal(isValidEmail('traveler.india@domain.co.in'), true);
  assert.equal(isValidEmail('user123@sub.domain.org'), true);
});

test('isValidEmail rejects malformed emails', () => {
  assert.equal(isValidEmail(''), false);
  assert.equal(isValidEmail('plainaddress'), false);
  assert.equal(isValidEmail('@missingusername.com'), false);
  assert.equal(isValidEmail('username@.com'), false);
  assert.equal(isValidEmail('user@domain'), false);
});

test('validatePassword checks minimum length requirement', () => {
  assert.equal(validatePassword('secret123').isValid, true);
  assert.equal(validatePassword('123456').isValid, true);
  
  const tooShort = validatePassword('12345');
  assert.equal(tooShort.isValid, false);
  assert.ok(tooShort.error?.includes('6 characters'));

  const empty = validatePassword('');
  assert.equal(empty.isValid, false);
  assert.ok(empty.error?.includes('required'));
});

