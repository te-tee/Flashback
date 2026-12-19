import React, { useEffect, useMemo, useRef, useState } from 'react';
import { router, view } from '@forge/bridge';
import { call } from '../api.js';
import { atFromPath } from '../format.js';
import { Verdict } from '../components/Verdict.jsx';
import { RiskTrend } from '../components/RiskTrend.jsx';
import { Scorecard } from '../components/Scorecard.jsx';
import { ApacheProof, DemoProof, GitLabProof } from '../components/Proof.jsx';
import { Scrubber } from '../components/Scrubber.jsx';
import { Receipts, BuiltInReceipts } from '../components/Receipts.jsx';
import { SignOff } from '../components/SignOff.jsx';
import { FamilyTree } from '../components/FamilyTree.jsx';
import { receipts } from '../receipts.js';
import { loopGaps } from '../../../src/engine/glance.js';

// Release Radar (project page). One noun per tab, in story order (R13): warned before it broke → each incident taught a
// lesson that caught the next change → what happened to accepted risks → today → how accurate it is.
const TABS = [
  { id: 'timeline', label: 'Timeline' },
  { id: 'loop', label: 'Loop' },
  { id: 'outcomes', label: 'Outcomes' },
  { id: 'signoff', label: 'Sign-off' },
  { id: 'changes', label: 'Open changes' },
  { id: 'accuracy', label: 'Accuracy' },
];

const fmtDate = (iso) => (iso ? new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) : '');
const open = (key) => router.navigate(`/browse/${key}`);
const IssueLink = ({ k }) => (
  <button className="link issue-key" onClick={() => open(k)}>
    {k}
  </button>
);

/** Loads a resolver once, as soon as `active` is true; `reload(payload)` re-fetches. */
function useResolver(name, active) {
  const [state, setState] = useState({ data: null, error: null, loading: false });
  const loaded = useRef(false);
  const load = (payload) => {
    setState((s) => ({ ...s, loading: true, error: null }));
    call(name, payload)
      .then((data) => setState({ data, error: null, loading: false }))
      .catch((e) => setState((s) => ({ ...s, error: e.message, loading: false })));
  };
  useEffect(() => {
    if (active && !loaded.current) {
      loaded.current = true;
      load();
    }
  }, [active]);
  return [state, load];
}

function Status({ state, what, onRetry }) {
  if (state.error)
    return (
      <div className="notice error" role="alert">
        Couldn't load {what}. Jira may be slow or briefly unavailable.{' '}
        {onRetry && <button className="link" onClick={() => onRetry()}>Try again</button>}
        <details className="small error-detail"><summary>Details</summary>{state.error}</details>
      </div>
    );
  if (!state.data) return <div className="muted small">Loading {what}…</div>;
  return null;
}

function Changes({ state, onRetry }) {
  if (!state.data) return <Status state={state} what="changes" onRetry={onRetry} />;
  const { changes, limit } = state.data;
  if (!changes.length) return <p className="muted">No open changes in this project.</p>;
  const blocked = changes.filter((c) => c.verdict === 'blocked').length;
  return (
    <>
      <p className="muted small">
        {changes.length} open change{changes.length > 1 ? 's' : ''}
        {blocked ? `, ${blocked} blocked` : ''}. Riskiest first{changes.length >= limit ? ` (most recently updated ${limit} shown)` : ''}.
      </p>
      <ul className="radar-list">
        {changes.map((c) => (
          <li key={c.key} className="radar-row">
            <span className="radar-verdict">{c.error ? <span className="chip">Error</span> : <Verdict verdict={c.verdict} compact />}</span>
            <span className="radar-main">
              <span className="radar-title">
                <IssueLink k={c.key} /> {c.summary}
              </span>
              <span className="muted small">
                {c.error
                  ? c.error
                  : c.noArea
                    ? 'No area (component) set, so nothing to compare against.'
                    : c.top
                      ? `${c.top.level === 'must' ? 'Blocker' : 'Review'}: ${c.top.title}`
                      : 'Nothing the team already knows about this area.'}
                {c.acceptedCount ? ` · ${c.acceptedCount} accepted risk${c.acceptedCount > 1 ? 's' : ''}` : ''}
              </span>
            </span>
            {c.area && <span className="chip">{c.area}</span>}
          </li>
        ))}
      </ul>
    </>
  );
}

