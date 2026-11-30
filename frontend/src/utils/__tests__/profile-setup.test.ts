import { test } from 'node:test';
import assert from 'node:assert/strict';
import { needsProfileSetup } from '../profile-setup.ts';

test('new accounts with a placeholder or blank name are asked who they are', () => {
  for (const fullName of ['Traveler', 'traveler', ' Guest ', '', '   ']) assert.equal(needsProfileSetup({ fullName }), true, fullName);
});

test('a traveler who has given a name is not asked again', () => {
  for (const fullName of ['Asha', 'Anita Nair', 'Traveler Singh']) assert.equal(needsProfileSetup({ fullName }), false, fullName);
});
