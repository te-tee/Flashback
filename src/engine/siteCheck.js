// R45 Site check: one button on the admin page that proves the install works, check by check, in about a minute, the
// way a judge would test it by hand. Each check runs as its own resolver call (each fits Forge's time limit), and this
// file decides pass / warn / fail from what the probe saw, so the wording is pinned by test/siteCheck.test.js.
// Pure: no Forge imports.

export const SITE_CHECKS = [
  { id: 'demo', name: 'Demo scenario loaded', why: 'The judge path starts on the demo change.' },
  { id: 'verdict', name: 'The demo change is Blocked by a written lesson', why: 'The core check: a lesson with a guard stops a change.' },
  { id: 'pages', name: 'Postmortems and runbooks found in Confluence', why: 'Lessons come from the pages the team wrote.' },
  { id: 'signing', name: 'Decision records are signed', why: 'An edit made outside Flashback must show.' },
  { id: 'search', name: 'Verdict searchable in JQL', why: 'flashbackVerdict = blocked works in filters and boards.' },
  { id: 'replay', name: 'Release Radar replays the history', why: 'The proof that warnings came before incidents.' },
  { id: 'signoff', name: 'Release sign-off holds the release', why: 'One page for the change board.' },
  { id: 'change-request', name: 'Change request shows its work items', why: 'Flashback beside JSM’s own risk score.' },
  { id: 'ai', name: 'AI drafting through Forge LLMs', why: 'Optional: lessons drafted from the facts.' },
  { id: 'ci', name: 'CI gate for pipelines', why: 'Optional: the lesson on the exact line of a pull request.' },
];

const row = (id, status, detail) => ({ id, name: SITE_CHECKS.find((c) => c.id === id)?.name ?? id, status, detail });

/** Decide one check from what its probe saw. `seen` is the probe's plain data; `error` a thrown message. */
export function judge(id, seen = {}, error = null) {
  if (error) return row(id, 'fail', `Could not run: ${String(error).slice(0, 160)}`);
  switch (id) {
    case 'demo':
      return seen.done && seen.heroKey ? row(id, 'pass', `${seen.heroKey} and its history are ready.`) : row(id, 'fail', 'Load the demo scenario below, then run the check again.');
    case 'verdict': {
      if (seen.verdict === 'blocked' && seen.lessonBroken) return row(id, 'pass', `${seen.key} is Blocked: ${seen.headline}.`);
      if (seen.shipped) return row(id, 'warn', `${seen.key} is already released. Reset the demo to start the story from Blocked.`);
      if (seen.verdict) return row(id, 'warn', `${seen.key} reads ${seen.verdict} (fixed or accepted already?). Reset the demo to start from Blocked.`);
      return row(id, 'fail', 'No verdict came back.');
    }
    case 'pages':
      return seen.postmortems > 0 ? row(id, 'pass', `${seen.postmortems} postmortem${seen.postmortems === 1 ? '' : 's'} and ${seen.runbooks} runbook${seen.runbooks === 1 ? '' : 's'} around ${seen.area}.`) : row(id, 'fail', 'Confluence search returned no postmortem yet. Search can lag a few minutes after loading the demo.');
    case 'signing':
      if (!seen.keySet) return row(id, 'warn', 'FLASHBACK_LEDGER_KEY is not set, so records are kept but not signed. See the README, Run it.');
      return seen.tampered ? row(id, 'fail', `${seen.tampered} record${seen.tampered === 1 ? '' : 's'} changed outside Flashback.`) : row(id, 'pass', `Signing is on; ${seen.entries} record${seen.entries === 1 ? '' : 's'} on ${seen.key} verify.`);
    case 'search':
      return seen.found ? row(id, 'pass', `flashbackVerdict = ${seen.verdict} finds ${seen.key}.`) : row(id, 'warn', 'Jira hasn’t indexed the verdict yet. It is written when the panel opens; try again in a minute.');
    case 'replay':
      return seen.total ? row(id, 'pass', `Warned before ${seen.caught} of ${seen.total} incidents a release caused.`) : row(id, 'fail', 'No incident is linked to the change that caused it, so there is nothing to replay.');
    case 'signoff':
      return seen.decision ? row(id, seen.decision === 'hold' ? 'pass' : 'warn', firstSentence(seen.reason) || (seen.decision === 'hold' ? 'Hold.' : seen.decision === 'go' ? 'Go.' : 'Go with risks.')) : row(id, 'fail', 'No sign-off came back.');
    case 'change-request':
      if (!seen.key) return row(id, 'skip', 'No demo change request on this site (its incidents project has no change type). Optional.');
      return seen.items ? row(id, 'pass', `${seen.key} lists ${seen.items} work item${seen.items === 1 ? '' : 's'}. ${firstSentence(seen.headline)}`.trim()) : row(id, 'warn', `${seen.key} has no linked work items yet.`);
    case 'ai':
      return seen.available ? row(id, 'pass', `Forge LLMs ready (${seen.model}).`) : row(id, 'skip', 'Forge LLMs aren’t available on this site. Everything else works without them.');
    case 'ci':
      return seen.on ? row(id, 'pass', `Token set for ${seen.projects?.length ? seen.projects.join(', ') : 'all projects'}.`) : row(id, 'skip', 'No CI token yet. Create one in CI gate above to try it on a pull request.');
    default:
      return row(id, 'fail', 'Unknown check.');
  }
}

/** "Hold: 2 of 4 changes are blocked. TIX-61: …" → "Hold: 2 of 4 changes are blocked." so a row reads in one glance. */
function firstSentence(text) {
  const t = String(text ?? '').trim();
  const m = t.match(/^.*?[.!?](?=\s|$)/);
  return m ? m[0] : t;
}

/** The summary line: "9 of 10 passed" plus what needs a look. Skipped (optional) checks don't count against it. */
export function summarise(rows) {
  const counted = rows.filter((r) => r.status !== 'skip');
  const passed = counted.filter((r) => r.status === 'pass').length;
  const bad = rows.filter((r) => r.status === 'fail');
  const warn = rows.filter((r) => r.status === 'warn');
  return {
    passed,
    of: counted.length,
    ok: !bad.length,
    line: `${passed} of ${counted.length} passed${bad.length ? `, ${bad.length} failed` : ''}${warn.length ? `, ${warn.length} to look at` : ''}${rows.length > counted.length ? ` (${rows.length - counted.length} optional skipped)` : ''}.`,
  };
}