const KIND = { ack: 'Decision record', fix: 'Fixed', release: 'Released', lessons: 'Lessons', builtin: 'Built in', 'plan-review': 'Plan reviewed', integrity: 'Tampered' };
const RELEASED_AS = { ready: 'Ready', care: 'Ship with care', blocked: 'Blocked' };
const INTEGRITY = { tampered: 'Changed outside Flashback', unsigned: 'Unsigned' };

const days = (n) => `${n} day${n === 1 ? '' : 's'}`;

/** M13: what happened after an accepted risk shipped (incidents in the same area within 30 days of release). */
function Outcome({ o }) {
  if (!o.followedBy.length) return <span className="small muted">Shipped {fmtDate(o.releasedAt)} · no incident within 30 days</span>;
  return (
    <span className="small">
      <span className="chip chip-bit">Then</span>{' '}
      {o.followedBy.map((i, n) => (
        <React.Fragment key={i.key}>
          {n > 0 && '; '}
          <IssueLink k={i.key} /> {i.daysAfter < 1 ? 'the same day' : `${days(i.daysAfter)} later`}{' '}
          <span className={i.causedByThisChange ? 'chip chip-bit' : 'chip'}>{i.causedByThisChange ? 'caused by this change' : 'same area'}</span>
        </React.Fragment>
      ))}
    </span>
  );
}

/** The full signed ledger (lives in the "How we count" drawer; the outcome cards are on the page). */
function Ledger({ state, onRetry }) {
  if (!state.data) return <Status state={state} what="the ledger" onRetry={onRetry} />;
  if (!state.data.length) return <p className="muted small">Nothing recorded yet. Fixes, accepted risks and releases from the issue panel appear here.</p>;
  return (
    <>
      <p className="muted small">Newest first. Every entry is signed; anything edited outside Flashback is flagged.</p>
      <ul className="radar-list">
        {state.data.map((e, i) => (
          <li key={`${e.issueKey}-${e.at}-${i}`} className={`radar-row ${e.integrity === 'tampered' ? 'row-tampered' : ''}`}>
            <span className={`chip ledger-kind ledger-${e.kind}`}>{KIND[e.kind] ?? e.kind}</span>
            <span className="radar-main">
              <span className="radar-title">
                {e.kind === 'builtin' ? (
                  // R18: the record lives on the incident; say which change built which incident's lesson in
                  <><IssueLink k={e.changeKey} /> built in a lesson from <IssueLink k={e.issueKey} /></>
                ) : (
                  <><IssueLink k={e.issueKey} /> {e.kind === 'release' ? `released as ${RELEASED_AS[e.verdict] ?? e.verdict}` : e.title}</>
                )}
              </span>
              {e.reason && <span className="small">“{e.reason}”</span>}
              {e.outcome && e.kind === 'ack' && <Outcome o={e.outcome} />}
              <span className="muted small">
                {e.byName ?? 'Unknown'}
                {e.via ? ` via ${e.via}` : ''} · {fmtDate(e.at)}
                {e.rules ? <> · rules <code>{e.rules}</code></> : null}
              </span>
              {INTEGRITY[e.integrity] && (
                <span className={`small integrity-${e.integrity}`} title={e.integrityNote}>
                  {e.integrity === 'tampered' ? '⚠ ' : ''}{e.integrityNote ?? INTEGRITY[e.integrity]}
                </span>
              )}
            </span>
          </li>
        ))}
      </ul>
    </>
  );
}

