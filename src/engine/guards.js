// R8 lesson guards. Pure. A lesson line may end with one deterministic guard and a touches list:
//   "Re-check the hold is still unpaid before the seat goes back on sale — guard: seat_hold_minutes >= 5 — touches: seat_hold_minutes"
// Four guard types:
//   key <op> N [unit]        op: >= <= = != (also ≥ ≤ ≠ ==)
//   needs subtask /regex/    the change must have a subtask whose summary matches
//   needs label X            the change must carry label X
//   code "a" needs "b" [in path/]   added code that uses a must have b beside it (same hunk of the diff)
//   code never "a" [in path/]       added code must not contain a
// The change side is read only from deterministic text: `key = N` / `key: N` lines in the description (rules decide,
// no AI extraction from prose). The matched line is echoed back in the finding so the claim is checkable.

const SUFFIX = /\s*[—–]\s*(guard|touches)\s*:\s*/gi;
const KEY = '[a-z][a-z0-9_.]*';
const OPS = { '>=': '>=', '≥': '>=', '<=': '<=', '≤': '<=', '=': '=', '==': '=', '!=': '!=', '≠': '!=' };
const OP_TEXT = { '>=': '≥', '<=': '≤', '=': '=', '!=': '≠' };
const UNIT = { ms: 0.001, s: 1, sec: 1, secs: 1, second: 1, seconds: 1, m: 60, min: 60, mins: 60, minute: 60, minutes: 60, h: 3600, hr: 3600, hrs: 3600, hour: 3600, hours: 3600, '%': 1 };
const unitOf = (u) => (u ? u.toLowerCase() : null);

// Code guards are plain text, never a pattern: a person can read them, and no lesson can hang the check.
const Q = '"([^"]{2,80})"';
const IN = '(?:\\s+in\\s+([\\w./-]{1,80}))?';
const CODE_NEEDS = new RegExp(`^code\\s+${Q}\\s+needs\\s+${Q}${IN}$`, 'i');
const CODE_NEVER = new RegExp(`^code\\s+never\\s+${Q}${IN}$`, 'i');

/** Parse one guard expression; null if it isn't one of the types above. */
export function parseGuard(expr) {
  const s = String(expr ?? '').trim().replace(/[“”]/g, '"');
  const needs = s.match(CODE_NEEDS);
  if (needs && needs[1].trim() && needs[2].trim()) return { type: 'code', uses: needs[1].trim(), needs: needs[2].trim(), path: needs[3] ?? null };
  const never = s.match(CODE_NEVER);
  if (never && never[1].trim()) return { type: 'code', never: never[1].trim(), path: never[2] ?? null };
  let m = s.match(new RegExp(`^(${KEY})\\s*(>=|<=|!=|==|=|≥|≤|≠)\\s*(-?\\d+(?:\\.\\d+)?)\\s*([a-z%]+)?$`, 'i'));
  if (m) {
    const unit = unitOf(m[4]);
    if (unit && !(unit in UNIT)) return null;
    return { type: 'value', key: m[1].toLowerCase(), op: OPS[m[2]], n: +m[3], unit };
  }
  m = s.match(/^needs\s+subtask\s+\/(.+)\/([i]?)$/i);
  if (m) {
    try {
      return { type: 'subtask', pattern: m[1], re: new RegExp(m[1], 'i') };
    } catch {
      return null;
    }
  }
  m = s.match(/^needs\s+label\s+([\w.:-]+)$/i);
  if (m) return { type: 'label', label: m[1].toLowerCase() };
  return null;
}

/** A guard as people read it: "seat_hold_minutes ≥ 5", "a subtask matching /load.?test/", "label pci-reviewed". */
export function guardText(g) {
  if (!g) return '';
  if (g.type === 'value') return `${g.key} ${OP_TEXT[g.op]} ${g.n}${g.unit ? ` ${g.unit}` : ''}`;
  if (g.type === 'code') return `${g.never ? `no "${g.never}"` : `"${g.needs}" with every "${g.uses}"`}${g.path ? ` in ${g.path}` : ''}`;
  if (g.type === 'subtask') return `a subtask matching /${g.pattern}/`;
  return `label ${g.label}`;
}

/**
 * Split a lesson line into its text and its optional guard / touches.
 * @returns {{ text, guard: object|null, touches: string[], guardError: string|null }}
 */
