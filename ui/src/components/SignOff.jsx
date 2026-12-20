import React, { useState } from 'react';
import { router } from '@forge/bridge';
import { call } from '../api.js';
import { Verdict } from './Verdict.jsx';
import { pathToGo, signoffMarkdown } from '../../../src/engine/pathToGo.js';

// R34 Release sign-off: one page for the person who signs off the release. Decision first, then what blocks it, the
// risks accepted with their owners and signed plans, and how risks accepted in the same areas turned out before.
// Counts per change and per area, never per person.

const fmtDate = (iso) => (iso ? new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) : '');
const DECISION = { hold: { word: 'Hold', tone: 'bad' }, 'go-with-risks': { word: 'Go, with care', tone: 'care' }, go: { word: 'Go', tone: 'ok' } };

/** Confluence storage → plain HTML for the sandbox preview: status lozenges and panels become spans and divs. */
export const previewHtml = (body) =>
  String(body ?? '')
    .replace(/<ac:structured-macro ac:name="status"><ac:parameter ac:name="colour">(\w+)<\/ac:parameter><ac:parameter ac:name="title">([^<]*)<\/ac:parameter><\/ac:structured-macro>/g, (_, c, t) => `<span class="cf-status cf-${c.toLowerCase()}">${t}</span>`)
    .replace(/<ac:structured-macro ac:name="(\w+)"><ac:rich-text-body>/g, (_, k) => `<div class="cf-panel cf-${k}">`)
    .replace(/<\/ac:rich-text-body><\/ac:structured-macro>/g, '</div>');