/** The timeline card: the replay with its layers. Same cached replay as the drawer, no extra fetch. */
function TimelineCard({ state, onRerun, openChanges, records, initialAt }) {
  if (!state.data) return <Status state={state} what="the timeline" onRetry={() => onRerun()} />;
  const { timeline, total } = state.data;
  if (!timeline?.events?.length) return <p className="muted">Nothing has shipped yet in this project, so there is no history to replay.</p>;
  return (
    <>
      <Scrubber key={initialAt ?? 'now'} timeline={timeline} IssueLink={IssueLink} openChanges={openChanges} initialAt={initialAt} records={records} />
      {!total && <p className="muted small">No incidents are linked to the changes that caused them yet, so there is no warning to replay.</p>}
    </>
  );
}

/** Each replayed incident, case by case (drawer). */
function Cases({ replays, skipped }) {
  return (
    <>
      <p className="muted small">Counting only past incidents, postmortems and runbooks known on the day each change shipped.</p>
      <ul className="radar-list">
        {replays.map((r) => (
          <li key={r.incident.key} className={`replay ${r.caught ? 'replay-caught' : 'replay-missed'}`}>
            <div className="replay-head">
              <span className={`chip ${r.caught ? 'chip-caught' : 'chip-missed'}`}>{r.caught ? 'Would have flagged' : 'Missed'}</span>
              <span className="radar-title">
                <IssueLink k={r.incident.key} /> {r.incident.summary}
              </span>
            </div>
            <p className="small replay-sub">{r.caught ? <strong>{r.fired.map((f) => f.title).join(' · ')}</strong> : r.missReason}</p>
            <p className="muted small replay-sub">
              Caused by <IssueLink k={r.change.key} /> {r.change.summary} · shipped {fmtDate(r.change.releasedAt)}
            </p>
            {(r.caught || r.approximations.length > 0) && (
              <details className="small replay-more">
                <summary>Details</summary>
                {r.caught &&
                  r.fired.map((f) => (
                    <div key={f.title} className="replay-finding">
                      <span>{f.detail}</span>
                      {f.quotes.length > 0 && (
                        <ul className="quotes">
                          {f.quotes.map((q) => (
                            <li key={q}>“{q}”</li>
                          ))}
                        </ul>
                      )}
                    </div>
                  ))}
                {r.approximations.length > 0 && (
                  <>
                    <span className="muted block">How this was reconstructed:</span>
                    <ul className="muted">
                      {r.approximations.map((a) => (
                        <li key={a}>{a}</li>
                      ))}
                    </ul>
                  </>
                )}
              </details>
            )}
          </li>
        ))}
      </ul>
      {skipped?.length > 0 && <p className="muted small">Not replayed: {skipped.map((s) => `${s.incidentKey} (${s.reason.toLowerCase()})`).join(', ')}.</p>}
    </>
  );
}