export function parseLessonLine(line) {
  const raw = String(line ?? '');
  const parts = raw.split(SUFFIX);
  const out = { text: parts[0].trim(), guard: null, touches: [], guardError: null };
  for (let i = 1; i < parts.length; i += 2) {
    const kind = parts[i].toLowerCase();
    const body = (parts[i + 1] ?? '').trim();
    if (kind === 'guard') {
      out.guard = parseGuard(body);
      if (!out.guard) out.guardError = `Not a guard Flashback can check: "${body}". Use "key >= N", code "text" needs "other text", code never "text", "needs subtask /text/" or "needs label X".`;
    } else {
      out.touches = [...new Set(body.split(/[,\s]+/).map((k) => k.trim().toLowerCase()).filter((k) => new RegExp(`^${KEY}$`, 'i').test(k)))];
    }
  }
  return out;
}

const codeSource = (g) => `code ${g.never ? `never "${g.never}"` : `"${g.uses}" needs "${g.needs}"`}${g.path ? ` in ${g.path}` : ''}`;

/** Write a lesson line back from its parts (the "Write the lessons" flow and Rovo save-lessons use this). */
export function lessonLine({ text, guard, touches }) {
  const g = typeof guard === 'string' ? guard.trim() : guard?.type === 'code' ? codeSource(guard) : guardText(guard);
  const t = (touches ?? []).filter(Boolean);
  return [String(text ?? '').trim(), g ? `guard: ${g}` : null, t.length ? `touches: ${t.join(', ')}` : null].filter(Boolean).join(' — ');
}

/**
 * `key = N` / `key: N` values in a change's text (also JSON `"key": N`, env `KEY=N`). Comment lines are ignored.
 * @returns {Map<string, {n, unit, line}>} first value per key (lower-cased key)
 */
export function changeValues(text) {
  const out = new Map();
  for (const line of String(text ?? '').split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || /^(#|\/\/|;|--\s)/.test(trimmed)) continue; // comments: # // ; -- (yaml/sh, js, ini, sql)
    // optional closing quote after the key covers JSON ("key": 3); a value may be quoted too ("3")
    const re = new RegExp(`(?:^|[\\s(\`'"{,])(${KEY})["'\`]?\\s*[:=]\\s*["']?(-?\\d+(?:\\.\\d+)?)\\s*([a-z%]+)?["']?(?![\\w.])`, 'gi');
    for (const m of trimmed.matchAll(re)) {
      const key = m[1].toLowerCase();
      // a key needs an underscore or dot: "Priority: 2" or "Step 3: 4" is prose, not config
      if (!/[_.]/.test(key) || out.has(key)) continue;
      const unit = unitOf(m[3]);
      out.set(key, { n: +m[2], unit: unit && unit in UNIT ? unit : null, line: trimmed });
    }
  }
  return out;
}

const compare = (a, op, b) => (op === '>=' ? a >= b : op === '<=' ? a <= b : op === '=' ? a === b : a !== b);

const COMMENT = /^\s*(#|\/\/|\/\*|\*|--\s|<!--)/;
// how a comment starts at the end of a line of code, by file type; an unknown type is read as either # or //
const HASH = /\.(py|pyi|rb|sh|bash|zsh|ya?ml|toml|tf|hcl|cfg|conf|ini|properties|env|pl|r|jl|ex|exs|cr|nix|mk|cmake)$|(^|\/)(Dockerfile|Makefile|Gemfile|Rakefile)$/i;
const SLASH = /\.(m?[jt]sx?|cjs|java|kts?|go|c|cc|cpp|cxx|h|hpp|cs|rs|swift|scala|dart|groovy|gradle|s[ac]ss|less|proto|vue|svelte|jsonc)$/i;
const DASH = /\.(sql|lua|hs|elm)$/i;
const markersFor = (path) => (HASH.test(path ?? '') ? ['#'] : SLASH.test(path ?? '') ? ['//', '/*'] : DASH.test(path ?? '') ? ['--'] : /\.php$/i.test(path ?? '') ? ['#', '//', '/*'] : ['#', '//', '/*']);

/**
 * A line of code without the comments in it, so `release_seat(x)  # TODO is_unpaid` doesn't pass for a check that isn't
 * there. Text inside quotes is left alone ("http://…" is not a comment), and a # or // only starts one after a space.
 */
export function withoutComments(text, path = null) {
  const marks = markersFor(path);
  let out = '';
  let quote = null;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quote) {
      out += c;
      if (c === '\\') out += text[++i] ?? '';
      else if (c === quote) quote = null;
      continue;
    }
    const m = marks.find((x) => text.startsWith(x, i));
    if (m === '/*') {
      const end = text.indexOf('*/', i + 2);
      if (end < 0) break;
      out += ' ';
      i = end + 1;
      continue;
    }
    // "a#b" is not a comment in a shell or YAML; "x);// y" is one in JavaScript, and "http://" outside quotes is not
    if (m && (/^$|[\s;)}\]]$/.test(out) || (m === '#' && /\.pyi?$/i.test(path ?? '')))) break;
    if (c === '"' || c === "'" || c === '`') quote = c;
    out += c;
  }
  return out;
}
const PROSE = /\.(md|mdx|txt|rst|adoc)$/i;
const squash = (s) => String(s).toLowerCase().replace(/\s+/g, ' ');
const startsWord = (s, t) => {
  for (let i = s.indexOf(t); i >= 0; i = s.indexOf(t, i + 1)) if (!/\w/.test(t[0]) || !/\w/.test(s[i - 1] ?? ' ')) return true;
  return false;
};
const inPath = (path, want) => !want || (path != null && `/${path}`.includes(`/${want.replace(/^\.?\//, '')}`));

