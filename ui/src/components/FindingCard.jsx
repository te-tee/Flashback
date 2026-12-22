import React, { forwardRef, useState } from 'react';
import { router } from '@forge/bridge';
import { fmtDate } from '../format.js';
import { ReportToSign } from './SealedReport.jsx';
import { PREMORTEM_PLAN_MAX, premortemPlan, premortemReason, premortemText } from '../../../src/engine/premortem.js';

// the engine's match words, where a plainer one reads better on the card
const MATCH = { 'exact guard': 'the lesson’s own rule' };
const LEVEL = { must: 'Blocker', should: 'Review' };

function Evidence({ e }) {
  const open = () => {
    if (e.type === 'incident' || e.type === 'issue') router.open(`/browse/${e.key}`);
    else if (e.url) router.open(e.url);
  };
  const clickable = e.type === 'incident' || e.type === 'issue' || e.url;
  return clickable ? (
    <button className="chip chip-link" onClick={open} title={e.label}>
      {e.type === 'page' ? e.label : e.key}
    </button>
  ) : (
    <span className="chip" title={e.label}>{e.label}</span>
  );
}

/** R7 spike: a pre-mortem instead of a justification. One prompt (the finding above already shows the incident and the
 *  lesson) and one question: what is the plan if it happens again. The last plan signed for this incident is offered as
 *  a quote with "Use this plan", never pre-filled: a signed record always starts from the signer's own choice. */
function PremortemForm({ f, p, expected, tally, busy, locked, onAck, onCancel }) {
  const last = f.lastPlan ?? null;
  const [plan, setPlan] = useState('');
  const checked = premortemPlan(plan);
  const id = `pp-${f.id}`;
  return (
    <form
      className="ack-form premortem-form"
      onSubmit={(ev) => {
        ev.preventDefault();
        if (checked.error) return;
        onAck(f, premortemReason({ incidentKey: p.incidentKey, text: checked.text }), { premortem: premortemText(p), planFor: p.incidentKey, plan: checked.text });
      }}
    >
      {expected ? (
        <ReportToSign x={expected} plan={plan} tally={tally} area={p.area ?? 'this area'} />
      ) : (
        <div className="premortem">
          <p className="premortem-k">Pre-mortem</p>
          <p className="premortem-if">{p.prompt}</p>
        </div>
      )}
      <label className="premortem-label" htmlFor={id}>What's the plan? How would you notice, and what would you do?</label>
      {last && plan !== last.text && (
        <div className="premortem-reuse small">
          <span className="muted">Last plan for {p.incidentKey}{last.byName ? `, signed by ${last.byName}` : ''}{last.issueKey ? ` on ${last.issueKey}` : ''}:</span>{' '}
          “{last.text}”{' '}
          <button type="button" className="link small" onClick={() => setPlan(last.text)}>Use this plan</button>
        </div>
      )}
      <textarea id={id} aria-describedby={`${id}-h`} value={plan} onChange={(e) => setPlan(e.target.value)} rows={2} maxLength={PREMORTEM_PLAN_MAX} autoFocus placeholder="e.g. Queue-lag alert fires → switch confirmations to the backup sender" />
      <span id={`${id}-h`} className={`small${checked.error ? ' muted' : ''}`}>{checked.error ?? expected ? 'Signed with your name and sealed on this change. It opens if an incident is linked to it.' : 'Signed with your name and kept in the ledger. The team sees this plan next to the outcome.'}</span>
      <div className="actions">
        <button className="btn btn-primary" type="submit" disabled={locked || !!checked.error}>{busy ? 'Saving…' : 'Sign and accept risk'}</button>
        <button className="btn btn-subtle" type="button" onClick={onCancel}>Cancel</button>
      </div>
    </form>
  );
}