/** Accuracy tab: the scorecard first, then the evidence it is built from. */
function Accuracy({ replay, onRerun, initialData = 'here' }) {
  const d = replay.data;
  // R15: the same comparison on this project's data or on real Apache Flink history (offline snapshot)
  const [data, setData] = useState(initialData);
  const synthetic = !!d?.evaluation?.summary?.synthetic;
  const switcher = (
    <div className="proof-switch" role="group" aria-label="Which data">
      <span className="small muted">Data:</span>
      <span className="seg">
        <button aria-pressed={data === 'here'} onClick={() => setData('here')}>{synthetic ? 'Demo (synthetic)' : 'This project'}</button>
        <button aria-pressed={data === 'gitlab'} onClick={() => setData('gitlab')}>GitLab.com (real)</button>
        <button aria-pressed={data === 'apache'} onClick={() => setData('apache')}>Apache Flink (real)</button>
      </span>
    </div>
  );
  if (data === 'apache') return <div className="hwc-body">{switcher}<ApacheProof /></div>;
  if (data === 'gitlab') return <div className="hwc-body">{switcher}<GitLabProof /></div>;
  return (
    <div className="hwc-body">
      {switcher}
      <DemoProof proof={d?.evaluation?.proof} rules={d?.evaluation?.rules} synthetic={synthetic} />
      <section aria-label="Scorecard">
        {d?.evaluation ? <Scorecard evaluation={d.evaluation} IssueLink={IssueLink} hindsight={d.total ? { caught: d.caught, total: d.total } : null} /> : <Status state={replay} what="the scorecard" onRetry={() => onRerun()} />}
      </section>
      {d?.replays?.length > 0 && (
        <section aria-labelledby="hwc-cases">
          <h3 id="hwc-cases" className="section-title">Each incident, case by case ({d.caught} of {d.total} warned)</h3>
          <Cases replays={d.replays} skipped={d.skipped} />
        </section>
      )}
      {d?.trend?.weeks?.length > 0 && (
        <section aria-labelledby="hwc-trend">
          <h3 id="hwc-trend" className="section-title">Risk at ship, week by week</h3>
          <RiskTrend trend={d.trend} />
        </section>
      )}
      {d && (
        <div className="actions">
          <span className="muted small">Replay saved {fmtDate(d.at)}, so this page opens fast. A release updates it; refresh after new incidents or lessons.</span>
          <button className="btn btn-subtle" onClick={() => onRerun()} disabled={replay.loading}>
            {replay.loading ? 'Replaying…' : 'Refresh replay'}
          </button>
        </div>
      )}
    </div>
  );
}

/** Loop tab: incident → lesson → later flag, from the cached replay plus the open changes. */
function Loop({ state, openChanges, openPending, onRetry }) {
  if (!state.data) return <Status state={state} what="the loop" onRetry={onRetry} />;
  const { timeline } = state.data;
  if (!timeline?.events?.length) return <p className="muted">Nothing has shipped yet, so there is no history to trace.</p>;
  return (
    <>
      <LoopGaps gaps={loopGaps(timeline)} />
      <FamilyTree timeline={timeline} openChanges={openChanges} openPending={openPending} IssueLink={IssueLink} onOpen={open} />
    </>
  );
}

/**
 * R19: what keeps the loop from closing, each item linking to where it's fixed: the incident's panel suggests a cause
 * and holds the lesson writer, where a guard can be added too.
 */
function LoopGaps({ gaps }) {
  const none = !gaps.noCause.length && !gaps.noLessons.length && !gaps.noGuard.length;
  if (none) return <p className="small muted loop-gaps">{gaps.text}</p>;
  const list = (title, items, hint, render) =>
    items.length > 0 && (
      <li>
        <strong>{title}</strong> <span className="muted">({hint})</span>
        <ul>{items.map((x, i) => <li key={`${x.key}-${i}`}>{render(x)}</li>)}</ul>
      </li>
    );
  return (
    <details className="small loop-gaps">
      <summary><strong>Loop gaps:</strong> {gaps.text}</summary>
      <ul>
        {list('No cause link', gaps.noCause, 'the incident panel suggests likely causes', (x) => <><IssueLink k={x.key} /> {x.summary}</>)}
        {list('No lessons', gaps.noLessons, 'write them in the incident panel', (x) => <><IssueLink k={x.key} /> {x.summary}</>)}
        {list('No guard', gaps.noGuard, 'end the lesson with “— guard: key >= N” to make it checkable', (x) => <><IssueLink k={x.key} /> “{x.text}”</>)}
      </ul>
    </details>
  );
}

/** Outcomes tab: decision records with their stamps, then the full signed ledger. */
function Outcomes({ state, onRetry }) {
  if (!state.data) return <Status state={state} what="the outcomes" onRetry={onRetry} />;
  if (!state.data.length) return <p className="muted">Nothing recorded yet. Fixes, accepted risks and releases from the issue panel appear here.</p>;
  return (
    <>
      <Receipts entries={state.data} IssueLink={IssueLink} />
      <BuiltInReceipts entries={state.data} IssueLink={IssueLink} />
      <h3 className="section-title ledger-title">Full ledger</h3>
      <Ledger state={state} onRetry={onRetry} />
    </>
  );
}

