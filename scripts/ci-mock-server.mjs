import http from 'node:http';
// Local stand-in for the CI gate web trigger and the Jira issue property it writes, on the sandbox's demo world.
// For trying ci/flashback-check.sh offline:
//   TOKEN=fbci_test node scripts/ci-mock-server.mjs
//   FLASHBACK_URL=http://localhost:8787/ FLASHBACK_TOKEN=fbci_test \
//   FLASHBACK_SITE=http://localhost:8787 FLASHBACK_JIRA_EMAIL=me FLASHBACK_JIRA_TOKEN=x sh ci/flashback-check.sh
const R = new URL('..', import.meta.url).pathname.replace(/\/$/, '');
const { createWorld, runCheck } = await import(R + '/ui/sandbox/world.js');
const { parseCiRequest, ciReport, ciRecord, CI_OUTPUTS, CI_PROPERTY } = await import(R + '/src/engine/ci.js');
const { hashToken, tokenFrom, tokenMatches } = await import(R + '/src/ciAuth.js');
const stored = hashToken(process.env.TOKEN);
const properties = new Map(); // issueKey -> saved record, like the Jira entity property

// Same as Forge does for a static web trigger: the function picks an output key, the manifest gives the response
const send = (res, key) => {
  const o = CI_OUTPUTS.find((x) => x.key === key);
  res.writeHead(o.statusCode, { 'Content-Type': o.contentType });
  res.end(o.body);
};

http.createServer((req, res) => {
  let body = '';
  req.on('data', (c) => (body += c));
  req.on('end', () => {
    const url = new URL(req.url, 'http://x');
    const prop = url.pathname.match(new RegExp(`^/rest/api/3/issue/([A-Z0-9_]+-\\d+)/properties/${CI_PROPERTY}$`));
    if (req.method === 'GET' && prop) {
      const value = properties.get(prop[1]);
      res.writeHead(value ? 200 : 404, { 'Content-Type': 'application/json' });
      return res.end(JSON.stringify(value ? { key: CI_PROPERTY, value } : { errorMessages: ['not found'] }));
    }
    if (req.method !== 'POST') return send(res, 'bad-request');
    const headers = Object.fromEntries(Object.entries(req.headers).map(([k, v]) => [k, [v]]));
    if (!tokenMatches(tokenFrom(headers), stored)) return send(res, 'unauthorized');
    let q;
    try {
      q = parseCiRequest(body, {});
    } catch {
      return send(res, 'bad-request');
    }
    const r = ciReport({ result: runCheck(createWorld(), q.issueKey, { snippet: q.diff }), diff: q.diff, mode: q.mode, issueKey: q.issueKey });
    properties.set(q.issueKey, ciRecord(r, { runId: q.runId }));
    send(res, r.pass ? 'pass' : 'fail');
  });
}).listen(8787, () => console.log('up'));
