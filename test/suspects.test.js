import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LAG_DEFAULT, LAG_MAX, LAG_MIN, badgesOf, offeredFixes, suspects, usualLag } from '../src/engine/suspects.js';

const INC = { key: 'INC-22', occurredAt: '2026-12-14T12:00:00Z' };
const ch = (key, daysBefore, extra = {}) => ({ key, summary: `${key} summary`, releasedAt: new Date(Date.parse(INC.occurredAt) - daysBefore * 864e5).toISOString(), match: 'component', badges: [], ...extra });

test('suspects: same component first, then closest before the incident; reason names both facts', () => {
  const r = suspects(INC, [ch('TIX-58', 9), ch('TIX-63', 5, { match: 'label' }), ch('TIX-61', 2), ch('TIX-60', 6)], { lagDays: 14 });
  assert.deepEqual(r.list.map((s) => s.key), ['TIX-61', 'TIX-60', 'TIX-58']);
  assert.equal(r.list[0].reason, 'same component, shipped 2 days before');
  assert.equal(r.more, 1); // TIX-63 is in the window, not shown
  assert.equal(suspects(INC, [ch('TIX-63', 0.2, { match: 'label' })]).list[0].reason, 'same area label, shipped the same day');
});

test('suspects: ranking is independent of flags and accepted risks (badges never move a row)', () => {
  const plain = [ch('A-1', 1), ch('A-2', 3), ch('A-3', 4), ch('A-4', 8, { match: 'label' })];
  const base = suspects(INC, plain, { lagDays: 14, max: 10 }).list.map((s) => s.key);
  const combos = [[], ['flagged'], ['risk accepted'], ['flagged', 'risk accepted']];
  // every assignment of badges to the four changes gives the same order
  for (let n = 0; n < combos.length ** plain.length; n++) {
    // n written in base 4: digit i = the badge combo of change i
    const badged = plain.map((c, i) => ({ ...c, badges: combos[Math.floor(n / combos.length ** i) % combos.length] }));
    assert.deepEqual(suspects(INC, badged, { lagDays: 14, max: 10 }).list.map((s) => s.key), base);
  }
  const shown = suspects(INC, [ch('A-1', 1, { badges: ['risk accepted'] })]).list[0];
  assert.deepEqual(shown.badges, ['risk accepted']);
});

test('suspects: lag window, never after the incident, never the incident itself, empty when nothing fits', () => {
  const r = suspects(INC, [ch('A-1', 15), ch('A-2', -1), ch('INC-22', 1), ch('A-3', 14)], { lagDays: 14 });
  assert.deepEqual(r.list.map((s) => s.key), ['A-3']);
  assert.deepEqual(suspects(INC, [ch('A-1', 20)], { lagDays: 14 }), { list: [], more: 0 });
  assert.deepEqual(suspects({ key: 'X-1' }, [ch('A-1', 1)]), { list: [], more: 0 });
});

test('suspects: rows carry no person', () => {
  const row = suspects(INC, [ch('A-1', 1, { assignee: 'Robin', byName: 'Robin' })]).list[0];
  assert.deepEqual(Object.keys(row).sort(), ['badges', 'daysBefore', 'key', 'match', 'reason', 'summary']);
});

test('usualLag: longest past cause gap in the area, clamped; default without history', () => {
  const changes = [ch('A-1', 30), ch('A-2', 40)];
  const incidents = [
    { key: 'I-1', occurredAt: new Date(Date.parse(changes[0].releasedAt) + 4.2 * 864e5).toISOString(), causedBy: ['A-1'] },
    { key: 'I-2', occurredAt: new Date(Date.parse(changes[1].releasedAt) + 7 * 864e5).toISOString(), causedBy: ['A-2', 'NOT-SHIPPED'] },
  ];
  assert.deepEqual(usualLag(incidents, changes), { days: 7, from: 2 });
  assert.deepEqual(usualLag([], changes), { days: LAG_DEFAULT, from: 0 });
  assert.equal(usualLag([{ key: 'I', occurredAt: changes[0].releasedAt, causedBy: ['A-1'] }], changes).days, LAG_MIN);
  assert.equal(usualLag([{ key: 'I', occurredAt: '2027-12-01T00:00:00Z', causedBy: ['A-1'] }], changes).days, LAG_MAX);
});

test('badgesOf: flagged from the last release verdict, risk accepted from a trusted ack', () => {
  assert.deepEqual(badgesOf([{ kind: 'release', at: '1', verdict: 'care' }, { kind: 'ack', at: '0' }]), ['flagged', 'risk accepted']);
  assert.deepEqual(badgesOf([{ kind: 'release', at: '1', verdict: 'care' }, { kind: 'release', at: '2', verdict: 'ready' }]), []);
  assert.deepEqual(badgesOf([{ kind: 'ack', integrity: 'tampered' }]), []);
});

test('offeredFixes: open one-click fixes at ship time, not accepted ones or ones just done', () => {
  const f = (label, extra = {}) => ({ fix: label ? { label } : null, ...extra });
  assert.deepEqual(offeredFixes([f('Set seat_hold_minutes to 5'), f('Ping Robin', { fixCooling: true }), f('Add subtask', { acknowledged: {} }), f(null), f('Set seat_hold_minutes to 5')]), ['Set seat_hold_minutes to 5']);
});
