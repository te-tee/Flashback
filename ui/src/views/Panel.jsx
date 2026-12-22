import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { events, rovo, router, view } from '@forge/bridge';
import { call } from '../api.js';
import BlastMap from '../components/BlastMap.jsx';
import FindingCard from '../components/FindingCard.jsx';
import SeedRunner from '../components/SeedRunner.jsx';
import { Verdict, verdictCopy } from '../components/Verdict.jsx';
import MemoryStrip from '../components/MemoryStrip.jsx';
import { shipState, isShipped, shippedText } from '../../../src/engine/shipState.js';
import ShipState, { useLinkedCode } from '../components/ShipState.jsx';
import IncidentHistory, { RiskBefore } from '../components/IncidentHistory.jsx';
import { PastReceipt } from '../components/Receipts.jsx';
import LessonsWriter from '../components/LessonsWriter.jsx';
import Suspects from '../components/Suspects.jsx';
import ChangeRequest from '../components/ChangeRequest.jsx';
import { SealedReport } from '../components/SealedReport.jsx';
import { fmtDate } from '../format.js';
import { premortem } from '../../../src/engine/premortem.js';
import { expectedReport } from '../../../src/engine/expected.js';
import { guardText, parseLessonLine } from '../../../src/engine/guards.js';
import { foldAway, leavesOpenList, reducedMotion, rollIn, sleep, traceTarget, traceVerdict } from '../motion.js';
import { foldFindings } from '../../../src/engine/panel.js';
import { askPrompt, filterCounts, findingStatus, findingsForNode, matchesFilter, nodesForFinding } from '../mapLinks.js';

// R6: say where an "area" comes from, so the word is never a mystery.
const AREA_FROM = { component: 'Jira component', label: 'area: label', service: 'JSM service', mapping: 'admin project mapping' };

const n = (count, one, many = `${one}s`) => `${count} ${count === 1 ? one : many}`;

/** One extra sentence when an action changed the verdict, so progress is named instead of left to the badge. */
export function verdictMoved(before, after) {
  if (!before || before === after) return '';
  if (after === 'ready') return ' Nothing left to review: this change is Ready.';
  if (before === 'blocked' && after === 'care') return ' No blocker left: you can release now. The review items can be fixed, or accepted with a reason.';
  return '';
}

/**
 * Release Radar is a project page; Jira files app pages under "More". Link to it from the panel so it's one click
 * from the change. The path comes from this extension's own ids (localId = ari:…:extension/{appId}/{envId}/…).
 */
