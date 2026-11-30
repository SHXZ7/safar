import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildAgentDirectorySummary, getAgentCategoryLabel } from '../agent-directory.ts';

test('describes expert matches for a searched destination with singular grammar', () => {
  assert.equal(buildAgentDirectorySummary(1, 'Munnar'), '1 local expert around Munnar');
  assert.equal(buildAgentDirectorySummary(4, 'Munnar'), '4 local experts around Munnar');
});

test('describes the directory when no destination is entered', () => {
  assert.equal(buildAgentDirectorySummary(0, ''), '0 local experts across India');
});

test('shows concise category labels for the existing mock profile types', () => {
  assert.equal(getAgentCategoryLabel('driver'), 'DRIVER');
  assert.equal(getAgentCategoryLabel('trek'), 'TREK GUIDE');
  assert.equal(getAgentCategoryLabel('stay'), 'STAY');
});
