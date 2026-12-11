// Confluence search (CQL) indexes new pages and their labels a little after they are created, often 30–90 s. Flashback
// finds runbooks and postmortems through that search, so right after a reset the hero would show partial findings, and
// the seeder's own "accepted risks" step would sign acks against an incomplete context. The seeder waits here until
// search returns every page it just wrote. Pure: the seeder does the HTTP and the sleeping.

export const INDEX_MAX_WAIT_MS = 180000; // never block the demo forever: after 3 min, continue and say so in the log

/** CQL that finds exactly the pages the seeder wrote, through the same label search the engine uses. */
export function indexQuery(pageIds, areaLabels) {
  const ids = pageIds.filter((id) => /^\d+$/.test(String(id)));
  const labels = [...new Set(areaLabels)].filter((l) => /^[a-z0-9-]+$/.test(l));
  if (!ids.length || !labels.length) return null;
  return `type = page AND label in (${labels.map((l) => `"${l}"`).join(', ')}) AND id in (${ids.join(', ')})`;
}

/** 'ready' once search sees every page; 'wait' while it doesn't; 'give-up' after INDEX_MAX_WAIT_MS. */
export function indexDecision({ found, expected, since, now }) {
  if (found >= expected) return 'ready';
  return now - since >= INDEX_MAX_WAIT_MS ? 'give-up' : 'wait';
}