/** R8: "this lesson is enforced now". Names the shipped change; picks lessons only when the finding quotes several. */
function BuiltInForm({ f, busy, locked, onBuiltIn, onCancel }) {
  const lines = f.lessonLines;
  const [change, setChange] = useState('');
  const [pick, setPick] = useState(lines);
  const key = change.trim().toUpperCase();
  const ok = /^[A-Z][A-Z0-9]*-\d+$/.test(key) && pick.length > 0;
  const id = `bi-${f.id}`;
  const shown = (t) => t.split(/\s*[—–]\s*(?:guard|touches)\s*:/i)[0];
  return (
    <form className="ack-form builtin-form" onSubmit={(ev) => { ev.preventDefault(); if (ok) onBuiltIn(f, key, pick); }}>
      <label className="premortem-label" htmlFor={id}>Which shipped change now enforces {lines.length > 1 ? 'these lessons' : 'this lesson'}?</label>
      <input id={id} className="builtin-key" value={change} onChange={(e) => setChange(e.target.value)} placeholder="e.g. TIX-52" autoFocus autoComplete="off" spellCheck={false} />
      {lines.length > 1 && (
        <fieldset className="builtin-pick">
          <legend className="small muted">Which lessons</legend>
          {lines.map((t) => (
            <label key={t} className="small">
              <input type="checkbox" checked={pick.includes(t)} onChange={(e) => setPick((p) => (e.target.checked ? [...p, t] : p.filter((x) => x !== t)))} /> {shown(t)}
            </label>
          ))}
        </fieldset>
      )}
      <span className="muted small">It must be Done. Flashback stops flagging it, and brings it back if the area breaks again.</span>
      <div className="actions">
        <button className="btn btn-primary" type="submit" disabled={locked || !ok}>{busy ? 'Saving…' : 'Mark built in'}</button>
        <button className="btn btn-subtle" type="button" onClick={onCancel}>Cancel</button>
      </div>
    </form>
  );
}

