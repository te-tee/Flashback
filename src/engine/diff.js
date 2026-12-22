// R9 check-diff: what a coding agent's config change or diff sets, read deterministically. Pure.
// The snippet's `key = N` lines are put in front of the issue description, so the one engine (checkChange) sees the
// value the code is about to ship. Nothing else in the issue changes: same area, same lessons, same verdict rules.
import { changeValues } from './guards.js';

export const MAX_SNIPPET = 200000; // as much as the CI gate accepts: a lesson broken late in a big diff still counts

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

/**
 * The code a snippet changes, as hunks: [{ path, lines: [{ kind: 'add'|'del'|'ctx', line, text }] }]. `line` is the
 * new file's line number (null in a plain snippet). A snippet that isn't a diff is all new code.
 */
export function codeHunks(snippet) {
  const lines = String(snippet ?? '').slice(0, MAX_SNIPPET).replace(/\r\n?/g, '\n').split('\n');
  if (!isDiff(lines)) return [{ path: null, lines: lines.map((text) => ({ kind: 'add', line: null, text })) }];
  const out = [];
  let path = null;
  let cur = null;
  let n = null;
  let left = 0; // lines of the open hunk still to come, so "+++ x" inside a hunk is code, not a header
  const open = () => (cur = { path, lines: [] }, out.push(cur), cur);
  for (const l of lines) {
    if (l.startsWith('diff --git ')) left = 0; // a line of code always starts with + - or a space
    if (left <= 0) {
      if (l.startsWith('+++ ')) {
        const p = l.slice(4).trim().replace(/^"|"$/g, '');
        path = p === '/dev/null' ? null : p.replace(/^b\//, '');
        cur = null;
        continue;
      }
      if (/^(--- |diff --git |index )/.test(l)) {
        cur = null;
        continue;
      }
    }
    const h = l.match(/^@@ -\d+(?:,(\d+))? \+(\d+)(?:,(\d+))? @@/);
    if (h) {
      n = Number(h[2]);
      left = Number(h[1] ?? 1) + Number(h[3] ?? 1);
      open();
      continue;
    }
    const kind = l[0] === '+' ? 'add' : l[0] === '-' ? 'del' : l[0] === ' ' ? 'ctx' : null;
    if (!kind) continue;
    (cur ?? open()).lines.push({ kind, line: kind === 'del' ? null : n, text: l.slice(1) });
    left -= kind === 'ctx' ? 2 : 1;
    if (kind !== 'del' && n != null) n++;
  }
  return out;
}

/** The context with the snippet's settings in front of the description (they win over values already written there). */
export function withSnippet(ctx, snippet) {
  const text = snippetText(snippet);
  if (!text.trim() && !codeHunks(snippet).some((h) => h.lines.some((l) => l.text.trim()))) return ctx;
  return { ...ctx, issue: { ...ctx.issue, code: codeHunks(snippet), description: `${text}\n${ctx.issue.description ?? ''}` } };
}
