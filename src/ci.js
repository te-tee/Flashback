import { kvs } from '@forge/kvs';
import { webTrigger } from '@forge/api';
import { runCheck } from './service.js';
import { runAsApp, runAsUser, jiraApp, route } from './data/http.js';
import { parseCiRequest, ciReport, ciRecord, CI_PROPERTY } from './engine/ci.js';
import { newToken, hashToken, tokenFrom, tokenMatches } from './ciAuth.js';

// R30 CI gate: a Forge web trigger that Bitbucket Pipelines or GitHub Actions call with the branch's diff.
// Inbound only, and a *static* web trigger: the response is one of the fixed outputs in manifest.yml (CI_OUTPUTS), so
// the app stays Runs on Atlassian (dynamic web triggers are not eligible). The full result (report, line annotations,
// log text) is written onto the issue as the `flashback-ci` property; the pipeline reads it back with a Jira token.
// The pipeline proves itself with a token an admin created on the Flashback admin page; only its SHA-256 is stored.
// A web trigger has no user, so reads go asApp, limited to the projects the token was created for.

const SECRET = 'ci-token-sha256';
const META = 'ci-token-meta';
const PROJECTS_RE = /^[A-Z][A-Z0-9_]{0,19}$/;

const out = (outputKey) => ({ outputKey });

export async function ciCheck(request) {
  if (String(request?.method ?? '').toUpperCase() !== 'POST') return out('bad-request');
  const stored = await kvs.getSecret(SECRET);
  if (!stored) return out('off');
  if (!tokenMatches(tokenFrom(request.headers), stored)) return out('unauthorized');
  let req;
  try {
    req = parseCiRequest(request.body, request.queryParameters ?? {});
  } catch {
    return out('bad-request');
  }
  const meta = (await kvs.get(META)) ?? {};
  const project = req.issueKey.split('-')[0];
  if (meta.projects?.length && !meta.projects.includes(project)) return out('forbidden');
  runAsApp();
  try {
    const result = await runCheck(req.issueKey, { snippet: req.diff });
    const r = ciReport({ result, diff: req.diff, mode: req.mode, issueKey: req.issueKey });
    try {
      await jiraApp.put(route`/rest/api/3/issue/${req.issueKey}/properties/${CI_PROPERTY}`, ciRecord(r, { runId: req.runId }));
    } catch (e) {
      // The verdict still stands; the pipeline just prints less
      console.error('ci gate: could not save the result on the issue', e.message);
    }
    return out(r.pass ? 'pass' : 'fail');
  } catch (e) {
    console.error('ci gate error', e.message);
    return out(e.status === 404 ? 'not-found' : 'error');
  } finally {
    runAsUser();
  }
}

/** Admin page: is the gate on, since when, for which projects, and where to send requests. */
export async function ciStatus() {
  const [stored, meta] = await Promise.all([kvs.getSecret(SECRET), kvs.get(META)]);
  return { on: !!stored, createdAt: meta?.createdAt ?? null, projects: meta?.projects ?? [], url: stored ? await webTrigger.getUrl('ci-check') : null };
}

/** Admin page: a new token (shown once, replaces any earlier one). */
export async function ciCreateToken(projects, accountId) {
  const list = (Array.isArray(projects) ? projects : String(projects ?? '').split(/[\s,]+/)).map((p) => String(p).trim().toUpperCase()).filter(Boolean);
  for (const p of list) if (!PROJECTS_RE.test(p)) throw new Error(`Not a project key: ${p}`);
  const token = newToken();
  await kvs.setSecret(SECRET, hashToken(token));
  await kvs.set(META, { createdAt: new Date().toISOString(), createdBy: accountId ?? null, projects: [...new Set(list)].slice(0, 50) });
  return { token, url: await webTrigger.getUrl('ci-check'), projects: list };
}

/** Admin page: turn the gate off. */
export async function ciRevoke() {
  await kvs.deleteSecret(SECRET);
  await kvs.delete(META);
  return { on: false };
}
