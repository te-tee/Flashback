import { test } from 'node:test';
import assert from 'node:assert/strict';
import { autoCheckKey } from '../src/engine/autocheck.js';

const ev = (over = {}) => ({ eventType: 'avi:jira:updated:issue', issue: { key: 'TIX-61', fields: { labels: [], issuetype: { name: 'Story' } } }, changelog: { items: [{ field: 'description' }] }, ...over });

test('auto check: a new change, or an edit that can move the verdict, is re-checked', () => {
  assert.equal(autoCheckKey(ev({ eventType: 'avi:jira:created:issue', changelog: null })), 'TIX-61');
  assert.equal(autoCheckKey(ev()), 'TIX-61');
  assert.equal(autoCheckKey(ev({ changelog: { items: [{ field: 'Component' }] } })), 'TIX-61');
});

test('auto check: incidents, irrelevant edits and bad keys are skipped', () => {
  assert.equal(autoCheckKey(ev({ changelog: { items: [{ field: 'Rank' }] } })), null);
  assert.equal(autoCheckKey(ev({ issue: { key: 'INC-19', fields: { labels: ['incident'] } } })), null);
  assert.equal(autoCheckKey(ev({ issue: { key: 'INC-19', fields: { issuetype: { name: '[System] Incident' } } } })), null);
  assert.equal(autoCheckKey(ev({ issue: { key: 'not a key' } })), null);
  assert.equal(autoCheckKey({}), null);
});
