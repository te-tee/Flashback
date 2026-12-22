// R30 CI gate: the same lesson rules in Bitbucket Pipelines and GitHub Actions. Pure: no Forge imports, unit-tested in
// test/ci.test.js. The pipeline sends the diff it is about to merge; Flashback answers with what the diff breaks.
//
// What fails a build: only a written lesson the diff itself breaks (a guard such as seat_hold_minutes >= 5 against an
// added line seat_hold_minutes: 3). Both real-data studies (docs/apache-result.md, docs/gitlab-result.md) say history
// alone doesn't predict which change breaks, so history findings are reported, never used to fail a build, unless the
// team asks for strict mode (any open blocker on the issue fails it).
import { headline } from './toolResult.js';

export const MODES = ['lessons', 'strict'];
export const FORMATS = ['json', 'text', 'bitbucket-report', 'bitbucket-annotations', 'github'];
const KEY_RE = /^[A-Z][A-Z0-9_]{0,19}-\d{1,9}$/;
const MAX_BODY = 200000;

/** Validate a CI request body. @returns {{issueKey, diff, mode}} or throws Error with a readable message. */
export function parseCiRequest(body, query = {}) {
  if (typeof body === 'string' && body.length > MAX_BODY) throw new Error(`Request too large (max ${MAX_BODY} characters)`);
  let data;
  try {
    data = typeof body === 'string' ? JSON.parse(body || '{}') : body ?? {};
  } catch {
    throw new Error('Body must be JSON: {"issueKey": "TIX-61", "diff": "<unified diff>"}');
  }
  const issueKey = String(data.issueKey ?? first(query.issueKey) ?? '').trim().toUpperCase();
  if (!KEY_RE.test(issueKey)) throw new Error('issueKey must be a Jira issue key such as TIX-61 (take it from the branch name)');
  const diff = String(data.diff ?? '');
  if (!diff.trim()) throw new Error('diff is empty: send the output of git diff for the branch');
  const mode = String(data.mode ?? first(query.mode) ?? 'lessons');
  if (!MODES.includes(mode)) throw new Error(`mode must be one of ${MODES.join(', ')}`);
  const format = String(first(query.format) ?? data.format ?? 'json');
  if (!FORMATS.includes(format)) throw new Error(`format must be one of ${FORMATS.join(', ')}`);
  const runId = data.runId == null ? null : String(data.runId);
  if (runId !== null && !RUN_ID_RE.test(runId)) throw new Error('runId must be 1 to 64 letters, digits, - or _');
  return { issueKey, diff, mode, format, runId };
}

const RUN_ID_RE = /^[A-Za-z0-9_-]{1,64}$/;

// The web trigger is static so the app stays Runs on Atlassian (dynamic web triggers are not eligible): it can only
// answer with one of these fixed responses. They must match `outputs` in manifest.yml (test/ci.test.js checks that).
// The full result goes onto the issue as the `flashback-ci` property, where the pipeline reads it with a Jira token.
export const CI_PROPERTY = 'flashback-ci';
export const CI_OUTPUTS = [
  { key: 'pass', statusCode: 200, contentType: 'text/plain', body: 'PASS' },
  { key: 'fail', statusCode: 200, contentType: 'text/plain', body: 'FAIL' },
  { key: 'bad-request', statusCode: 400, contentType: 'text/plain', body: 'Bad request. POST JSON {"issueKey": "TIX-61", "diff": "<git diff>", "runId": "<id>"}, with the issue key from the branch name.' },
  { key: 'unauthorized', statusCode: 401, contentType: 'text/plain', body: 'Missing or wrong token. Send it as "Authorization: Bearer <token>".' },
  { key: 'forbidden', statusCode: 403, contentType: 'text/plain', body: 'This token is limited to other projects.' },
  { key: 'not-found', statusCode: 404, contentType: 'text/plain', body: 'The issue was not found, or the app cannot see it.' },
  { key: 'error', statusCode: 500, contentType: 'text/plain', body: 'Flashback could not check this change. The pipeline decides whether to fail open.' },
  { key: 'off', statusCode: 503, contentType: 'text/plain', body: 'The CI gate is off. A Jira admin can turn it on in Jira settings > Apps > Flashback > CI gate.' },
];

const MAX_RECORD = 30000; // Jira entity properties hold up to 32 KB