export function SignOff({ state, onReload, IssueLink }) {
  const [version, setVersion] = useState('');
  const [pub, setPub] = useState({ busy: false, done: null, error: null });
  const [copy, setCopy] = useState({ done: false, text: null });
  if (!state.data) {
    if (state.error) return <p className="notice error">Couldn't build the sign-off. <button className="link" onClick={() => onReload()}>Try again</button></p>;
    return <p className="muted">Checking every change going out…</p>;
  }
  const v = state.data;
  const d = DECISION[v.decision];
  const path = pathToGo(v);
  // R49: Markdown for a chat or a PR. Clipboard first; where the frame refuses it, show the text selected to copy by hand.
  const copyMarkdown = async () => {
    const text = signoffMarkdown(v);
    try {
      await navigator.clipboard.writeText(text);
      setCopy({ done: true, text: null });
    } catch {
      setCopy({ done: false, text });
    }
  };
  const publish = async () => {
    setPub({ busy: true, done: null, error: null });
    try {
      setPub({ busy: false, done: await call('publishSignoff', { version: v.version }), error: null });
    } catch (e) {
      setPub({ busy: false, done: null, error: e.message });
    }
  };
  return (
    <div className="signoff">
      <div className="signoff-scope small">
        <span className="muted">Going out:</span>
        {v.versions?.length ? (
          <select
            value={version}
            aria-label="Which changes are going out"
            onChange={(e) => {
              setVersion(e.target.value);
              setPub({ busy: false, done: null, error: null });
              onReload({ version: e.target.value || null });
            }}
          >
            <option value="">All open changes in {v.projectKey}</option>
            {v.versions.map((x) => (
              <option key={x} value={x}>Fix version {x}</option>
            ))}
          </select>
        ) : (
          <strong>all open changes in {v.projectKey}</strong>
        )}
        {state.loading && <span className="muted"> · updating…</span>}
      </div>

      <section className={`signoff-decision signoff-${d.tone}`} aria-label="Decision">
        <p className="signoff-word">{d.word}</p>
        <p className="signoff-headline">{v.reason}</p>
        <p className="small signoff-counts">
          {v.counts.changes} changes · <span className="st-text-bad">{v.counts.blocked} blocked</span> · {v.counts.care} ship with care · <span className="st-text-ok">{v.counts.ready} ready</span> · {v.risks.length} accepted risk{v.risks.length === 1 ? '' : 's'}
        </p>
        {path && (
          <div className="path-to-go">
            <p className="small"><strong>Fewest steps to Go.</strong> {path.sentence}</p>
            <ol className="small">
              {path.steps.map((st) => (
                <li key={st.key}>
                  <IssueLink k={st.key} />: fix {st.fix === 1 ? 'this blocker' : `these ${st.fix} blockers`} ({st.blockers.join('; ') || 'a blocker is open'}), or move it to the next release.
                </li>
              ))}
            </ol>
          </div>
        )}
      </section>

      <h3 className="section-title">Changes</h3>
      <table className="signoff-table">
        <thead>
          <tr><th>Change</th><th>Verdict</th><th>What is open</th></tr>
        </thead>
        <tbody>
          {v.changes.map((c) => (
            <tr key={c.key}>
              <td><IssueLink k={c.key} /> <span className="muted small">{c.summary}</span>{c.area && <span className="block small muted">{c.area}</span>}</td>
              <td><Verdict verdict={c.verdict} compact /></td>
              <td className="small">{c.blockers.length ? c.blockers.map((b) => <span key={b} className="block st-text-bad">{b}</span>) : c.toReview ? `${c.toReview} to review` : 'Nothing open'}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <h3 className="section-title">Accepted risks</h3>
      {v.risks.length ? (
        <ul className="signoff-risks">
          {v.risks.map((r) => (
            <li key={`${r.key}-${r.title}`}>
              <IssueLink k={r.key} /> <strong>{r.byName}</strong> accepted “{r.title}”{r.at ? ` on ${fmtDate(r.at)}` : ''}.
              {r.plan ? <span className="block small">Signed plan: <q>{r.plan}</q></span> : <span className="block small st-text-bad">No signed plan. {r.reason ? <>Reason: <q>{r.reason}</q></> : null}</span>}
            </li>
          ))}
        </ul>
      ) : (
        <p className="small muted">No risk has been accepted on these changes.</p>
      )}

      <h3 className="section-title">How risks accepted in these areas turned out</h3>
      <ul className="signoff-record small">
        {v.record.map((t) => (
          <li key={t.area} className={t.warn ? 'is-warn' : undefined}>
            {t.sentence}
            {t.plans && <span className="block muted">{t.plans}.</span>}
          </li>
        ))}
      </ul>

      <div className="signoff-actions">
        <button className="btn btn-primary" onClick={publish} disabled={pub.busy || !!pub.done}>
          {pub.busy ? 'Publishing…' : pub.done ? 'Published ✓' : 'Publish to Confluence for the change board'}
        </button>
        <span className="small muted">Creates a page in {v.spaceKey ?? 'the areas’ space'} under your name, with every verdict and decision above.</span>
        <button className="btn btn-subtle" onClick={copyMarkdown}>{copy.done ? 'Copied ✓' : 'Copy as Markdown'}</button>
      </div>
      {copy.text && (
        <label className="small copy-fallback">
          Your browser blocked copying here. Select the text and copy it:
          <textarea readOnly rows={8} value={copy.text} onFocus={(e) => e.target.select()} autoFocus />
        </label>
      )}
      {pub.error && <p className="notice error small">{pub.error}</p>}
      {pub.done && (
        <div className="notice success small" role="status">
          {pub.done.simulated ? (
            <>
              ✓ In the sandbox nothing leaves your browser. On a site, this creates <strong>“{pub.done.page.title}”</strong> in Confluence.
              <details className="signoff-preview">
                <summary>Preview the page</summary>
                {/* the body is our own escaped storage format; Confluence macros render as plain blocks here */}
                <div className="signoff-page" dangerouslySetInnerHTML={{ __html: previewHtml(pub.done.body) }} />
              </details>
            </>
          ) : (
            <>
              ✓ Published <strong>“{pub.done.page.title}”</strong>.{' '}
              {pub.done.page.url && <button className="link" onClick={() => router.open(pub.done.page.url)}>Open in Confluence</button>}
            </>
          )}
        </div>
      )}
    </div>
  );
}
