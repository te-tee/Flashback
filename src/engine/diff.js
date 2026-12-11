// R9 check-diff: what a coding agent's config change or diff sets, read deterministically. Pure.
// The snippet's `key = N` lines are put in front of the issue description, so the one engine (checkChange) sees the
// value the code is about to ship. Nothing else in the issue changes: same area, same lessons, same verdict rules.
import { changeValues } from './guards.js';

export const MAX_SNIPPET = 20000;

/** A unified diff: headers, hunks, or every non-empty line starts with + / - / space. */
function isDiff(lines) {
  if (lines.some((l) => /^(@@ |\+\+\+ |--- |diff --git )/.test(l))) return true;
  const body = lines.filter((l) => l.trim());
  return body.length > 0 && body.every((l) => /^[+\- ]/.test(l)) && body.some((l) => /^[+-]/.test(l));
}

/**
 * The lines of a snippet that describe what will ship: for a diff only added lines (removed and context lines are
 * the old state), otherwise every line.
 * @returns {string} plain text, one setting per line
 */
export function snippetText(snippet) {
  const raw = String(snippet ?? '').slice(0, MAX_SNIPPET).replace(/\r\n?/g, '\n');
  const lines = raw.split('\n');
  if (!isDiff(lines)) return lines.join('\n');
  return lines
    .filter((l) => l.startsWith('+') && !l.startsWith('+++'))
    .map((l) => l.slice(1))
    .join('\n');
}

/** `key = N` values the snippet sets, with the line each came from (same reader as the issue description). */
export const snippetValues = (snippet) => changeValues(snippetText(snippet));

/** The context with the snippet's settings in front of the description (they win over values already written there). */
export function withSnippet(ctx, snippet) {
  const text = snippetText(snippet);
  if (!text.trim()) return ctx;
  return { ...ctx, issue: { ...ctx.issue, description: `${text}\n${ctx.issue.description ?? ''}` } };
}
