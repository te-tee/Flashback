import { test } from 'node:test';
import assert from 'node:assert/strict';
import { shipState, agoText, isShipped, shippedText } from '../src/engine/shipState.js';
import { toLinkedCode } from '../src/devGraph.js';
import { createWorld, createResolvers } from '../ui/sandbox/world.js';

const NOW = Date.parse('2026-12-19T12:00:00Z');
const dep = (type, h, state = 'successful') => ({ environment: type === 'production' ? 'Production' : 'Staging', environmentType: type, state, at: new Date(NOW - h * 36e5).toISOString() });

test('shipState: nothing linked or graph unavailable leaves the row out', () => {
  assert.equal(shipState(null, { verdict: 'ready' }), null);
  assert.equal(shipState({ available: false, pullRequests: [{ status: 'open' }] }, { verdict: 'ready' }), null);
  assert.equal(shipState({ pullRequests: [], deployments: [] }, { verdict: 'ready' }), null);
});

test('shipState: a blocked change already in production leads with the warning', () => {
  const s = shipState({ pullRequests: [{ status: 'merged', title: 'x' }], deployments: [dep('staging', 30), dep('production', 2)] }, { verdict: 'blocked', blockers: 1, now: NOW });
  assert.equal(s.stage, 'in-production');
  assert.equal(s.tone, 'negative');
  assert.equal(s.line, '1 pull request (1 merged) · Deployed to Production 2 hours ago');
  assert.match(s.warning, /^Already in Production with 1 blocker\. The check came after the deploy/);
});

test('shipState: staging only, merged only, open only; failed deploys do not count', () => {
  const st = shipState({ pullRequests: [{ status: 'open' }], deployments: [dep('staging', 3), dep('production', 1, 'failed')] }, { verdict: 'blocked', now: NOW });
  assert.equal(st.stage, 'deployed');
  assert.match(st.line, /Deployed to Staging 3 hours ago, not in production yet/);
  assert.match(st.warning, /still time/);
  assert.equal(shipState({ pullRequests: [{ status: 'merged' }] }, { verdict: 'ready' }).line, '1 pull request (1 merged) · Merged, not deployed yet');
  assert.equal(shipState({ pullRequests: [{ status: 'open' }, { status: 'open' }] }, { verdict: 'ready' }).line, '2 pull requests (2 open) · Code in review');
  assert.equal(shipState({ deployments: [dep('production', 50)] }, { verdict: 'ready', now: NOW }).warning, null);
});

test('agoText: minutes, hours, days, and unknown', () => {
  assert.equal(agoText(new Date(NOW - 5 * 6e4).toISOString(), NOW), '5 minutes ago');
  assert.equal(agoText(new Date(NOW - 3 * 36e5).toISOString(), NOW), '3 hours ago');
  assert.equal(agoText(new Date(NOW - 72 * 36e5).toISOString(), NOW), '3 days ago');
  assert.equal(agoText('nope', NOW), 'recently');
});

test('toLinkedCode: reads the graph answer, keeps only https links, survives errors-only answers', () => {
  const body = { data: {
    deployments: { edges: [{ node: { __typename: 'ExternalDeployment', displayName: 'web', state: 'SUCCESSFUL', lastUpdatedAt: '2026-12-19T10:00:00Z', url: 'javascript:alert(1)', environment: { displayName: 'prod-eu', type: 'PRODUCTION' } } }, null] },
    pullRequests: { edges: [{ node: { __typename: 'ExternalPullRequest', title: 'Fix', displayId: '#7', status: 'MERGED', url: 'https://bitbucket.org/x/y/pull-requests/7' } }, { node: { __typename: 'Other' } }] },
  } };
  const c = toLinkedCode(body);
  assert.equal(c.available, true);
  assert.deepEqual(c.deployments[0], { name: 'web', state: 'successful', environment: 'prod-eu', environmentType: 'production', at: '2026-12-19T10:00:00Z', url: null });
  assert.deepEqual(c.pullRequests, [{ title: 'Fix', id: '#7', status: 'merged', url: 'https://bitbucket.org/x/y/pull-requests/7' }]);
  assert.equal(toLinkedCode({ errors: [{ message: 'scope' }] }).available, false);
});

test('sandbox R48: the gate change is merged and in production while still blocked', () => {
  const r = createResolvers(createWorld(NOW));
  const c = r.getCheck({ issueKey: 'TIX-63' });
  const s = shipState(r.linkedCode({ issueKey: 'TIX-63' }), { verdict: c.verdict, blockers: c.findings.filter((f) => f.level === 'must' && !f.acknowledged).length, now: NOW });
  assert.equal(c.verdict, 'blocked');
  assert.equal(s.tone, 'negative');
  assert.equal(shipState(r.linkedCode({ issueKey: 'TIX-61' }), { verdict: 'blocked', now: NOW }).stage, 'deployed');
});

// After release: no screen may keep answering "can this ship?".
const DONE = { status: 'Done', statusCategory: 'done' };

test('released: only a Done change counts, never an incident or a change request', () => {
  assert.equal(isShipped({ issue: DONE }), true);
  assert.equal(isShipped({ issue: { status: 'In Progress', statusCategory: 'indeterminate' } }), false);
  assert.equal(isShipped({ incident: true, issue: DONE }), false);
  assert.equal(isShipped({ changeRequest: {}, issue: DONE }), false);
  assert.equal(isShipped(null), false);
});

test('released: the line names what it caused, and blockers that are still open', () => {
  const map = { links: [{ key: 'INC-22', relation: 'causes' }, { key: 'CHG-12', relation: 'relates to' }] };
  assert.equal(shippedText({ issue: DONE, map, findings: [] }), 'This release caused INC-22');
  assert.equal(shippedText({ issue: DONE, map, findings: [{ level: 'must' }] }), 'This release caused INC-22. 1 blocker still open');
  assert.equal(shippedText({ issue: DONE }), 'Released (Done)');
});

test('released: "still time to fix" and "the check came after the deploy" are both gone', () => {
  const staging = shipState({ pullRequests: [], deployments: [dep('staging', 3)] }, { verdict: 'blocked', blockers: 1, released: true, now: NOW });
  assert.equal(staging.warning, null);
  assert.match(staging.line, /no production deployment linked$/);
  const prod = shipState({ pullRequests: [], deployments: [dep('production', 2)] }, { verdict: 'blocked', blockers: 1, released: true, now: NOW });
  assert.equal(prod.warning, null);
  assert.equal(prod.tone, 'neutral');
});
