// R17 evidence words: every finding says how it matched this change, and the map says what the viewer can't open.
// Pure. The same words reach the panel, the sandbox and Rovo/MCP.

export const MATCH = {
  guard: 'exact guard', // the change sets a value a lesson's guard (or touches list) names
  setting: 'same setting', // the change sets a key a lesson lists under touches (no guard on it)
  cause: 'cause link', // an incident is linked as caused by this change
  link: 'issue link', // a link on the change itself (blocked by / depends on)
  owner: 'component lead', // the area's component lead
};

/** How the area matched: component, "area:" label, or the project → area mapping (weakest). */
export function areaMatch(area) {
  if (area?.source === 'label') return 'same area label';
  if (area?.source === 'mapping') return 'same project';
  return 'same component';
}

/** Map legend line for incidents in the area the viewer can't open. Count only: no keys, no text. */
export function hiddenText(n) {
  if (!(n > 0)) return '';
  return `${n} more incident${n === 1 ? '' : 's'} in this area you can't open`;
}

/** Incidents the app can see in the area but the viewer can't: a count from two key lists, nothing else. */
export function hiddenCount(appKeys = [], userKeys = []) {
  const seen = new Set(userKeys);
  return new Set(appKeys.filter((k) => !seen.has(k))).size;
}
