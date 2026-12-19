import { test } from 'node:test';
import assert from 'node:assert/strict';
import { panelPropertyKey, panelOpenValue, PANEL_MODULE_KEY } from '../src/engine/panel.js';

test('panel: property key matches the format Jira writes when the panel is added', () => {
  assert.equal(
    panelPropertyKey('3332a566-95bc-4ae4-8905-06125e71f431', '43b4d9cb-b8d5-43d4-ac3c-5884059fa932'),
    'ari:cloud:ecosystem::extension/3332a566-95bc-4ae4-8905-06125e71f431/43b4d9cb-b8d5-43d4-ac3c-5884059fa932/static/flashback-panel',
  );
  assert.equal(PANEL_MODULE_KEY, 'flashback-panel');
});

test('panel: no key without app or environment id (seeder then skips quietly)', () => {
  assert.equal(panelPropertyKey(undefined, 'env'), null);
  assert.equal(panelPropertyKey('app', ''), null);
});

test('panel: value is one open panel instance with an 8-hex id', () => {
  const [v, ...rest] = panelOpenValue(1796270369009);
  assert.equal(rest.length, 0);
  assert.equal(v.added, 1796270369009);
  assert.equal(v.collapsed, false);
  assert.match(v.id, /^[0-9a-f]{8}$/);
});

import { leadFinding, foldFindings } from '../src/engine/panel.js';

test('R31: the panel leads with the strongest open reason, blockers first', () => {
  const f = (id, level, extra = {}) => ({ id, level, title: id, ...extra });
  assert.equal(leadFinding([f('r1', 'should'), f('b1', 'must'), f('b2', 'must', { top: true })]).id, 'b2');
  assert.equal(leadFinding([f('a', 'must', { acknowledged: { by: 'x' } }), f('r1', 'should')]).id, 'r1');
  assert.equal(leadFinding([]), null);
});

test('R31: at most three cards before the fold, and a blocker is never folded away', () => {
  const f = (id, level) => ({ id, level });
  const { shown, folded } = foldFindings([f('b1', 'must'), f('r1', 'should'), f('r2', 'should'), f('r3', 'should'), f('r4', 'should')]);
  assert.deepEqual(shown.map((x) => x.id), ['b1', 'r1', 'r2']);
  assert.deepEqual(folded.map((x) => x.id), ['r3', 'r4']);
  const many = foldFindings([f('b1', 'must'), f('b2', 'must'), f('b3', 'must'), f('b4', 'must'), f('r1', 'should')]);
  assert.equal(many.shown.length, 4);
  assert.deepEqual(many.folded.map((x) => x.id), ['r1']);
});