const FindingCard = forwardRef(function FindingCard({ finding: f, mark = '', onHover, busy, locked = busy, onFix, onAck, onBuiltIn, premortem, expected = null, tally = null, confirmed = null, readOnly = false }, ref) {
  const [acking, setAcking] = useState(false);
  const [building, setBuilding] = useState(false);
  const [reason, setReason] = useState('');

  return (
    <article
      ref={ref}
      className={`finding finding-${f.level} ${mark}${f.fresh ? ' is-fresh' : ''}`}
      onMouseEnter={() => onHover?.(f)}
      onMouseLeave={() => onHover?.(null)}
      onFocus={() => onHover?.(f)}
      onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && onHover?.(null)}
    >
      <div className="finding-top">
        {/* waits for something outside this change: still blocks, but honest about it */}
        <span className={`level level-${f.level}`}>{f.waitsFor?.length && f.level === 'must' ? 'Waiting on' : LEVEL[f.level]}</span>
        <h3 className="finding-title">{f.title}</h3>
        {f.fresh && <span className="fresh-badge" title="Written in Flashback in the last 24 hours">New lesson</span>}
      </div>
      <p className="finding-detail">{f.detail}</p>
      {f.quotes && (
        <ul className="quotes">
          {f.quotes.map((q) => (
            <li key={q}>“{q}”</li>
          ))}
        </ul>
      )}
      {f.guardsHeld?.length > 0 && (
        <p className="small guard-held" role="note">
          ✓ {f.guardsHeld.map((g) => g.text).join(', ')} now holds{f.guardsHeld[0].actual ? ` (set to ${f.guardsHeld[0].actual})` : ''}. The rest of the lesson still applies, so it stays a review item.
        </p>
      )}
      {f.approvedBy && <p className="muted small approved-by">Approved by {f.approvedBy.byName} in Flashback · {fmtDate(f.approvedBy.at)}</p>}
      {f.ackIgnored && <p className="small integrity-note" role="note">⚠ {f.ackIgnored.note}</p>}
      {/* R47: an acceptance covers what the person saw; it is kept on record, and the card says what is new */}
      {f.staleAck && (
        <p className="small stale-ack" role="note">
          <strong>Accepted before, no longer counts.</strong> {f.staleAck.byName} accepted {f.staleAck.was ? `“${f.staleAck.was}”` : 'this'} on {fmtDate(f.staleAck.at)}: “{f.staleAck.reason}”. New since then: {f.staleAck.added.join(', ')}.
        </p>
      )}
      {f.escalatedBy && <p className="muted small">Raised to a blocker because this area has recent incident history.</p>}
      {f.evidence?.length > 0 && (
        <div className="evidence">
          {/* R17: how this finding matched the change, in the same words Rovo/MCP get */}
          {f.matchedBy && <span className="matched-by small muted">Matched by {MATCH[f.matchedBy] ?? f.matchedBy}</span>}
          {f.evidence.map((e) => (
            <Evidence key={`${e.type}-${e.key}`} e={e} />
          ))}
        </div>
      )}

      {f.guard?.matched && f.guard.matched !== `${f.guard.text.split(' ')[0]} = ${f.guard.actual}` && (
        <p className="small guard-echo">In this change: <code>{f.guard.matched}</code></p>
      )}
      {readOnly ? null : confirmed ? (
        // R13b: the action landed; the card says so for a moment, then folds away
        <div className="actions"><span className="small fix-done" role="status">{confirmed}</span></div>
      ) : building ? (
        <BuiltInForm f={f} busy={busy} locked={locked} onBuiltIn={onBuiltIn} onCancel={() => setBuilding(false)} />
      ) : acking && premortem ? (
        <PremortemForm f={f} p={premortem} expected={expected} tally={tally} busy={busy} locked={locked} onAck={onAck} onCancel={() => setAcking(false)} />
      ) : acking ? (
        <form
          className="ack-form"
          onSubmit={(ev) => {
            ev.preventDefault();
            onAck(f, reason);
          }}
        >
          <label className="small" htmlFor={`r-${f.id}`}>Why is this risk acceptable? Your name and reason go into the risk ledger.</label>
          <textarea id={`r-${f.id}`} aria-describedby={`rh-${f.id}`} value={reason} onChange={(e) => setReason(e.target.value)} rows={2} maxLength={500} autoFocus placeholder="e.g. Seat locks are already checked by order id since TIX-12" />
          <span id={`rh-${f.id}`} className="muted small">{reason.trim().length < 5 ? 'At least 5 characters, in your own words.' : 'Recorded with your name; it cannot be edited later.'}</span>
          <div className="actions">
            <button className="btn btn-primary" type="submit" disabled={locked || reason.trim().length < 5}>{busy ? 'Saving…' : 'Accept risk'}</button>
            <button className="btn btn-subtle" type="button" onClick={() => setAcking(false)}>Cancel</button>
          </div>
        </form>
      ) : (
        <div className="actions">
          {f.fix && f.fixCooling ? (
            <span className="small fix-done">
              ✓ {f.lastFix.detail ?? 'Done'} · {fmtDate(f.lastFix.at)}.{' '}
              {f.waitsFor?.length ? `Clears when ${f.waitsFor.join(', ')} ${f.waitsFor.length > 1 ? 'are' : 'is'} done.` : ''}
            </span>
          ) : f.fix && (
            <button className="btn btn-primary" onClick={() => onFix(f)} disabled={locked}>
              {busy ? 'Working…' : f.lastFix && f.fix.clears === false ? `${f.fix.label} again` : f.fix.label}
            </button>
          )}
          {f.canAcknowledge && (
            <button className="btn btn-subtle" onClick={() => setAcking(true)} disabled={locked}>
              Accept risk…
            </button>
          )}
          {f.lessonLines?.length > 0 && onBuiltIn && (
            <button className="link small builtin-link" onClick={() => setBuilding(true)} disabled={locked}>
              Already built in?
            </button>
          )}
          {!f.fix && !f.canAcknowledge && !f.lessonLines?.length && (
            <span className="muted small">{f.waitsFor?.length ? `Clears when ${f.waitsFor.join(', ')} ${f.waitsFor.length > 1 ? 'are' : 'is'} resolved.` : 'Resolve the linked item to clear this.'}</span>
          )}
          {f.checkId === 'unfinished-dependency' && (
            <span className="muted small fix-hint">Not really blocked? Remove the “is blocked by” link on this issue.</span>
          )}
        </div>
      )}
    </article>
  );
});

export default FindingCard;
