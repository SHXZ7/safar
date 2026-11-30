import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MOCK_AGENTS, filterAgents, formatCovers } from '../../data/mock-agents.ts';

test('MOCK_AGENTS contains 50 verified agents', () => {
  assert.equal(MOCK_AGENTS.length, 50);
  for (const agent of MOCK_AGENTS) {
    assert.ok(agent.id, 'agent must have an id');
    assert.ok(agent.name, 'agent must have a name');
    assert.ok(agent.initial, 'agent must have an initial');
    assert.ok(agent.roleTitle, 'agent must have a role title');
    assert.ok(agent.pricePerUnit, 'agent must have a price');
    assert.ok(agent.covers.length > 0, 'agent must cover at least 1 place');
    assert.ok(agent.rating >= 4.5 && agent.rating <= 5.0, 'agent rating must be realistic');
  }
});

test('filterAgents filters by destination correctly', () => {
  const munnarGuides = filterAgents(MOCK_AGENTS, 'Munnar');
  assert.ok(munnarGuides.length >= 8, 'should find at least 8 guides covering Munnar');
  for (const g of munnarGuides) {
    const matched =
      g.primaryLocation.toLowerCase().includes('munnar') ||
      g.covers.some((c) => c.toLowerCase().includes('munnar'));
    assert.ok(matched, `${g.name} should cover Munnar`);
  }
});

test('filterAgents filters by category correctly', () => {
  const drivers = filterAgents(MOCK_AGENTS, '', 'driver');
  assert.ok(drivers.length > 10, 'should find multiple driver guides');
  for (const d of drivers) {
    assert.equal(d.category, 'driver');
  }

  const treks = filterAgents(MOCK_AGENTS, '', 'trek');
  assert.ok(treks.length > 5, 'should find multiple trek guides');
  for (const t of treks) {
    assert.equal(t.category, 'trek');
  }

  const stays = filterAgents(MOCK_AGENTS, '', 'stay');
  assert.ok(stays.length > 5, 'should find multiple homestay hosts');
  for (const s of stays) {
    assert.equal(s.category, 'stay');
  }
});

test('filterAgents handles language filter and edge cases', () => {
  const hindiGuides = filterAgents(MOCK_AGENTS, 'Munnar', undefined, 'HI');
  assert.ok(hindiGuides.length > 0, 'should find Hindi speaking guides in Munnar');
  for (const h of hindiGuides) {
    assert.ok(h.languages.includes('HI'));
  }

  // Edge cases: empty query and non-existent destination
  const all = filterAgents(MOCK_AGENTS, '');
  assert.equal(all.length, 50);

  const none = filterAgents(MOCK_AGENTS, 'NonExistentCityXYZ123');
  assert.equal(none.length, 0);
});

test('formatCovers formats list of places into readable string', () => {
  assert.equal(formatCovers(['Munnar', 'Adimali', 'Thekkady']), 'Munnar · Adimali · Thekkady');
  assert.equal(formatCovers([]), 'Local area');
});
