// R45 Site check probes: one per check in engine/siteCheck.js, run as the admin, one resolver call each so every check
// fits Forge's time limit. They only read, except that checking the demo change refreshes its searchable verdict, as
// opening its panel does.
import { getSeed } from './store.js';
import { runCheck } from './service.js';
import { radarLedger, radarReplay, radarSignoff } from './radar.js';
import { searchJql, jqlQuote } from './data/gather.js';
import { ledgerHmac } from './integrityKey.js';
import { aiStatus } from './ai.js';
import { ciStatus } from './ci.js';
import { SITE_CHECKS, judge } from './engine/siteCheck.js';
import { verdictRecord } from './engine/glance.js';

async function seed() {
  const s = await getSeed();
  return { done: !!s?.done, heroKey: s?.heroKey ?? null, changesKey: s?.changesKey ?? null, changeRequestKey: s?.changeRequestKey ?? null };
}

async function hero() {
  const s = await seed();
  if (!s.heroKey) throw new Error('The demo scenario is not loaded yet.');
  return s;
}

const PROBES = {
  demo: seed,
  async verdict() {
    const s = await hero();
    const r = await runCheck(s.heroKey);
    const lead = r.findings?.find((f) => f.checkId === 'lesson-broken');
    return { key: s.heroKey, verdict: r.verdict, lessonBroken: !!lead, headline: lead?.title ?? r.verdict, shipped: r.issue?.statusCategory === 'done' };
  },
  async pages() {
    const s = await hero();
    const r = await runCheck(s.heroKey);
    const pages = r.map?.pages ?? [];
    return { area: r.map?.area?.name ?? 'the area', postmortems: pages.filter((p) => p.kind === 'postmortem').length, runbooks: pages.filter((p) => p.kind === 'runbook').length };
  },
  async signing() {
    const s = await hero();
    const keySet = !!ledgerHmac();
    if (!keySet) return { keySet };
    const entries = (await radarLedger(s.changesKey)) ?? [];
    return { keySet, entries: entries.length, key: s.changesKey, tampered: entries.filter((e) => e.integrity === 'tampered').length };
  },
  async search() {
    const s = await hero();
    // the check writes the verdict property when it changed, as the panel does (a released hero is stored as shipped)
    const { verdict } = verdictRecord(await runCheck(s.heroKey)) ?? {};
    if (!verdict) return { key: s.heroKey, verdict: null, found: false };
    const found = await searchJql(`issuekey = ${jqlQuote(s.heroKey)} AND flashbackVerdict = ${jqlQuote(verdict)}`, ['summary'], [], 1).catch(() => []);
    return { key: s.heroKey, verdict, found: found.length > 0 };
  },
  async replay() {
    const s = await hero();
    const r = await radarReplay(s.changesKey);
    return { caught: r.caught, total: r.total };
  },
  async signoff() {
    const s = await hero();
    const v = await radarSignoff(s.changesKey);
    return { decision: v.decision, reason: v.reason };
  },
  async 'change-request'() {
    const s = await seed();
    if (!s.changeRequestKey) return {};
    const r = await runCheck(s.changeRequestKey);
    return { key: s.changeRequestKey, items: r.changeRequest?.changes?.length ?? 0, headline: r.changeRequest?.headline ?? '' };
  },
  ai: aiStatus,
  ci: async () => {
    const c = await ciStatus();
    return { on: c.on, projects: c.projects };
  },
};

/** Run one check by id and judge it. Never throws: a failed probe is a failed row. */
export async function siteCheck(id) {
  if (!SITE_CHECKS.some((c) => c.id === id) || !PROBES[id]) return judge(String(id).slice(0, 40), {}, 'Unknown check');
  try {
    return judge(id, await PROBES[id]());
  } catch (e) {
    return judge(id, {}, e?.message ?? e);
  }
}

export const siteChecks = () => SITE_CHECKS.map(({ id, name, why }) => ({ id, name, why }));
