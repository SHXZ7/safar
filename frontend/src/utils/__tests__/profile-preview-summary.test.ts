import { test } from 'node:test';
import assert from 'node:assert/strict';

type ProfilePreviewSummaryBuilder = (profile: {
  fullName: string;
  homeCity: string;
  tripsCount: number;
}) => unknown;

let buildProfilePreviewSummary: ProfilePreviewSummaryBuilder | undefined;

try {
  const summaryModule = await import('../profile-preview-summary.ts');
  buildProfilePreviewSummary = summaryModule.buildProfilePreviewSummary;
} catch {
  // Keep the red test focused on the missing summary behavior.
}

test('builds initials and a compact summary from the current profile', () => {
  assert.ok(buildProfilePreviewSummary, 'profile preview summary builder should exist');
  assert.deepEqual(
    buildProfilePreviewSummary({
      fullName: '  Ada   Lovelace  ',
      homeCity: 'Kochi',
      tripsCount: 7,
    }),
    {
      initials: 'AL',
      name: 'Ada Lovelace',
      homeCity: 'Kochi',
      tripsCount: 7,
    }
  );
});

test('uses friendly fallback details when profile name or city is empty', () => {
  assert.ok(buildProfilePreviewSummary, 'profile preview summary builder should exist');
  assert.deepEqual(
    buildProfilePreviewSummary({ fullName: ' ', homeCity: '', tripsCount: 0 }),
    {
      initials: 'TR',
      name: 'Traveler',
      homeCity: 'Add your home city',
      tripsCount: 0,
    }
  );
});