export default function Radar({ initial = {} }) {
  const [tab, setTab] = useState(TABS.some((t) => t.id === initial.tab) ? initial.tab : 'timeline');
  const tabRefs = useRef({});
  // All three load in parallel on open, so switching tabs is instant.
  const [changes, reloadChanges] = useResolver('radarChanges', true);
  const [ledger, reloadLedger] = useResolver('radarLedger', true);
  const [replay, reloadReplay] = useResolver('radarReplay', true);
  // R34: the sign-off checks every change going out, so it loads only when its tab is opened
  const [signoff, reloadSignoff] = useResolver('radarSignoff', tab === 'signoff');
  // R10: the incident receipt links here as …/apps/{app}/{env}/at/YYYY-MM-DD; open the timeline at that date
  const [initialAt, setInitialAt] = useState(null);
  useEffect(() => {
    Promise.resolve()
      .then(() => view.createHistory()) // the judge sandbox's bridge has no history: stays at "now"
      .then((h) => setInitialAt(atFromPath(h?.location?.pathname)))
      .catch(() => {});
  }, []);

  const records = useMemo(() => (ledger.data ? receipts(ledger.data).list : []), [ledger.data]);
  const openChanges = changes.data?.changes ?? [];
  const rerun = () => reloadReplay({ refresh: true });

  const onKey = (e) => {
    const i = TABS.findIndex((t) => t.id === tab);
    const next = e.key === 'ArrowRight' ? (i + 1) % TABS.length : e.key === 'ArrowLeft' ? (i - 1 + TABS.length) % TABS.length : null;
    if (next === null) return;
    setTab(TABS[next].id);
    tabRefs.current[TABS[next].id]?.focus();
  };

  return (
    <div className="pc radar">
      {/* layout: blank (manifest) means Jira renders no page title, so the app owns it */}
      <h1 className="radar-h1">Release Radar</h1>
      <p className="muted small radar-intro">
        Flashback remembers every risk you accepted, and tells you when it bites. An area is a Jira component: incidents,
        lessons and changes meet when they share one.
      </p>
      <div role="tablist" aria-label="Release Radar" className="tabs" onKeyDown={onKey}>
        {TABS.map((t) => (
          <button
            key={t.id}
            ref={(el) => (tabRefs.current[t.id] = el)}
            role="tab"
            id={`tab-${t.id}`}
            aria-selected={tab === t.id}
            aria-controls={`panel-${t.id}`}
            tabIndex={tab === t.id ? 0 : -1}
            className={`tab ${tab === t.id ? 'tab-active' : ''}`}
            onClick={() => setTab(t.id)}
          >
            {t.label}
          </button>
        ))}
      </div>
      <section role="tabpanel" id={`panel-${tab}`} aria-labelledby={`tab-${tab}`} className="radar-panel">
        {/* R20: keeps the heading outline h1 → h2 → h3 for screen readers; the tab itself is the visible label */}
        <h2 className="sr-only">{TABS.find((t) => t.id === tab)?.label}</h2>
        {tab === 'timeline' && <TimelineCard state={replay} onRerun={rerun} openChanges={openChanges} records={records} initialAt={initialAt} />}
        {tab === 'loop' && <Loop state={replay} openChanges={openChanges} openPending={!changes.data && !changes.error} onRetry={rerun} />}
        {tab === 'outcomes' && <Outcomes state={ledger} onRetry={reloadLedger} />}
        {tab === 'signoff' && <SignOff state={signoff} onReload={reloadSignoff} IssueLink={IssueLink} />}
        {tab === 'changes' && <Changes state={changes} onRetry={reloadChanges} />}
        {tab === 'accuracy' && <Accuracy replay={replay} onRerun={rerun} initialData={initial.data ?? 'here'} />}
      </section>
    </div>
  );
}