/** What the gate stores on the issue: every pipeline format at once, so one static call is enough. */
export function ciRecord(r, { runId = null, at = new Date().toISOString() } = {}) {
  const g = githubOutput(r);
  const rec = {
    runId,
    at,
    issueKey: r.issueKey,
    pass: r.pass,
    mode: r.mode,
    verdict: r.verdict,
    text: ciText(r),
    bitbucketReport: bitbucketReport(r),
    bitbucketAnnotations: bitbucketAnnotations(r).slice(0, 100), // Bitbucket takes up to 100 per request
    githubCommands: g.commands.join('\n'),
    githubSummary: g.summary,
  };
  // Oversized: keep the verdict and the first lines; the full detail is on the issue panel anyway
  while (JSON.stringify(rec).length > MAX_RECORD && rec.bitbucketAnnotations.length > 1) rec.bitbucketAnnotations = rec.bitbucketAnnotations.slice(0, Math.ceil(rec.bitbucketAnnotations.length / 2));
  if (JSON.stringify(rec).length > MAX_RECORD) {
    rec.text = rec.text.slice(0, 4000);
    rec.githubCommands = rec.githubCommands.slice(0, 4000);
    rec.githubSummary = rec.githubSummary.slice(0, 4000);
  }
  return rec;
}

const first = (v) => (Array.isArray(v) ? v[0] : v);

