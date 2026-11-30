import { test } from 'node:test';
import assert from 'node:assert/strict';

import {
  DEFAULT_PROFILE_SETTINGS,
  DEFAULT_TRAVEL_PREFERENCES,
  DEFAULT_VOICE_SETTINGS,
  normalizeProfileName,
  normalizeTravelPreferences,
  normalizeVoiceSettings,
  buildVoicePlannerInstructions,
  toSarvamLanguageCode,
  toSpeechRecognitionLocale,
  toSpeechSynthesisLocale,
  parseBudgetInput,
  removeSavedTrip,
  validateProfileDraft,
  togglePreference,
  validateUpiId,
} from '../profile-settings.ts';

test('normalizes profile names and applies a traveler fallback', () => {
  assert.equal(normalizeProfileName('  Shaaz   Khan '), 'Shaaz Khan');
  assert.equal(normalizeProfileName('   '), 'Traveler');
});

test('validates budget input and strips Indian currency formatting', () => {
  assert.deepEqual(parseBudgetInput('₹15,000'), { value: 15000, error: null });
  assert.deepEqual(parseBudgetInput('0'), { value: null, error: 'Enter a budget greater than ₹0.' });
  assert.deepEqual(parseBudgetInput('abc'), { value: null, error: 'Enter a valid budget.' });
  assert.deepEqual(parseBudgetInput('₹10,000,001'), {
    value: null,
    error: 'Budget must be ₹1,00,00,000 or less.',
  });
  assert.equal(parseBudgetInput('-15000').value, null);
});

test('validates optional UPI identifiers', () => {
  assert.equal(validateUpiId('shaaz@okaxis'), null);
  assert.equal(validateUpiId(''), null);
  assert.ok(validateUpiId('not-a-upi-id'));
});

test('toggles a preference without creating duplicates', () => {
  assert.deepEqual(togglePreference(['Hinglish', 'Trains'], 'Treks'), ['Hinglish', 'Trains', 'Treks']);
  assert.deepEqual(togglePreference(['Hinglish', 'Trains'], 'Trains'), ['Hinglish']);
});

test('provides durable defaults for profile settings', () => {
  assert.deepEqual(DEFAULT_PROFILE_SETTINGS, {
    paymentMethod: { label: 'UPI', identifier: 'shaaz@okaxis', status: 'saved' },
    tripAlertsEnabled: true,
    tripAlertSummary: 'Rain & buses',
  });
});

test('normalizes typed travel preferences and keeps supported defaults', () => {
  assert.deepEqual(
    normalizeTravelPreferences({
      accommodation: 'hotel',
      transport: 'train',
      activities: ['nature', 'nature', 'unknown'],
      budgetStyle: 'premium',
    }),
    {
      accommodation: 'hotel',
      transport: 'train',
      activities: ['nature'],
      budgetStyle: 'premium',
    }
  );
  assert.deepEqual(normalizeTravelPreferences(null), DEFAULT_TRAVEL_PREFERENCES);
});

test('normalizes voice settings for supported Indian voice languages', () => {
  assert.deepEqual(normalizeVoiceSettings({ language: 'hi-IN', speakResponses: false }), {
    language: 'hi-IN',
    speakResponses: false,
  });
  assert.deepEqual(normalizeVoiceSettings({ language: 'unsupported' as never }), DEFAULT_VOICE_SETTINGS);
});

test('maps saved voice language to recognition and spoken-response locales', () => {
  assert.equal(toSpeechRecognitionLocale('en-IN'), 'en-IN');
  assert.equal(toSpeechRecognitionLocale('hi-IN'), 'hi-IN');
  assert.equal(toSpeechRecognitionLocale('en-hi'), 'hi-IN');
  assert.equal(toSpeechSynthesisLocale('en-IN'), 'en-IN');
  assert.equal(toSpeechSynthesisLocale('hi-IN'), 'hi-IN');
  assert.equal(toSpeechSynthesisLocale('en-hi'), 'en-IN');
});

test('removes only the selected saved trip and preserves order', () => {
  const trips = [
    { id: 'trip-1', destination: 'Munnar' },
    { id: 'trip-2', destination: 'Kasauli' },
    { id: 'trip-3', destination: 'Goa' },
  ];
  assert.deepEqual(removeSavedTrip(trips, 'trip-2'), [trips[0], trips[2]]);
  assert.deepEqual(removeSavedTrip(trips, 'missing'), trips);
});

test('validates profile details including travelling-since year', () => {
  assert.equal(
    validateProfileDraft({ fullName: 'Asha', homeCity: 'Kochi', travellingSince: '2020', defaultBudget: '₹15,000' }),
    null
  );
  assert.match(
    validateProfileDraft({ fullName: '', homeCity: 'Kochi', travellingSince: '2020', defaultBudget: '15000' }) || '',
    /name/i
  );
  assert.match(
    validateProfileDraft({ fullName: 'Asha', homeCity: 'Kochi', travellingSince: '1800', defaultBudget: '15000' }) || '',
    /year/i
  );
});

test('builds planning instructions from saved traveler preferences', () => {
  const instructions = buildVoicePlannerInstructions({
    homeCity: 'Kochi',
    defaultBudget: 18000,
    travelPreferences: {
      accommodation: 'homestay',
      transport: 'train',
      activities: ['trek', 'food'],
      budgetStyle: 'backpacker',
    },
    voiceSettings: { language: 'hi-IN', speakResponses: true },
  });
  assert.match(instructions, /Kochi/);
  assert.match(instructions, /₹18,000/);
  assert.match(instructions, /Hindi/);
  assert.match(instructions, /train/);
  assert.equal(toSarvamLanguageCode('en-hi'), 'unknown');
  assert.equal(toSarvamLanguageCode('hi-IN'), 'hi-IN');
});
