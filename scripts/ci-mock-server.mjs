import http from 'node:http';
// Local stand-in for the CI gate web trigger, on the sandbox's demo world. For trying ci/flashback-check.sh offline:
//   TOKEN=fbci_test node scripts/ci-mock-server.mjs   then FLASHBACK_URL=http://localhost:8787/ FLASHBACK_TOKEN=fbci_test sh ci/flashback-check.sh
const R = new URL('..', import.meta.url).pathname.replace(/\/$/, '');
const { createWorld, runCheck } = await import(R + '/ui/sandbox/world.js');
const { parseCiRequest, ciReport, ciBody } = await import(R + '/src/engine/ci.js');
const { hashToken, tokenFrom, tokenMatches } = await import(R + '/src/ciAuth.js');
const stored = hashToken(process.env.TOKEN);
http.createServer((req, res) => {
  let body = ''; req.on('data', (c) => (body += c)); req.on('end', () => {
    const url = new URL(req.url, 'http://x');
    const headers = Object.fromEntries(Object.entries(req.headers).map(([k, v]) => [k, [v]]));
    if (!tokenMatches(tokenFrom(headers), stored)) { res.writeHead(401); return res.end('{"error":"bad token"}'); }
    try {
      const q = parseCiRequest(body, { format: [url.searchParams.get('format') ?? 'json'] });
      const world = createWorld();
      const r = ciReport({ result: runCheck(world, q.issueKey, { snippet: q.diff }), diff: q.diff, mode: q.mode, issueKey: q.issueKey });
      const out = ciBody(r, q.format); res.writeHead(200, { 'Content-Type': out.type }); res.end(out.body);
    } catch (e) { res.writeHead(400); res.end(JSON.stringify({ error: e.message })); }
  });
}).listen(8787, () => console.log('up'));