/**
 * A code guard against the hunks of a diff. Without a diff (the Jira issue alone) there is no code to check: it doesn't
 * apply. "Beside it" means the same hunk: what a reviewer sees together. Comments (whole lines and the end of a line)
 * and documentation never count.
 */
function evalCode(g, code) {
  let applies = false;
  for (const h of code ?? []) {
    if ((h.path && PROSE.test(h.path)) || !inPath(h.path, g.path)) continue;
    const lines = h.lines.filter((l) => !COMMENT.test(l.text)).map((l) => ({ ...l, s: squash(withoutComments(l.text, h.path)) }));
    const has = (l, t) => l.s.includes(squash(t)); // the safeguard: any form of it counts ("timeout" in "read_timeout")
    const uses = (l, t) => startsWord(l.s, squash(t)); // the risky code: "requests.get(" is not "pull_requests.get("
    if (g.never) {
      const bad = lines.find((l) => l.kind === 'add' && uses(l, g.never));
      if (bad) return { applies: true, broken: true, matched: bad.text.trim(), at: { path: h.path, line: bad.line } };
      continue;
    }
    // the change adds the call, or takes the safeguard away from a call that stays
    const removed = lines.some((l) => l.kind === 'del' && has(l, g.needs));
    const use = lines.find((l) => l.kind === 'add' && uses(l, g.uses)) ?? (removed ? lines.find((l) => l.kind === 'ctx' && uses(l, g.uses)) : null);
    if (!use) continue;
    applies = true;
    if (!lines.some((l) => l.kind !== 'del' && has(l, g.needs))) return { applies: true, broken: true, matched: use.text.trim(), at: { path: h.path, line: use.line } };
  }
  return { applies, broken: false };
}

/**
 * Check one guard against a change.
 * @param change { values: Map from changeValues, subtasks: string[], labels: string[], code: hunks from diff.js }
 * @returns {{ applies: boolean, broken: boolean, matched?: string, actual?: string }}
 *   applies = the change is in the guard's scope (it sets the key; subtask/label guards always apply)
 */
export function evalGuard(g, change) {
  if (!g) return { applies: false, broken: false };
  if (g.type === 'code') return evalCode(g, change.code);
  if (g.type === 'value') {
    // a diff can set the same key in several files: every added line counts, not only the first
    for (const h of change.code ?? []) {
      for (const l of h.lines) {
        if (l.kind !== 'add') continue;
        const values = changeValues(l.text);
        if (!values.has(g.key)) continue;
        const r = evalGuard(g, { values });
        if (r.applies && r.broken) return { ...r, at: { path: h.path, line: l.line } };
      }
    }
    const v = change.values?.get(g.key);
    if (!v) return { applies: false, broken: false };
    // "3m" only counts when the guard names a unit too; a bare number takes the guard's unit
    if (v.unit && !g.unit) return { applies: false, broken: false };
    const scale = UNIT[v.unit ?? g.unit] ?? 1; // both sides in the same base unit (seconds) when units are involved
    const a = v.n * scale;
    const b = g.n * (UNIT[g.unit] ?? 1);
    const actual = `${v.n}${v.unit ? ` ${v.unit}` : g.unit ? ` ${g.unit}` : ''}`;
    return { applies: true, broken: !compare(a, g.op, b), matched: v.line, actual };
  }
  if (g.type === 'subtask') {
    const hit = (change.subtasks ?? []).find((s) => g.re.test(s));
    return { applies: true, broken: !hit, ...(hit ? { matched: hit } : {}) };
  }
  const has = (change.labels ?? []).map((l) => l.toLowerCase()).includes(g.label);
  return { applies: true, broken: !has };
}

/**
 * The value that keeps a value guard (>= N / <= N / = N → N); null when there is no single right value (!=) or the
 * change wrote a unit (we only rewrite bare numbers, never guess a conversion).
 */
export function keepingValue(g, v) {
  if (g?.type !== 'value' || !v || v.unit || g.op === '!=') return null;
  return g.n;
}

