// R8 lesson guards. Pure. A lesson line may end with one deterministic guard and a touches list:
//   "Re-check the hold is still unpaid before the seat goes back on sale — guard: seat_hold_minutes >= 5 — touches: seat_hold_minutes"
// Three guard types (kept to three on purpose):
//   key <op> N [unit]        op: >= <= = != (also ≥ ≤ ≠ ==)
//   needs subtask /regex/    the change must have a subtask whose summary matches
//   needs label X            the change must carry label X
// The change side is read only from deterministic text: `key = N` / `key: N` lines in the description (rules decide,
// no AI extraction from prose). The matched line is echoed back in the finding so the claim is checkable.

const SUFFIX = /\s*[—–]\s*(guard|touches)\s*:\s*/gi;
const KEY = '[a-z][a-z0-9_.]*';
const OPS = { '>=': '>=', '≥': '>=', '<=': '<=', '≤': '<=', '=': '=', '==': '=', '!=': '!=', '≠': '!=' };
const OP_TEXT = { '>=': '≥', '<=': '≤', '=': '=', '!=': '≠' };
const UNIT = { ms: 0.001, s: 1, sec: 1, secs: 1, second: 1, seconds: 1, m: 60, min: 60, mins: 60, minute: 60, minutes: 60, h: 3600, hr: 3600, hrs: 3600, hour: 3600, hours: 3600, '%': 1 };
const unitOf = (u) => (u ? u.toLowerCase() : null);

/** Parse one guard expression; null if it isn't one of the three types. */
export function parseGuard(expr) {
  const s = String(expr ?? '').trim();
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
      if (!out.guard) out.guardError = `Not a guard Flashback can check: "${body}". Use "key >= N", "needs subtask /text/" or "needs label X".`;
    } else {
      out.touches = [...new Set(body.split(/[,\s]+/).map((k) => k.trim().toLowerCase()).filter((k) => new RegExp(`^${KEY}$`, 'i').test(k)))];
    }
  }
  return out;
}

/** Write a lesson line back from its parts (the "Write the lessons" flow and Rovo save-lessons use this). */
export function lessonLine({ text, guard, touches }) {
  const g = typeof guard === 'string' ? guard.trim() : guardText(guard);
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

/**
 * Check one guard against a change.
 * @param change { values: Map from changeValues, subtasks: string[], labels: string[] }
 * @returns {{ applies: boolean, broken: boolean, matched?: string, actual?: string }}
 *   applies = the change is in the guard's scope (it sets the key; subtask/label guards always apply)
 */
export function evalGuard(g, change) {
  if (!g) return { applies: false, broken: false };
  if (g.type === 'value') {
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
