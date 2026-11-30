import { test } from 'node:test';
import assert from 'node:assert/strict';
import { getVoiceReplyOptions, getVoiceDetailChips, voiceText } from '../voice-presentation.ts';
import { extractTripIntakeDetails, getNextTripIntakeQuestion, getTripIntakeQuestion } from '../trip-intake.ts';

test('quick answers fill the field being asked without inventing other trip details', () => {
  const context = { homeCity: 'Kochi', defaultBudget: 5000, language: 'en-IN' as const };
  for (const [field, expected] of [['duration', 3], ['travelerCount', 1], ['budget', 5000]] as const) {
    const choice = getVoiceReplyOptions(field, 'en-IN').find(option => option.value === ({ duration: '3 days', travelerCount: 'Solo', budget: '₹5,000' })[field]);
    assert.ok(choice);
    const details = extractTripIntakeDetails([
      { role: 'assistant', content: getTripIntakeQuestion(field, context.language).text },
      { role: 'user', content: choice.value },
    ], context);
    assert.equal(details[field === 'duration' ? 'durationDays' : field], expected);
    assert.equal(details.destination, null);
  }
});

test('localized quick answers submit parser-compatible values and only the relevant field choices', () => {
  const choice = getVoiceReplyOptions('travelWindow', 'hi-IN').find(option => option.value === 'Flexible');
  assert.ok(choice);
  assert.notEqual(choice.label, choice.value);
  assert.equal(extractTripIntakeDetails([{ role: 'user', content: choice.value }], { homeCity: '', defaultBudget: 0 }).travelWindow, 'Flexible dates');
  assert.deepEqual(getVoiceReplyOptions(null, 'en-IN'), []);
  assert.deepEqual(getVoiceReplyOptions('destination', 'en-IN'), []);
  assert.deepEqual(getVoiceReplyOptions('origin', 'en-IN'), []);
});

test('summary shows only collected details and includes saved profile defaults', () => {
  const details = extractTripIntakeDetails([], { homeCity: 'Kochi', defaultBudget: 5000 });
  assert.deepEqual(getVoiceDetailChips(details, 'en-IN').map(chip => [chip.field, chip.value]), [['origin', 'Kochi'], ['budget', '₹5,000']]);
  assert.deepEqual(getVoiceDetailChips({ ...details, origin: null, budget: null }, 'en-IN'), []);
});

test('detail corrections replace the previous answer and retain the rest of the trip', () => {
  const context = { homeCity: 'Kochi', defaultBudget: 5000, language: 'en-IN' as const };
  const history = [
    { role: 'user' as const, content: 'Munnar for 3 days in December, solo' },
    { role: 'assistant' as const, content: getTripIntakeQuestion('duration', 'en-IN').text },
    { role: 'user' as const, content: '5 days' },
  ];
  const details = extractTripIntakeDetails(history, context);
  assert.equal(details.durationDays, 5);
  assert.equal(details.destination, 'Munnar');
  assert.equal(details.origin, 'Kochi');
  assert.equal(details.travelerCount, 1);
  assert.equal(getNextTripIntakeQuestion(history, context), null);
});

test('voice labels and detail values follow Hindi and Hinglish without translating place names', () => {
  const details = extractTripIntakeDetails([{ role: 'user', content: 'Munnar for 3 days, solo' }], { homeCity: 'Kochi', defaultBudget: 5000 });
  assert.equal(getVoiceDetailChips(details, 'hi-IN').find(chip => chip.field === 'destination')?.value, 'Munnar');
  assert.notEqual(getVoiceDetailChips(details, 'hi-IN').find(chip => chip.field === 'duration')?.value, '3 days');
  assert.notEqual(voiceText('hi-IN', 'Back'), 'Back');
  assert.notEqual(voiceText('en-hi', 'Tap to speak'), 'Tap to speak');
  assert.equal(getVoiceDetailChips({ ...details, durationDays: 1 }, 'en-IN').find(chip => chip.field === 'duration')?.value, '1 day');
});
