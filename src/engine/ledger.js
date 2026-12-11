// Pure helpers for the risk ledger stored as a Jira issue property (max 32 KB per value).

export const LEDGER_PROP = 'flashback.ledger';
export const ACKS_PROP = 'flashback.acks';
const MAX_BYTES = 30000; // headroom under Jira's 32768-byte limit
const MAX_ENTRIES = 60;
// TextEncoder, not Node's Buffer: the engine also runs in the browser (judge sandbox), where Buffer doesn't exist
const utf8 = new TextEncoder();
const byteLength = (s) => utf8.encode(s).length;

/** Append an entry, newest last; drop the oldest if the document would get too big. lastTs (epoch ms) is indexed for JQL. */
export function appendEntry(doc, entry) {
  let entries = [...(doc?.entries ?? []), entry].slice(-MAX_ENTRIES);
  while (entries.length > 1 && byteLength(JSON.stringify({ entries })) > MAX_BYTES) entries = entries.slice(1);
  return { lastAt: entry.at, lastTs: Date.parse(entry.at), dropped: (doc?.dropped ?? 0) + (doc?.entries?.length ?? 0) + 1 - entries.length, entries };
}

/** Newest first, each tagged with its issue. */
export const ledgerEntries = (issueKey, doc) => (doc?.entries ?? []).map((e) => ({ issueKey, ...e })).sort((a, b) => (a.at < b.at ? 1 : -1));

/** A one-click fix done less than this long ago isn't offered again (a ping twice in a minute is spam). */
export const FIX_COOLDOWN_MS = 24 * 3600 * 1000;

/**
 * The latest fix recorded per finding, so a card can say "Pinged Robin · 11 Dec" instead of offering the same button.
 * Tampered entries don't count.
 * @param entries ledger entries (any order) @returns {Map<findingId, {at, byName, detail}>}
 */
export function lastFixes(entries = []) {
  const out = new Map();
  for (const e of entries) {
    if (e?.kind !== 'fix' || !e.findingId || e.integrity === 'tampered') continue;
    const prev = out.get(e.findingId);
    if (!prev || e.at > prev.at) out.set(e.findingId, { at: e.at, byName: e.byName ?? null, detail: e.detail ?? null });
  }
  return out;
}

/** Findings with `lastFix` attached, and `fixCooling` while a fix that doesn't clear the finding (a ping) is recent. */
export function withLastFixes(findings, entries, now = Date.now()) {
  const last = lastFixes(entries);
  return findings.map((f) => {
    const l = last.get(f.id);
    if (!l) return f;
    const cooling = f.fix?.clears === false && now - Date.parse(l.at) < FIX_COOLDOWN_MS;
    return { ...f, lastFix: l, ...(cooling ? { fixCooling: true } : {}) };
  });
}
