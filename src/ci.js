import { kvs } from '@forge/kvs';
import { webTrigger } from '@forge/api';
import { runCheck } from './service.js';
import { runAsApp, runAsUser } from './data/http.js';
import { parseCiRequest, ciReport, ciBody } from './engine/ci.js';
import { newToken, hashToken, tokenFrom, tokenMatches } from './ciAuth.js';

// R30 CI gate: a Forge web trigger that Bitbucket Pipelines or GitHub Actions call with the branch's diff.
// Inbound only: the app makes no outside call, so it stays Runs on Atlassian. The pipeline proves itself with a token
// an admin created on the Flashback admin page; only its SHA-256 is stored, in Forge secret storage.
// A web trigger has no user, so reads go asApp, limited to the projects the token was created for. Only the verdict,
// finding titles and the quoted lesson lines leave this function; nothing is written.

const SECRET = 'ci-token-sha256';
const META = 'ci-token-meta';
const PROJECTS_RE = /^[A-Z][A-Z0-9_]{0,19}$/;

const reply = (statusCode, type, body) => ({ statusCode, headers: { 'Content-Type': [type] }, body });
const error = (statusCode, message) => reply(statusCode, 'application/json', JSON.stringify({ error: message }));

export async function ciCheck(request) {
  if (String(request?.method ?? '').toUpperCase() !== 'POST') return error(405, 'Use POST with a JSON body: {"issueKey": "TIX-61", "diff": "..."}');
  const stored = await kvs.getSecret(SECRET);
  if (!stored) return error(503, 'The CI gate is off. A Jira admin can turn it on in Jira settings > Apps > Flashback > CI gate.');
  if (!tokenMatches(tokenFrom(request.headers), stored)) return error(401, 'Missing or wrong token. Send it as "Authorization: Bearer <token>".');
  let req;
  try {
    req = parseCiRequest(request.body, request.queryParameters ?? {});
  } catch (e) {
    return error(400, e.message);
  }
  const meta = (await kvs.get(META)) ?? {};
  const project = req.issueKey.split('-')[0];
  if (meta.projects?.length && !meta.projects.includes(project)) return error(403, `This token is limited to ${meta.projects.join(', ')}.`);
  runAsApp();
  try {
    const result = await runCheck(req.issueKey, { snippet: req.diff });
    const r = ciReport({ result, diff: req.diff, mode: req.mode, issueKey: req.issueKey });
    const out = ciBody(r, req.format);
    // 200 either way: the pipeline script reads `pass` (or the text's PASS/FAIL) and sets its own exit code
    return reply(200, out.type, out.body);
  } catch (e) {
    console.error('ci gate error', e.message);
    return error(e.status === 404 ? 404 : 500, e.status === 404 ? `${req.issueKey} was not found, or the app cannot see it.` : 'Flashback could not check this change. The pipeline decides whether to fail open.');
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
