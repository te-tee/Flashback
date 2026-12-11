import { getAppContext } from '@forge/api';
import { jira, jiraApp, route, runAsApp, runAsUser } from './data/http.js';
import { searchJql, SYNTH } from './data/gather.js';
import { getConfig, getLedger } from './store.js';
const ISSUE_KEY_RE = /^[A-Z][A-Z0-9_]{0,19}-\d{1,9}$/; // own copy: importing service.js would make an import cycle
import { RECEIPTS_PROP, receiptDecision, receiptView, receiptAdf, timelineUrl, withMarker } from './engine/receipt.js';

// R10 trigger: avi:jira:created:issuelink → one internal comment on the incident with the causing change's decision
// record. Runs without a user, so reads go asApp; what the comment shows is gated by permissions/check below.

const notFound = (e) => e?.status === 404;
const ISSUE_FIELDS = 'summary,labels,issuetype,security,reporter,project,resolutiondate';

async function readMarkers(issueKey) {
  try {
    return (await jiraApp.get(route`/rest/api/3/issue/${issueKey}/properties/${RECEIPTS_PROP}`))?.value ?? {};
  } catch (e) {
    if (notFound(e)) return {};
    throw e;
  }
}
const writeMarkers = (issueKey, value) => jiraApp.put(route`/rest/api/3/issue/${issueKey}/properties/${RECEIPTS_PROP}`, value);

/** Seeder: mark a link as already handled before creating it, so seeded history doesn't post receipts dated today. */
export async function markSeeded(incidentKey, changeKey) {
  await writeMarkers(incidentKey, withMarker(await readMarkers(incidentKey), changeKey, { at: new Date().toISOString(), seeded: true }));
}

/** Receipt markers for the incident panel ("posted on 12 Dec"), read with the viewer's identity. */
export async function postedReceipts(incidentKey) {
  try {
    return (await jira.get(route`/rest/api/3/issue/${incidentKey}/properties/${RECEIPTS_PROP}`))?.value ?? {};
  } catch {
    return {};
  }
}

async function side(issueId) {
  const i = await jira.get(route`/rest/api/3/issue/${issueId}?fields=${ISSUE_FIELDS}&properties=${SYNTH}`);
  return {
    id: String(i.id),
    key: i.key,
    summary: i.fields?.summary ?? null,
    projectKey: i.fields?.project?.key ?? null,
    reporterId: i.fields?.reporter?.accountId ?? null,
    security: !!i.fields?.security,
    synthetic: !!i.properties?.[SYNTH],
    releasedAt: i.properties?.[SYNTH]?.releasedAt ?? i.fields?.resolutiondate ?? null,
  };
}

/** Every account given may browse the issue (an unknown account counts as no). */
async function allCanBrowse(accountIds, issueId) {
  const ids = [...new Set(accountIds.filter(Boolean))];
  if (!ids.length) return false;
  const ok = await Promise.all(
    ids.map(async (accountId) => {
      const res = await jira.post(route`/rest/api/3/permissions/check`, { accountId, projectPermissions: [{ permissions: ['BROWSE_PROJECTS'], issues: [Number(issueId)] }] });
      return (res.projectPermissions ?? []).some((p) => p.permission === 'BROWSE_PROJECTS' && (p.issues ?? []).map(String).includes(String(issueId)));
    }),
  );
  return ok.every(Boolean);
}

async function deepLink(projectKey, releasedAt) {
  try {
    const { baseUrl } = await jira.get(route`/rest/api/3/serverInfo`);
    const { appAri, environmentAri } = getAppContext();
    return { base: baseUrl, timeline: timelineUrl(baseUrl, projectKey, appAri?.appId, environmentAri?.environmentId, releasedAt) };
  } catch {
    return { base: null, timeline: null };
  }
}

/** Trigger handler. Never throws: a failed receipt must not retry-spam the incident. */
export async function onIssueLinkCreated(event) {
  runAsApp();
  let pending = null; // { incidentKey, changeKey } while the marker exists but the comment doesn't yet
  try {
    const linkId = event?.issueLink?.id ?? event?.id;
    if (!/^\d{1,18}$/.test(String(linkId ?? ''))) return console.warn('receipt: event without a link id', Object.keys(event ?? {}));
    const link = await jira.get(route`/rest/api/3/issueLink/${String(linkId)}`).catch((e) => (notFound(e) ? null : Promise.reject(e)));
    if (!link) return; // removed again before we got here
    const sides = await Promise.all([link.inwardIssue?.id, link.outwardIssue?.id].filter(Boolean).map(side));
    if (sides.length !== 2 || !sides.every((s) => ISSUE_KEY_RE.test(s.key))) return;

    const { incidentJql } = await getConfig();
    const matched = await searchJql(`issue in (${sides.map((s) => s.key).join(', ')}) AND (${incidentJql || 'labels = incident'})`, ['summary'], [], 2).catch(() => []);
    const incidentKeys = matched.map((i) => i.key);
    const incidentSide = sides.find((s) => incidentKeys.includes(s.key));
    const markers = incidentSide ? await readMarkers(incidentSide.key) : {};
    const d = receiptDecision({ link, sides, incidentKeys, markers });
    if (d.skip) return console.log(`receipt skipped (link ${linkId}): ${d.skip}`);
    const { incident, change } = d;

    // Marker first: Forge may deliver an event twice; the second delivery then stops at "already posted".
    const at = new Date().toISOString();
    await writeMarkers(incident.key, withMarker(markers, change.key, { at, linkId: String(linkId) }));
    pending = { incidentKey: incident.key, changeKey: change.key };

    // The comment is read by the incident's viewers: details only if its reporter and whoever linked it may see the change.
    const full = await allCanBrowse([incident.reporterId, event?.atlassianId ?? event?.user?.accountId], change.id).catch(() => false);
    const view = receiptView(change.key, full ? await getLedger(change.key).catch(() => []) : [], change.summary, { releasedAt: change.releasedAt });
    const urls = await deepLink(change.projectKey, view.releasedAt);
    const body = receiptAdf({ incidentKey: incident.key, view, timelineUrl: urls.timeline, changeUrl: urls.base ? `${urls.base}/browse/${change.key}` : null, synthetic: incident.synthetic || change.synthetic, full });
    const comment = await jiraApp.post(route`/rest/api/3/issue/${incident.key}/comment`, {
      body,
      // JSM: platform REST comments are public to customers unless marked internal. Harmless on other projects.
      properties: [{ key: 'sd.public.comment', value: { internal: true } }],
    });
    pending = null;
    await writeMarkers(incident.key, withMarker(await readMarkers(incident.key), change.key, { at, linkId: String(linkId), commentId: comment?.id ?? null, full }));
    console.log(`receipt posted on ${incident.key} for ${change.key} (${full ? 'full' : 'minimal'})`);
  } catch (e) {
    console.error('receipt failed', e.message);
    // No comment was posted: drop the marker so linking again retries instead of staying silent forever.
    if (pending) {
      const { incidentKey, changeKey } = pending;
      await readMarkers(incidentKey)
        .then(({ [changeKey]: _drop, ...rest }) => writeMarkers(incidentKey, rest))
        .catch(() => {});
    }
  } finally {
    runAsUser();
  }
}