/** Added lines of a unified diff with their file and new line number. A plain snippet has no paths. */
export function addedLines(diff) {
  const out = [];
  let path = null;
  let line = 0;
  for (const raw of String(diff ?? '').replace(/\r\n?/g, '\n').split('\n')) {
    if (raw.startsWith('+++ ')) {
      const p = raw.slice(4).trim();
      path = p === '/dev/null' ? null : p.replace(/^b\//, '');
      continue;
    }
    if (raw.startsWith('--- ') || raw.startsWith('diff --git ') || raw.startsWith('index ')) continue;
    const hunk = raw.match(/^@@ -\d+(?:,\d+)? \+(\d+)(?:,\d+)? @@/);
    if (hunk) {
      line = Number(hunk[1]);
      continue;
    }
    if (raw.startsWith('+')) {
      out.push({ path, line, text: raw.slice(1) });
      line++;
    } else if (raw.startsWith('-')) {
      // removed line: the new file's numbering does not move
    } else if (line) {
      line++;
    }
  }
  return out;
}

/** Where in the diff a matched setting line was added (first exact match of the trimmed text). */
function locate(lines, matched) {
  if (!matched) return null;
  const want = matched.trim();
  return lines.find((l) => l.text.trim() === want) ?? lines.find((l) => l.text.includes(want)) ?? null;
}

/**
 * The CI verdict for a diff, from a runCheck result (with the diff as snippet) and the values read from it.
 * @returns plain object; `pass` decides the build.
 */
export function ciReport({ result, diff, mode = 'lessons', issueKey }) {
  if (result.incident) return base(issueKey, true, 'ready', `${issueKey} is an incident, not a change: nothing to check.`, mode);
  if (result.noArea) return base(issueKey, true, 'ready', `${issueKey} has no area (component, area: label or project mapping), so Flashback has no history to check it against.`, mode);
  const lines = addedLines(diff);
  const open = result.findings.filter((f) => !f.acknowledged);
  const broken = open
    .filter((f) => f.checkId === 'lesson-broken')
    .map((f) => {
      const at = f.guard?.at?.path ? f.guard.at : locate(lines, f.guard?.matched);
      return {
        lessonFrom: f.instance,
        rule: f.guard?.text ?? null,
        matchedLine: f.guard?.matched ?? null,
        value: f.guard?.actual ?? null,
        lesson: f.guard?.lesson ?? f.quotes?.[0] ?? null,
        title: f.title,
        fix: f.fix?.label ?? null,
        path: at?.path ?? null,
        line: at?.line ?? null,
      };
    });
  const others = open.filter((f) => f.checkId !== 'lesson-broken');
  const blockers = others.filter((f) => f.level === 'must').map((f) => f.title);
  const reviews = others.filter((f) => f.level !== 'must').map((f) => f.title);
  const pass = mode === 'strict' ? result.verdict !== 'blocked' : broken.length === 0;
  return {
    issueKey,
    pass,
    mode,
    verdict: result.verdict,
    headline: headline(result),
    brokenLessons: broken,
    otherBlockers: blockers,
    toReview: reviews,
    accepted: result.findings.filter((f) => f.acknowledged).map((f) => ({ title: f.title, by: f.acknowledged.byName, reason: f.acknowledged.reason })),
    rules: result.rules ?? null,
  };
}

function base(issueKey, pass, verdict, note, mode) {
  return { issueKey, pass, mode, verdict, headline: note, brokenLessons: [], otherBlockers: [], toReview: [], accepted: [], rules: null };
}

/** One line per fact, for a pipeline log. */
export function ciText(r) {
  const out = [`Flashback ${r.issueKey}: ${r.pass ? 'PASS' : 'FAIL'} (${r.mode === 'strict' ? 'strict: any open blocker fails' : 'fails only on a broken lesson'})`];
  out.push(`Verdict on the issue: ${word(r.verdict)}. ${r.headline}.`);
  for (const b of r.brokenLessons) {
    out.push(`  BROKEN LESSON from ${b.lessonFrom}: ${b.matchedLine ?? b.title} (needs ${b.rule})${b.path ? ` at ${b.path}:${b.line}` : ''}`);
    if (b.lesson) out.push(`    The lesson: "${b.lesson}"`);
  }
  for (const t of r.otherBlockers) out.push(`  Blocker on the issue (not from this diff): ${t}`);
  for (const t of r.toReview) out.push(`  To review: ${t}`);
  for (const a of r.accepted) out.push(`  Accepted risk: ${a.title} (by ${a.by}: "${a.reason}")`);
  return out.join('\n');
}

const word = (v) => ({ blocked: 'Blocked', care: 'Ship with care', ready: 'Ready' })[v] ?? v;

/** Bitbucket Code Insights report (PUT .../commit/{sha}/reports/flashback). Shows on the pull request. */
export function bitbucketReport(r) {
  return {
    title: 'Flashback',
    details: r.pass
      ? `${r.issueKey}: no written lesson is broken by this change. ${r.headline}.`
      : `${r.issueKey}: this change breaks ${r.brokenLessons.length} lesson${r.brokenLessons.length > 1 ? 's' : ''} the team wrote after an incident. ${r.headline}.`,
    report_type: 'BUG',
    reporter: 'Flashback',
    result: r.pass ? 'PASSED' : 'FAILED',
    data: [
      { title: 'Verdict on the issue', type: 'TEXT', value: word(r.verdict) },
      { title: 'Lessons broken by this diff', type: 'NUMBER', value: r.brokenLessons.length },
      { title: 'Other blockers on the issue', type: 'NUMBER', value: r.otherBlockers.length },
      { title: 'Accepted risks', type: 'NUMBER', value: r.accepted.length },
    ],
  };
}

/** Bitbucket Code Insights annotations (POST .../reports/flashback/annotations): one per broken lesson, on its line. */
export function bitbucketAnnotations(r) {
  return r.brokenLessons.map((b, i) => ({
    external_id: `flashback-${r.issueKey}-${b.lessonFrom}-${i}`,
    annotation_type: 'BUG',
    severity: 'HIGH',
    summary: `Breaks the lesson from ${b.lessonFrom}: needs ${b.rule}`.slice(0, 450),
    details: `${b.lesson ? `"${b.lesson}" ` : ''}${b.fix ? `Fix: ${b.fix}.` : ''}`.trim().slice(0, 2000) || undefined,
    ...(b.path ? { path: b.path, line: b.line } : {}),
  }));
}

/** GitHub Actions: workflow commands for inline errors, then a Markdown step summary. */
export function githubOutput(r) {
  const cmds = r.brokenLessons.map((b) => {
    const loc = b.path ? `file=${b.path},line=${b.line},` : '';
    return `::error ${loc}title=Flashback: lesson from ${b.lessonFrom}::${esc(`${b.matchedLine ?? b.title}: needs ${b.rule}. ${b.lesson ?? ''}`)}`;
  });
  const md = [
    `### Flashback ${r.pass ? 'passed' : 'failed'} for ${r.issueKey}`,
    '',
    `**${word(r.verdict)}**: ${r.headline}.`,
    ...(r.brokenLessons.length ? ['', '| Lesson | Rule | Line |', '| --- | --- | --- |', ...r.brokenLessons.map((b) => `| ${b.lessonFrom} | \`${b.rule}\` | ${b.path ? `${b.path}:${b.line}` : '`' + (b.matchedLine ?? '') + '`'} |`)] : []),
    ...(r.otherBlockers.length ? ['', `Blockers on the issue (not from this diff): ${r.otherBlockers.join('; ')}`] : []),
  ].join('\n');
  return { commands: cmds, summary: md };
}

// GitHub workflow command data: %, CR and LF must be escaped
const esc = (s) => String(s).replace(/%/g, '%25').replace(/\r/g, '%0D').replace(/\n/g, '%0A');

/** The body for the requested format. */
export function ciBody(r, format) {
  if (format === 'text') return { type: 'text/plain', body: ciText(r) };
  if (format === 'bitbucket-report') return { type: 'application/json', body: JSON.stringify(bitbucketReport(r)) };
  if (format === 'bitbucket-annotations') return { type: 'application/json', body: JSON.stringify(bitbucketAnnotations(r)) };
  if (format === 'github') {
    const g = githubOutput(r);
    return { type: 'text/plain', body: [...g.commands, '---SUMMARY---', g.summary].join('\n') };
  }
  return { type: 'application/json', body: JSON.stringify(r) };
}