export function radarPath(context, issueKey) {
  const m = String(context?.localId ?? '').match(/extension\/([0-9a-f-]{36})\/([0-9a-f-]{36})\//);
  const project = String(issueKey ?? '').split('-')[0];
  return m && project ? `/jira/software/projects/${project}/apps/${m[1]}/${m[2]}` : null;
}

// A confirmation survives the panel reloads that a write and Jira's view.refresh() cause: kept for 12 s. Browser storage
// is only a convenience here (if it is blocked, the message is simply not repeated).
const KEPT = 'flashback.keptNotice';
const KEPT_MS = 12000; // long enough for Jira's reloads after a write, short enough not to greet a later visit
function keepNotice(issueKey, n) {
  try {
    if (issueKey && n) sessionStorage.setItem(KEPT, JSON.stringify({ issueKey, at: Date.now(), n: { tone: n.tone, text: n.text, at: n.at, slot: n.slot } }));
  } catch {}
}
// Not removed on read: Jira can remount the panel more than once after a write (the edit itself, then view.refresh()),
// and the message must survive the last remount, so every remount inside the window shows it.
function takeKeptNotice(issueKey) {
  try {
    const raw = sessionStorage.getItem(KEPT);
    if (!raw) return null;
    const k = JSON.parse(raw);
    if (Date.now() - k.at >= KEPT_MS) sessionStorage.removeItem(KEPT);
    return k.issueKey === issueKey && Date.now() - k.at < KEPT_MS ? k.n : null;
  } catch {
    return null;
  }
}

/** Issue keys in the past receipt open in Jira (router.open keeps the panel's issue view in place). */
const PanelIssueLink = ({ k }) => (
  <button className="link issue-key" onClick={() => router.open(`/browse/${k}`)}>
    {k}
  </button>
);

export default function Panel({ context }) {
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(null); // finding id or 'release'
  const [notice, setNotice] = useState(null);
  const [confirmRelease, setConfirmRelease] = useState(false);
  const [showAll, setShowAll] = useState(false); // R31: review items past the third card stay folded until asked
  // R20: the map starts folded so the first fold reads verdict → past receipt → must-fix; the choice is remembered
  const [showMap, setShowMapState] = useState(() => {
    try {
      return window.localStorage.getItem('flashback.showMap') === '1';
    } catch {
      return false;
    }
  });
  const setShowMap = (fn) =>
    setShowMapState((v) => {
      const next = typeof fn === 'function' ? fn(v) : fn;
      try {
        window.localStorage.setItem('flashback.showMap', next ? '1' : '0');
      } catch {
        /* private mode: the toggle still works for this view */
      }
      return next;
    });
  // Map ↔ findings link: a selected/hovered node highlights its findings; a hovered finding lights its nodes.
  const [filter, setFilter] = useState('all');
  const [selected, setSelected] = useState(null);
  const [hoverNode, setHoverNode] = useState(null);
  const [rovoOn, setRovoOn] = useState(false);
  useEffect(() => {
    // Hide "Ask Flashback why" where Rovo isn't available (not licensed, or turned off for the site).
    rovo.isEnabled().then(setRovoOn, () => setRovoOn(false));
  }, []);
  const [hoverFinding, setHoverFinding] = useState(null);
  const cardRefs = useRef({});
  const rootRef = useRef(null);

  // R13b moment 1: once the panel is drawn, one trace runs from the change to the evidence behind the top finding.
  // Not after a reload that Flashback itself caused (a kept confirmation): that reload should feel calm.
  const traced = useRef(false);
  const calm = useRef(false);
  useLayoutEffect(() => {
    const root = rootRef.current;
    if (traced.current || !root || !result?.findings?.length) return;
    traced.current = true;
    if (calm.current) return;
    const target = traceTarget(result.findings, [...root.querySelectorAll('.map [data-node]')].map((el) => el.dataset.node));
    if (!target) return;
    const rest = result.findings.filter((f) => !f.acknowledged && f.id !== target.findingId).map((f) => cardRefs.current[f.id]).filter(Boolean);
    traceVerdict(root, { nodeId: target.nodeId, card: cardRefs.current[target.findingId], rest });
  }, [result]);

  // R13b moment 2: an action that clears a finding confirms on the card, the card folds away, then the new result
  // lands (map node dims, the sentence rolls, the chip slides). Buttons stay clickable throughout.
  const [confirm, setConfirm] = useState(null); // { id, label }
  const code = useLinkedCode(!!result?.findings?.length);
  const [freshLink, setFreshLink] = useState(null); // R14: the cause just linked here (its receipt unfolds once)
  const settle = async (id, r, label) => {
    setBusy(null);
    const card = cardRefs.current[id];
    if (!card || reducedMotion() || !leavesOpenList(id, r.findings)) return;
    setConfirm({ id, label });
    await sleep(400);
    await foldAway(card);
    setConfirm(null);
  };
  // A lesson written in the last day: bring its card into view once, so the write-a-lesson loop visibly closes.
  const shownFresh = useRef(false);
  useEffect(() => {
    const fresh = result?.findings?.find((f) => f.fresh && !f.acknowledged);
    if (!fresh || shownFresh.current) return;
    shownFresh.current = true;
    const id = setTimeout(() => cardRefs.current[fresh.id]?.scrollIntoView?.({ behavior: 'smooth', block: 'center' }), 400);
    return () => clearTimeout(id);
  }, [result]);

  const load = useCallback(async () => {
    try {
      setError(null);
      const res = await call('getCheck');
      // a confirmation written just before Jira reloaded the issue view (and this panel with it) is shown once more
      const kept = takeKeptNotice(context?.extension?.issue?.key);
      if (kept) calm.current = true;
      setResult(res);
      if (kept) setNotice(kept);
    } catch (e) {
      setError(e.message);
    }
  }, []);

  useEffect(() => {
    load();
    // Re-check when the issue changes in Jira (e.g. a watcher or subtask added elsewhere).
    const sub = events.on('JIRA_ISSUE_CHANGED', load);
    return () => sub.then((s) => s.unsubscribe());
  }, [load]);

  // Feedback lands where the click happened: `at` = the finding (or 'release'), `slot` = its place in the open list, so
  // when the card leaves the list (fixed / accepted) the message takes its spot instead of appearing off-screen at the top.
  const openIds = useRef([]);
  const place = useRef({});
  const say = (n) => {
    const placed = { ...n, ...place.current };
    setNotice(placed);
    return placed;
  };
  const act = async (id, fn) => {
    setBusy(id);
    setNotice(null);
    place.current = { at: id, slot: openIds.current.indexOf(id) };
    try {
      await fn();
    } catch (e) {
      // Plain words first, a way to retry, the raw message only on request.
      say(e.user ? { tone: 'error', text: e.message } : { tone: 'error', text: "Couldn't save that. Jira may be slow or briefly unavailable.", detail: e.message, retry: () => act(id, fn) });
    } finally {
      setBusy(null);
    }
  };

  // Jira's own issue view (subtask list, linked issues) doesn't see our REST writes; ask it to reload.
  // `keep`: the confirmation to show again after the reload (view.refresh() reloads this panel too)
  const refreshIssueView = (keep) => {
    if (!context?.sandbox) keepNotice(context?.extension?.issue?.key, keep); // the sandbox never reloads the panel
    setTimeout(() => Promise.resolve().then(() => view.refresh()).catch(() => {}), 1500);
  };
  const onFix = (f) =>
    act(f.id, async () => {
      const before = result?.verdict;
      const { fixed, ...r } = await call('fixFinding', { findingId: f.id });
      await settle(f.id, r, `✓ ${String(fixed).replace(/[.\s]+$/, '')}`);
      setResult(r);
      // the card stays and says it itself (a ping: "✓ Pinged Robin · 11 Dec"), so no second message under it
      if (r.findings?.find((x) => x.id === f.id)?.fixCooling) return;
      const n = say({ tone: 'success', text: `✓ ${String(fixed).replace(/[.\s]+$/, '')}. Recorded in the risk ledger.${verdictMoved(before, r.verdict)}` });
      if (['create-subtask', 'link-issues', 'set-value', 'add-label'].includes(f.fix.type)) refreshIssueView(n);
    });
  // R7 → live in R14: accepting a risk on a finding with incident history asks for a signed plan, not a justification.
  const premortemFor = (f) => premortem(f, result?.map?.incidents ?? [], result?.map?.area?.name ?? null);
  // R53: the report they would be signing for; the app writes its own copy into the record when they sign
  const expectedFor = (f) => expectedReport({ finding: f, incidents: result?.map?.incidents ?? [], area: result?.map?.area?.name ?? null, changeKey: result?.issue?.key ?? null });
  const onAck = (f, reason, extra = {}) =>
    act(f.id, async () => {
      const before = result?.verdict;
      const r = await call('acknowledgeFinding', { findingId: f.id, reason, ...extra });
      await settle(f.id, r, '✓ Risk accepted and signed');
      setResult(r);
      say({ tone: 'success', text: `✓ Risk accepted: “${f.title}”. ${extra.planFor ? 'Signed and sealed' : 'Signed'} with your name; it's now under Accepted risks.${verdictMoved(before, r.verdict)}` });
    });
  const onBuiltIn = (f, changeKey, items) =>
    act(f.id, async () => {
      const { builtIn, ...r } = await call('markBuiltIn', { findingId: f.id, changeKey, items });
      setResult(r);
      say({ tone: 'success', text: `✓ ${builtIn}` });
    });
  const onRelease = () =>
    act('release', async () => {
      const r = await call('markReleased');
      setResult(r.result);
      const n = say(r.released ? { tone: 'success', text: `✓ Moved to ${r.status}. Recorded in the risk ledger.` } : { tone: 'error', text: "Couldn't mark it as released.", detail: r.reason });
      // Jira's own status pill doesn't know we transitioned the issue; ask the issue view to reload.
      if (r.released) refreshIssueView(n);
    });

  if (error)
    return (
      <div className="pc">
        <div className="notice error" role="alert">
          Flashback couldn't check this change. Jira may be slow or briefly unavailable. <button className="link" onClick={load}>Try again</button>
          <details className="small error-detail"><summary>Details</summary>{error}</details>
        </div>
      </div>
    );
  if (!result) return <Skeleton />;
  // Same findings, explained in conversation by the Flashback Rovo agent (rules decide, AI explains).
  const onAsk = (prompt) =>
    rovo.open({ type: 'forge', agentName: 'Flashback', agentKey: 'flashback-agent', prompt }).catch((e) => setNotice({ tone: 'error', text: `Couldn't open Rovo: ${e.message}` }));

  if (result.incident) {
    const onLessonsSaved = (r) => {
      // Confluence search can lag a minute behind a new page: show what was just saved instead of "No lessons written yet"
      setResult(withSavedLessons(r));
      setNotice({ tone: 'success', text: `✓ Saved ${r.items.length} lesson${r.items.length === 1 ? '' : 's'} to “${r.page.title}”. The next change in ${r.area} will be checked against them.` });
    };
    // R14: link a suggested cause. The others fade back while it saves; then the decision record unfolds in place.
    // No view.refresh() here: it would remount the panel mid-scene; Jira's own link list catches up on the next load.
    const onLink = (key) =>
      act(key, async () => {
        const { linked, ...r } = await call('linkCause', { changeKey: key });
        setFreshLink(linked);
        setResult(r);
        say({ tone: 'success', text: `✓ Linked ${linked} as the cause of ${r.issue.key}. Its decision record is below${context?.sandbox ? '' : ', and Flashback posts it on this incident as an internal comment'}.` });
      });
    // R41: grade the signed plan of a decision record on the linked cause
    const onReviewPlan = ({ changeKey, findingId, result: verdict, note }) =>
      act(`${changeKey}:${findingId}:${verdict}`, async () => {
        const { reviewed, ...r } = await call('reviewPlan', { changeKey, findingId, result: verdict, note });
        setResult(r);
        say({ tone: 'success', text: `✓ ${reviewed}. Signed on ${changeKey}'s record; the Outcomes tab now shows it, and the next pre-mortem in ${r.lessons?.area ?? 'this area'} can learn from it.` });
      });
    // R14: one place per change. A change already shown as a suspect or as the linked cause isn't repeated under
    // "Risk accepted before this incident" (that box keeps the other, merely nearby, accepted risks).
    const shownKeys = new Set([...(result.suspects?.list ?? []).map((x) => x.key), ...(result.history ?? []).map((h) => h.key)]);
    const nearby = (result.riskBefore ?? []).filter((r) => !shownKeys.has(r.changeKey));
    return (
      <div className="pc">
        {notice && <Notice n={notice} />}
        {result.suspects && <Suspects data={result.suspects} busy={busy} onLink={onLink} />}
        {result.history?.length ? (
          <IncidentHistory items={result.history} radarPathFor={(key) => radarPath(context, key)} incident={result.issue} fresh={freshLink} onReviewPlan={onReviewPlan} busy={busy} />
        ) : result.suspects ? null : result.causes?.length ? (
          <div className="empty">
            <div className="empty-title">Caused by {result.causes.join(', ')}</div>
            <p className="muted">{result.causes.length === 1 ? 'It' : 'They'} shipped without a Flashback record, so there is no decision to show. What this incident taught is below, and every later change is checked against it.</p>
          </div>
        ) : (
          <div className="empty">
            <div className="empty-title">No Flashback record for the cause yet</div>
            <p className="muted">Link this incident to the change that caused it ("is caused by"). When linked, Flashback posts the change's decision record here as an internal comment: who accepted which risk, and why.</p>
          </div>
        )}
        <RiskBefore items={nearby} />
        {result.lessons && <LessonsWriter key={result.lessons.page?.id ?? 'new'} incidentKey={result.issueKey} lessons={result.lessons} rovoOn={rovoOn} onAsk={onAsk} onSaved={onLessonsSaved} />}
      </div>
    );
  }
  // R35: a JSM change request: the work behind it, beside JSM's own risk assessment
  if (result.changeRequest) return <div className="pc"><ChangeRequest cr={result.changeRequest} /></div>;
  if (result.noArea) return <>{result.history?.length > 0 && <div className="pc"><IncidentHistory items={result.history} /></div>}<NoArea onSeeded={load} /></>;

  const shown = result.findings.filter((f) => matchesFilter(findingStatus(f), filter));
  const open = shown.filter((f) => !f.acknowledged);
  openIds.current = open.map((f) => f.id);
  // a placed message: right after its card while the card is still there (errors), else in the card's old slot
  const placedAt = notice?.at && notice.at !== 'release' ? (open.some((f) => f.id === notice.at) ? open.findIndex((f) => f.id === notice.at) + 1 : Math.max(0, Math.min(notice.slot ?? 0, open.length))) : -1;
  const placed = placedAt >= 0 ? <Notice key="placed" n={notice} placed /> : null;
  // R31: blockers always show; review items past the third card fold (not while a message sits in the list or a filter is on)
  const fold = showAll || placedAt >= 0 || filter !== 'all' ? { shown: open, folded: [] } : foldFindings(open, 3);
  const accepted = shown.filter((f) => f.acknowledged);
  const focusNode = hoverNode ?? selected;
  const focusIds = focusNode ? findingsForNode(focusNode, result.findings).map((f) => f.id) : [];
  // A node with no findings shouldn't grey out the whole list.
  const linked = focusIds.length ? new Set(focusIds) : null;
  const hidden = result.findings.length - shown.length;
  const mark = (f) => (linked ? (linked.has(f.id) ? 'linked' : 'unlinked') : '');

  const selectNode = (id, { tour = false } = {}) => {
    setSelected(id);
    if (id) setShowAll(true);
    if (!id) return;
    if (tour) {
      // During the tour keep the map in view; the linked findings are highlighted, not scrolled to.
      if (!matchesFilter(findingStatus(findingsForNode(id, result.findings)[0] ?? {}), filter)) setFilter('all');
      return;
    }
    // Scroll to the first linked finding; switch the filter back to All if it would be hidden.
    const first = findingsForNode(id, result.findings)[0];
    if (!first) return;
    if (!matchesFilter(findingStatus(first), filter)) setFilter('all');
    setTimeout(() => cardRefs.current[first.id]?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }), 50);
  };
  // look the hovered finding up again by id: after an accept the stored object is stale and would miss the new decision record
  const hovered = hoverFinding && (result.findings.find((f) => f.id === hoverFinding.id) ?? hoverFinding);
  const lit = hovered ? nodesForFinding(hovered) : null;
  const done = isShipped(result);
  const blockers = result.findings.filter((f) => f.level === 'must' && !f.acknowledged).length;
  const s = result.searched;

  // Quiet when fine: one green line, nothing else to read.
  if (result.verdict === 'ready' && !result.findings.length) {
    return (
      <div className="pc">
        <IncidentHistory items={result.history} />
        <div className="quiet">
          <Verdict verdict="ready" compact />
          <span>Nothing in Jira, JSM or Confluence says this change is risky.</span>
          <span className="muted small">
            Checked {s.incidents} incidents, {s.pages} pages in {result.map.area.name}
            {AREA_FROM[result.map.area.source] ? ` (${AREA_FROM[result.map.area.source]})` : ''}.
          </span>
        </div>
      </div>
    );
  }

  return (
    <div className="pc" ref={rootRef}>
      <header className="head">
        <Verdict verdict={done ? 'shipped' : result.verdict} />
        <div className="head-text">
          <RollText className="head-title" text={done ? shippedText(result) : verdictCopy(result, shipState(code, { verdict: result.verdict })?.stage === 'in-production')} />
          <div className="muted small">
            Searched {n(s.issues, 'issue')}, {n(s.incidents, 'incident')}, {n(s.pages, 'page')} and {n(s.people, 'person', 'people')} around <strong>{result.map.area.name}</strong>
            {AREA_FROM[result.map.area.source] && <span className="area-from"> ({AREA_FROM[result.map.area.source]})</span>}
          </div>
        </div>
        <div className="head-actions">
          {rovoOn && !done && askPrompt(result) && (
            <button className="btn btn-subtle btn-ask" onClick={() => onAsk(askPrompt(result))}>Ask Flashback why</button>
          )}
        </div>
      </header>

      {/* one picture at a time: the area over time, or everything this check looked at */}
      <section className="area-view" aria-label={`What Flashback knows about ${result.map.area.name}`}>
        <div className="area-view-head">
          <h3 className="area-view-title">{showMap ? 'What this check looked at' : `What ${result.map.area.name} has been through`}</h3>
          <span className="seg" role="group" aria-label="Picture">
            <button aria-pressed={!showMap} onClick={() => { setShowMap(false); setSelected(null); setHoverNode(null); setFilter('all'); }}>Timeline</button>
            <button aria-pressed={showMap} onClick={() => setShowMap(true)}>Map</button>
          </span>
        </div>
        {showMap ? (
        <BlastMap
          result={result}
          filter={filter}
          onFilter={(id) => { setFilter(id); setSelected(null); }}
          counts={filterCounts(result.findings)}
          selected={selected}
          onSelect={selectNode}
          lit={lit}
          onHoverNode={setHoverNode}
        />
        ) : (
          <MemoryStrip map={result.map} receipt={result.pastReceipt} />
        )}
      </section>

      <ShipState lead code={code} verdict={result.verdict} blockers={blockers} released={done} />

      <IncidentHistory items={result.history} />

      {notice && !notice.at && <Notice n={notice} />}

      <IntegrityBanner integrity={result.integrity} />

      <section className="findings">
        {fold.shown.flatMap((f, i) => [i === placedAt ? placed : null, (
          <FindingCard
            key={f.id}
            ref={(el) => (cardRefs.current[f.id] = el)}
            finding={f}
            mark={mark(f)}
            onHover={setHoverFinding}
            busy={busy === f.id}
            confirmed={confirm?.id === f.id ? confirm.label : null}
            locked={!!busy}
            onFix={onFix}
            onAck={onAck}
            onBuiltIn={onBuiltIn}
            premortem={premortemFor(f)}
            expected={expectedFor(f)}
            tally={result.pastReceipt?.tally ?? null}
            readOnly={done} // R20: shipped is shipped; the record is read-only, the outcome lives in the ledger
          />
        )])}
        {placedAt === open.length && placed}
        {fold.folded.length > 0 && (
          <button className="btn btn-subtle fold-more" onClick={() => setShowAll(true)}>
            <span aria-hidden="true">▾</span> Show {fold.folded.length} more thing{fold.folded.length > 1 ? 's' : ''} the team knows about {result.map.area.name}
          </button>
        )}
        {hidden > 0 && (
          <p className="muted small">
            {n(hidden, 'finding')} hidden by the filter. <button className="link small" onClick={() => setFilter('all')}>Show all</button>
          </p>
        )}
      </section>

      {accepted.length > 0 && (
        <section className="accepted">
          <h3 className="section-title">Accepted risks</h3>
          {accepted.map((f) => (
            <div
              key={f.id}
              ref={(el) => (cardRefs.current[f.id] = el)}
              className={`accepted-row ${mark(f)}`}
              tabIndex={0}
              onMouseEnter={() => setHoverFinding(f)}
              onMouseLeave={() => setHoverFinding(null)}
              onFocus={() => setHoverFinding(f)}
              onBlur={() => setHoverFinding(null)}
            >
              <span className="dot accepted-dot" />
              <div>
                <div>{f.title}</div>
                <div className="muted small">
                  Decision record · <span className="mention">@{f.acknowledged.byName ?? 'unknown'}</span> · {fmtDate(f.acknowledged.at)}: “{f.acknowledged.reason}”
                </div>
                <SealedReport ack={f.acknowledged} changeKey={result.issue.key} />
              </div>
            </div>
          ))}
        </section>
      )}

      {/* context, after what needs doing: what the team decided here last time, and where the code stands */}
      {!done && <PastReceipt entry={result.pastReceipt} area={result.map.area.name} IssueLink={PanelIssueLink} />}
      <ShipState code={code} verdict={result.verdict} blockers={blockers} released={done} />

      {notice?.at === 'release' && <Notice n={notice} placed />}
      <footer className="foot">
        {done ? (
          <span className="muted small">This change is already {result.issue.status}.</span>
        ) : (
          <>
            {confirmRelease ? (
              <span className="release-confirm" role="group" aria-label="Confirm release">
                <span className="small">Move {result.issue.key} to Done and record the verdict in the ledger?</span>
                <button className="btn btn-primary" onClick={() => { setConfirmRelease(false); onRelease(); }}>Release</button>
                <button className="btn btn-subtle" onClick={() => setConfirmRelease(false)}>Cancel</button>
              </span>
            ) : (
              <button className="btn btn-primary" onClick={() => setConfirmRelease(true)} disabled={!!busy || result.verdict === 'blocked'}>
                {busy === 'release' ? 'Releasing…' : 'Mark as released…'}
              </button>
            )}
            {result.verdict === 'blocked' && <span className="small st-text-must">Fix or resolve the blockers first.</span>}
          </>
        )}
        <span className="muted small foot-note">Every fix and accepted risk is recorded with a name and a reason.{result.rules ? <> Rules version <code title="Fingerprint of the check levels and settings that decided this verdict">{result.rules}</code>.</> : null}</span>
        {radarPath(context, result.issue.key) && (
          <button className="link small foot-radar" onClick={() => router.navigate(radarPath(context, result.issue.key))}>
            Can this release go? Open the sign-off in Release Radar →
          </button>
        )}
      </footer>
    </div>
  );
}

