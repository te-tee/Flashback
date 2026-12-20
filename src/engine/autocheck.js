// R29: which Jira events should re-check a change in the background, so the searchable verdict (flashbackVerdict) and
// the side-panel lozenge are right in boards and filters before anyone opens the issue. Pure, unit-tested.

const KEY_RE = /^[A-Z][A-Z0-9_]{0,19}-\d{1,9}$/;
// fields whose change can change the verdict (assignee: owner check; links: dependencies, causes)
const RELEVANT = new Set(['summary', 'description', 'component', 'components', 'labels', 'assignee', 'link', 'issuelinks', 'status', 'resolution']);

/** @returns issue key to check, or null. */
export function autoCheckKey(event) {
  const issue = event?.issue;
  const key = issue?.key;
  if (!KEY_RE.test(String(key ?? ''))) return null;
  const f = issue.fields ?? {};
  const labels = (f.labels ?? []).map((l) => String(l).toLowerCase());
  const type = String(f.issuetype?.name ?? '').toLowerCase();
  if (labels.includes('incident') || type.includes('incident')) return null; // incidents aren't changes
  if (String(event.eventType ?? '').endsWith(':created:issue')) return key;
  const items = event.changelog?.items ?? [];
  return items.some((i) => RELEVANT.has(String(i.field ?? i.fieldId ?? '').toLowerCase())) ? key : null;
}