/** Replace the first `key = N` / `key: N` in plain text with the new number, keeping the separator. */
export function replaceValue(text, key, n) {
  const re = new RegExp(`((?:^|[\\s(\`'"])${key.replace(/[.]/g, '\\.')}\\s*[:=]\\s*)-?\\d+(?:\\.\\d+)?`, 'i');
  return re.test(text) ? text.replace(re, `$1${n}`) : null;
}

// ---- R17 dry-run: what a guard would have done to past changes -----------------------------------------------------

/**
 * Run one lesson line's guard over past shipped changes in the area, before it is saved.
 * Scope matches the live check (checks.js brokenLessons): a value guard binds changes that set its key; subtask/label
 * guards bind only changes that set one of the lesson's `touches` keys.
 * Held out: a change whose only incident is the lesson's own source incident. The guard was written from that incident,
 * so counting it would score the guard on the answer it was copied from.
 * @param changes   [{ key, summary, description, subtasks[], labels[] }]  shipped changes in the area
 * @param incidents [{ key, causedBy[] }]  incidents in the area with their cause links
 * @returns {{ guard, checked, flagged[{ key, summary, matched, caused[] }], caught, heldOut[] } | null}  null without a guard
 */
export function guardDryRun(line, { changes = [], incidents = [], sourceIncident = null } = {}) {
  const p = parseLessonLine(line);
  if (!p.guard) return null;
  if (p.guard.type === 'code') return { guard: guardText(p.guard), code: true, checked: 0, flagged: [], caught: 0, heldOut: [] };
  const causes = new Map();
  for (const i of incidents) for (const k of i.causedBy ?? []) causes.set(k, [...(causes.get(k) ?? []), i.key]);
  const seen = new Set();
  const flagged = [];
  const heldOut = [];
  let checked = 0;
  for (const c of changes) {
    if (!c?.key || seen.has(c.key)) continue;
    seen.add(c.key);
    const caused = [...new Set(causes.get(c.key) ?? [])];
    const others = caused.filter((k) => k !== sourceIncident);
    if (caused.length && !others.length) {
      heldOut.push(c.key);
      continue;
    }
    checked++;
    const view = { values: changeValues(`${c.summary ?? ''}\n${c.description ?? ''}`), subtasks: c.subtasks ?? [], labels: c.labels ?? [] };
    if (p.guard.type !== 'value' && !p.touches.some((k) => view.values.has(k))) continue;
    const r = evalGuard(p.guard, view);
    if (r.applies && r.broken) flagged.push({ key: c.key, summary: c.summary ?? null, matched: r.matched ?? null, caused: others });
  }
  return { guard: guardText(p.guard), checked, flagged, caught: flagged.filter((f) => f.caused.length).length, heldOut };
}

/** The dry-run as one sentence (panel, sandbox, Rovo/MCP say the same). */
export function dryRunText(r, { area = 'this area', sourceIncident = null } = {}) {
  if (!r) return '';
  if (r.code) return 'This rule reads code, so it runs on every pull request and coding-agent check from now on. Past changes in Jira hold no code to try it on.';
  const n = r.flagged.length;
  const past = `${r.checked} past change${r.checked === 1 ? '' : 's'} in ${area}`;
  const head = !r.checked
    ? `No past changes in ${area} to try this guard on yet.`
    : !n
      ? `This guard would not have flagged any of the ${past}.`
      : `This guard would have flagged ${n} of the ${past}; ${r.caught === 0 ? 'none' : r.caught === n && n > 1 ? 'all' : r.caught} of them caused an incident.`;
  const held = r.heldOut.length
    ? ` Not counting ${r.heldOut.join(', ')}, the change${r.heldOut.length > 1 ? 's' : ''} behind ${sourceIncident ?? 'the incident'} this lesson came from.`
    : '';
  return head + held;
}

/** Shared by the app and the sandbox: one result per guarded line, with the sentence everyone shows. */
export function dryRunResults(lines, { changes = [], incidents = [], sourceIncident = null, area } = {}) {
  return lines.map((line) => {
    const p = parseLessonLine(line);
    if (!p.guard) return { line, guardError: p.guardError };
    const d = guardDryRun(line, { changes, incidents, sourceIncident });
    return { line, ...d, text: dryRunText(d, { area, sourceIncident }) };
  });
}

/** Lesson lines with a guard (or a guard that doesn't parse), at most MAX_DRY_RUN: the only lines a dry-run is for. */
export const MAX_DRY_RUN = 6;
export const guardedLines = (input) =>
  (Array.isArray(input) ? input : String(input ?? '').split(/\r?\n/))
    .map((l) => String(l ?? '').trim())
    .filter((l) => l && (parseLessonLine(l).guard || parseLessonLine(l).guardError))
    .slice(0, MAX_DRY_RUN);
