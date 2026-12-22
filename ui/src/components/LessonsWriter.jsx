import React, { useEffect, useId, useState } from 'react';
import { router } from '@forge/bridge';
import { call } from '../api.js';
import { fmtDate } from '../format.js';
import { guardedLines } from '../../../src/engine/guards.js';

// Learning loop (M12) on a resolved incident: write (or have Rovo draft) the lessons, review, then save under your
// name. Flashback quotes them on every new change in the area. Works without Rovo: the textarea is the whole flow.

const BULLET = /^\s*(?:[-*•‣–]|\d{1,2}[.)]|\[\s?[x ]?\s?\])\s*/i;
const toItems = (text) => [...new Set(text.split(/\r?\n/).map((l) => l.replace(BULLET, '').replace(/\s+/g, ' ').trim()).filter(Boolean))];

export default function LessonsWriter({ incidentKey, lessons, rovoOn, onAsk, onSaved }) {
  const { existing, resolved, area, page } = lessons;
  const ownLessons = page ? existing.filter((l) => l.pageTitle === page.title).map((l) => l.text) : [];
  const [stage, setStage] = useState('idle'); // idle | edit | confirm
  const [text, setText] = useState(ownLessons.join('\n'));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const fieldId = useId();
  const items = toItems(text);
  const guarded = guardedLines(items);
  const dry = useDryRun(stage !== 'idle' ? guarded : []);
  // R33: Claude on Forge LLMs drafts from the incident's facts; hidden when the model isn't available on the site
  const [ai, setAi] = useState(null); // null | { available } | { drafting } | { note }
  useEffect(() => {
    if (!resolved || !area) return;
    call('aiStatus').then((s) => setAi(s?.available ? { available: true } : null), () => setAi(null));
  }, [resolved, area]);
  const draftAi = async () => {
    setAi({ available: true, drafting: true });
    setError(null);
    try {
      const r = await call('draftLessonsAi', {});
      if (!r.available || !r.lessons?.length) {
        setAi({ available: true, note: r.reason ?? 'The draft had nothing grounded in this incident’s facts. Write the lessons by hand.' });
        return;
      }
      setText(r.text);
      setStage('edit');
      const guards = r.lessons.filter((l) => l.guard).length;
      const who = r.simulated ? 'Sandbox: a fixed stand-in for Claude, put through the same checks as a real draft' : 'Drafted by Claude on Atlassian';
      setAi({ available: true, note: `${who}, from ${incidentKey}’s own facts${guards ? `, with ${guards} checkable rule${guards > 1 ? 's' : ''} from the setting that caused it` : ''}${r.dropped ? `; ${r.dropped} ungrounded line${r.dropped > 1 ? 's' : ''} dropped` : ''}. Edit before you save: you approve, rules decide.` });
    } catch (e) {
      setAi({ available: true, note: e.message });
    }
  };

  const save = async () => {
    setBusy(true);
    setError(null);
    try {
      const r = await call('saveLessons', { items });
      setStage('idle');
      onSaved?.(r);
    } catch (e) {
      setError(e.message);
      setStage('edit');
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="lessons" aria-labelledby={`${fieldId}-title`}>
      <h3 id={`${fieldId}-title`} className="section-title">Lessons from this incident</h3>
      {existing.length > 0 ? (
        <ul className="quotes lessons-list">
          {existing.map((l) => (
            <li key={l.text}>
              “{l.shown ?? l.text}”
              {(l.guard || l.builtIn) && (
                <span className="lesson-tags">
                  {l.guard && <span className="chip lesson-tag">Checked: {l.guard}</span>}
                  {l.builtIn && <span className="chip lesson-tag">Built in by {l.builtIn.changeKey} · {fmtDate(l.builtIn.at)}</span>}
                </span>
              )}
              <span className="muted small block">
                {l.approvedBy ? `Approved by ${l.approvedBy.byName} in Flashback · ${fmtDate(l.approvedBy.at)}` : l.pageTitle}
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="muted small">No lessons written yet. Until there are, the next change in {area ?? 'this area'} only learns that it broke, not what to do differently.</p>
      )}

      {!area ? (
        <p className="muted small">Set a component (area) on this incident so its lessons reach the next change there.</p>
      ) : !resolved ? (
        <p className="muted small">Resolve the incident first, then write what the next change in {area} should do differently.</p>
      ) : stage === 'idle' ? (
        <div className="actions">
          <button className={`btn ${existing.length ? 'btn-subtle' : 'btn-primary'}`} onClick={() => setStage('edit')}>{page ? 'Edit the lessons' : existing.length ? 'Add a lesson' : 'Write the lessons'}</button>
          {ai?.available && !page && (
            <button className="btn btn-subtle" disabled={ai.drafting} onClick={draftAi}>{ai.drafting ? 'Drafting…' : 'Draft from the facts with AI'}</button>
          )}
          {ai?.note && <p className="small ai-note">{ai.note}</p>}
          {rovoOn && (
            <button className="btn btn-subtle" onClick={() => onAsk(`Help me write the lessons for ${incidentKey}`)}>Draft with Flashback in Rovo</button>
          )}
          {page?.url && (
            <button className="link small" onClick={() => router.open(page.url)}>Open “{page.title}”</button>
          )}
        </div>
      ) : stage === 'edit' ? (
        <div className="ack-form">
          <label htmlFor={fieldId} className="small">
            One lesson per line: what should the next change in <strong>{area}</strong> do differently? (1 to 6)
          </label>
          <textarea id={fieldId} rows={5} value={text} onChange={(e) => setText(e.target.value)} placeholder="Alert when the webhook queue is older than 5 minutes" />
          {!text.trim() && (
            // a blank box stalls first-time users: one click fills a realistic line they can edit
            <button type="button" className="link small lessons-example" onClick={() => setText(exampleLesson(area))}>Try an example</button>
          )}
          <details className="small muted guard-hint">
            <summary>Make a lesson checkable (optional)</summary>
            End the line with a rule, and Flashback blocks any later change that breaks it:
            <ul className="guard-kinds">
              <li><strong>A setting:</strong> <code>— guard: seat_hold_minutes &gt;= 5</code></li>
              <li><strong>Code in a pull request:</strong> <code>— guard: code "release_seat(" needs "is_unpaid"</code> or <code>— guard: code never "SELECT *"</code></li>
              <li><strong>A label on the change:</strong> <code>— guard: needs label pci-reviewed</code></li>
            </ul>
          </details>
          {ai?.note && <p className="small ai-note">{ai.note}</p>}
          <DryRun dry={dry} />
          {error && <div className="notice error" role="alert">{error}</div>}
          <div className="actions">
            <button className="btn btn-primary" onClick={() => setStage('confirm')} disabled={!items.length}>Review</button>
            <button className="btn btn-subtle" onClick={() => { setStage('idle'); setError(null); }}>Cancel</button>
          </div>
        </div>
      ) : (
        <div className="ack-form" role="group" aria-label="Confirm lessons">
          <p className="small">
            Save {items.length === 1 ? 'this lesson' : `these ${items.length} lessons`} to Confluence under your name? Flashback will quote {items.length === 1 ? 'it' : 'them'} on every new change in <strong>{area}</strong>, and records that you approved {items.length === 1 ? 'it' : 'them'}.
          </p>
          <ol className="lessons-preview">
            {items.map((t) => (
              <li key={t}>{t}</li>
            ))}
          </ol>
          <DryRun dry={dry} />
          <div className="actions">
            <button className="btn btn-primary" onClick={save} disabled={busy}>{busy ? 'Saving…' : 'Save lessons'}</button>
            <button className="btn btn-subtle" onClick={() => setStage('edit')} disabled={busy}>Back to editing</button>
          </div>
        </div>
      )}
    </section>
  );
}

/**
 * R17: while a guard is being written, what it would have done to the area's past changes. Debounced, read only, and
 * dropped if the text changed in the meantime (a stale answer never shows under newer text).
 */
function useDryRun(lines) {
  const [dry, setDry] = useState(null);
  const key = lines.join('\n');
  useEffect(() => {
    if (!key) return setDry(null);
    let live = true;
    const t = setTimeout(() => {
      call('lessonDryRun', { items: key.split('\n') })
        .then((r) => live && setDry(r))
        .catch(() => live && setDry(null));
    }, 500);
    return () => {
      live = false;
      clearTimeout(t);
    };
  }, [key]);
  return key ? dry : null;
}

function DryRun({ dry }) {
  if (!dry?.results?.length) return null;
  return (
    <div className="dry-run" role="status" aria-live="polite">
      {dry.results.map((r) =>
        r.guardError ? (
          <p key={r.line} className="small dry-error">{r.guardError}</p>
        ) : (
          <div key={r.line} className="dry-item">
            <p className="small"><span className="chip lesson-tag">Dry run: {r.guard}</span> {r.text}</p>
            {r.flagged.length > 0 && (
              <ul className="dry-changes">
                {r.flagged.map((f) => (
                  <li key={f.key} className="small">
                    <button className="link small" onClick={() => router.open(`/browse/${f.key}`)}>{f.key}</button>{' '}
                    <span className="muted">{f.summary}</span>
                    {f.matched && <> · <code>{f.matched}</code></>}
                    {f.caused.length > 0 && (
                      <> · <span className="dry-caused">caused {f.caused.map((k, i) => (
                        <React.Fragment key={k}>{i ? ', ' : ''}<button className="link small" onClick={() => router.open(`/browse/${k}`)}>{k}</button></React.Fragment>
                      ))}</span></>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>
        ),
      )}
    </div>
  );
}

/** A realistic first lesson to edit, not to keep as is: names the area and one measurable signal. */
export function exampleLesson(area) {
  // ends with a guard so the R17 dry-run shows right away what such a rule would have caught
  return `Any change that adds a queue or background job in ${area ?? 'this area'} must alert when its oldest item is older than 5 minutes. — guard: queue_alert_minutes <= 5`;
}