/** The incident result after a save, with the saved lines filled in when the re-read didn't see the new page yet. */
export function withSavedLessons(r) {
  const res = r.result;
  if (!res?.lessons || res.lessons.existing?.length || !r.items?.length) return res;
  const existing = r.items.map((text) => {
    const p = parseLessonLine(text);
    return { text, shown: p.text, guard: p.guard ? guardText(p.guard) : null, builtIn: null, pageTitle: r.page?.title ?? null, pageUrl: r.page?.url ?? null, approvedBy: { byName: 'you', at: new Date().toISOString() } };
  });
  return { ...res, lessons: { ...res.lessons, existing, page: res.lessons.page ?? (r.page ? { id: r.page.id, title: r.page.title, url: r.page.url ?? null } : null) } };
}

/** Stored acceptances that failed signature checks were left out of the verdict: say so, loudly. */
function IntegrityBanner({ integrity }) {
  if (integrity?.status === 'off') return <p className="muted small">Integrity checks are off: the ledger key isn't configured, so accepted risks aren't verified.</p>;
  if (!integrity?.ignored?.length) return null;
  const n = integrity.ignored.length;
  return (
    <div className="notice error integrity-banner" role="alert">
      <strong>{n} accepted risk{n > 1 ? 's were' : ' was'} changed outside Flashback.</strong> The verdict ignores {n > 1 ? 'them' : 'it'}.
      <ul className="integrity-list">
        {integrity.ignored.map((x) => (
          <li key={x.findingId}>
            “{x.title ?? x.findingId}”{x.byName ? `, claimed by ${x.byName}` : ''}: {x.status === 'unsigned' ? 'no Flashback signature' : 'edited after it was signed'}
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Text that rolls in from below when it changes (not on first paint). */
function RollText({ text, className }) {
  const ref = useRef(null);
  const was = useRef(text);
  useLayoutEffect(() => {
    if (was.current !== text) rollIn(ref.current);
    was.current = text;
  }, [text]);
  return <div ref={ref} className={className}>{text}</div>;
}

function Skeleton() {
  return (
    <div className="pc" aria-busy="true">
      <div className="head">
        <div className="sk sk-chip" />
        <div className="head-text"><div className="sk sk-line" /><div className="sk sk-line short" /></div>
      </div>
      <div className="muted small scanning">Flashing back through Jira, JSM and Confluence…</div>
    </div>
  );
}

function NoArea({ onSeeded }) {
  return (
    <div className="pc">
      <div className="empty">
        <div className="empty-title">This change isn't mapped to an area yet</div>
        <p className="muted">
          Flashback finds history by area: add a <strong>component</strong> to this issue, or a label like <code>area:checkout-api</code>. Admins can map whole projects in
          Flashback settings.
        </p>
        <details>
          <summary>New here? Load the demo scenario</summary>
          <p className="muted small">Creates Stagedoor, a fictional concert-ticketing team: two projects, incidents, runbooks and postmortems, all labelled as demo data.</p>
          <SeedRunner onDone={(s) => s.heroKey && router.navigate(`/browse/${s.heroKey}`)} />
        </details>
      </div>
    </div>
  );
}

function Notice({ n, placed = false }) {
  const ref = useRef(null);
  // a placed message appears where the click was; keep it in view if the list shifted under it
  useEffect(() => {
    if (placed) ref.current?.scrollIntoView?.({ block: 'nearest', behavior: 'smooth' });
  }, [placed, n]);
  return (
    <div ref={ref} className={`notice ${n.tone}${placed ? ' notice-placed' : ''}`} role={n.tone === 'error' ? 'alert' : 'status'}>
      {n.text}
      {n.retry && <> <button className="link" onClick={n.retry}>Try again</button></>}
      {n.detail && <details className="small error-detail"><summary>Details</summary>{n.detail}</details>}
    </div>
  );
}
