import test from 'node:test';
import assert from 'node:assert/strict';
import { cleanPhoneNumber, formatPhoneNumber, isValidIndianMobile } from '../phone.ts';

test('cleanPhoneNumber', () => {
  assert.equal(cleanPhoneNumber('98765 43210'), '9876543210');
  assert.equal(cleanPhoneNumber('+91 98765-43210'), '9876543210');
  assert.equal(cleanPhoneNumber('09876543210'), '9876543210');
  assert.equal(cleanPhoneNumber('abc98765'), '98765');
});

test('formatPhoneNumber', () => {
  assert.equal(formatPhoneNumber('9876543210'), '98765 43210');
  assert.equal(formatPhoneNumber('98765'), '98765');
  assert.equal(formatPhoneNumber(''), '');
});

test('isValidIndianMobile', () => {
  assert.equal(isValidIndianMobile('98765 43210'), true);
  assert.equal(isValidIndianMobile('8123456789'), true);
  assert.equal(isValidIndianMobile('7123456789'), true);
  assert.equal(isValidIndianMobile('6123456789'), true);
  // Invalid cases
  assert.equal(isValidIndianMobile('5123456789'), false); // Doesn't start with 6-9
  assert.equal(isValidIndianMobile('98765'), false); // Too short
  assert.equal(isValidIndianMobile('987654321000'), false); // Too long
  assert.equal(isValidIndianMobile(''), false); // Empty
});

