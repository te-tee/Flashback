// R15 proof view: every score next to the base rate and a naive baseline, in one shape for demo and real data.
// Pure (no Forge imports). Unit = one shipped change, as in eval.js and the Apache pre-registration (docs/prereg.md):
//   base rate  = changes that went on to cause an incident ÷ shipped changes (what random flagging would hit)
//   baseline   = B1, the naive rule: "the change's area had an incident in the 90 days before it shipped"
//   lift       = precision ÷ base rate (1.0× = no better than chance)
// Also the rules hash: which version of the rules decided a verdict, stored on release entries.

import { FLAGGED } from './eval.js';
import { CHECK_META } from './checks.js';
import { DEFAULT_CONFIG } from './checkChange.js';

const DAY = 864e5;
export const BASELINE_DAYS = 90;
const r4 = (x) => Math.round(x * 1e4) / 1e4;
const r2 = (x) => Math.round(x * 100) / 100;

/** B1: an incident in the change's area in the BASELINE_DAYS before it shipped (any incident, serious or not). */
export function naiveFlag(ship, days = BASELINE_DAYS) {
  const t = Date.parse(ship?.releasedAt);
  if (!Number.isFinite(t)) return false;
  return (ship.areaIncidents ?? []).some((i) => {
    const at = Date.parse(i.occurredAt);
    return Number.isFinite(at) && at < t && at >= t - days * DAY;
  });
}

function rule(list, causing, baseRate, flags) {
  const flagged = list.filter(flags);
  const tp = flagged.filter((s) => causing.has(s.key)).length;
  const precision = flagged.length ? tp / flagged.length : 0;
  return {
    flagged: flagged.length,
    flagRate: list.length ? r4(flagged.length / list.length) : 0,
    caught: tp,
    recall: causing.size ? r4(tp / causing.size) : null,
    precision: r4(precision),
    lift: baseRate ? r2(precision / baseRate) : null,
  };
}

/**
 * @param ships  [{ key, verdict, releasedAt, areaIncidents[{ occurredAt }] }]  one per change (duplicates ignored)
 * @param causes [{ incidentKey, changeKey }]
 * @returns {{ ships, causing, baseRate, flashback, baseline, liftOverBaseline }} same shape as the Apache summary
 */
export function proofOf(ships = [], causes = []) {
  const byKey = new Map();
  for (const s of ships) if (s?.key && s.verdict && !byKey.has(s.key)) byKey.set(s.key, s);
  const list = [...byKey.values()];
  const causing = new Set(causes.map((c) => c.changeKey).filter((k) => byKey.has(k)));
  const baseRate = list.length ? causing.size / list.length : 0;
  const flashback = rule(list, causing, baseRate, (s) => FLAGGED.has(s.verdict));
  const baseline = rule(list, causing, baseRate, (s) => naiveFlag(s));
  return {
    ships: list.length,
    causing: causing.size,
    baseRate: r4(baseRate),
    flashback,
    baseline,
    liftOverBaseline: baseline.precision ? r2(flashback.precision / baseline.precision) : null,
  };
}

/** "0.97×" / "n/a": how a lift is said everywhere (app, sandbox, README). */
export const timesText = (x) => (x == null ? 'n/a' : `${x.toFixed(2)}×`);

// ---- rules hash ---------------------------------------------------------------------------------------------------

/** FNV-1a, 32-bit, as 8 hex chars. A label for a rules version (like a git short hash), not a security measure. */
export function fnv1a(text) {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, '0');
}

/**
 * The rules that decide a verdict: every check id with its level, plus the settings that change what fires.
 * Same rules → same hash, whatever order the config was written in or whether defaults were spelled out. Display text (names, copy) is left out.
 */
export function rulesHash(input = {}) {
  const config = { ...DEFAULT_CONFIG, ...input }; // unset = the default, so it hashes like the default
  const levels = Object.fromEntries(Object.keys(CHECK_META).sort().map((id) => [id, config.levels?.[id] ?? CHECK_META[id].defaultLevel]));
  const knobs = Object.fromEntries(
    Object.keys(config)
      .filter((k) => k !== 'levels' && ['number', 'boolean', 'string'].includes(typeof config[k]))
      .sort()
      .map((k) => [k, config[k]]),
  );
  return fnv1a(JSON.stringify({ levels, knobs }));
}

// ---- wording (app, sandbox and README say the same thing; test/proof-parity.test.js pins it) -----------------------

const pctText = (x) => (x == null ? 'n/a' : `${(x * 100).toFixed(x < 0.01 ? 2 : 0)}%`);
export { pctText };

/** One line per data set: how Flashback compares with the naive baseline and with chance. */
export function proofLine(p) {
  if (!p?.ships) return 'Nothing has shipped yet, so there is nothing to compare.';
  return `Flashback flags ${pctText(p.flashback.flagRate)} of ${p.ships.toLocaleString('en-US')} changes; ${pctText(p.flashback.precision)} of its flags went on to cause an incident, ${timesText(p.flashback.lift)} the base rate and ${timesText(p.liftOverBaseline)} the naive baseline.`;
}

/** The Apache claim, worded as pre-registered: the history half only, and what the result means. */
export function apacheClaim(s) {
  return `The history half of Flashback on real Flink data: it flags ${pctText(s.flashback.flagRate)} of ${s.ships.toLocaleString('en-US')} changes and ${s.go ? 'beats the pre-registered bar' : 'does no better than chance'} (${timesText(s.flashback.lift)} the base rate, ${timesText(s.liftOverBaseline)} the naive baseline).`;
}
