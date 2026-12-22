import React from 'react';
import { router } from '@forge/bridge';
import stories from '../proof/stories.json';

// Two true stories, from public records (ui/src/proof/stories.json, checked by test/stories.test.js). The first shows
// the problem; Flashback was not there and we don't say it would have stopped it. The second is a line our rule stops.

const day = (iso) => new Date(`${iso}T12:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
const Source = ({ url, children }) => <a className="link" href={url} onClick={(e) => { e.preventDefault(); router.open(url); }}>{children}</a>;
const min = (hhmm) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3));

/** GitLab.com, one evening: the outage, the revert, and the same change going out again. */
export function GitLabStory() {
  const { first, second, gapMinutes, date } = stories.gitlab;
  const from = min(first.from);
  const span = min(second.to) - from;
  const w = (a, b) => `${((min(b) - min(a)) / span) * 100}%`;
  return (
    <article className="story">
      <p className="story-k">GitLab.com · {day(date)}</p>
      <h2 className="story-h">Reverted. An hour later, the same change went out again.</h2>
      <div className="story-line" role="img" aria-label={`Slow from ${first.from} to ${first.to}, quiet for ${gapMinutes} minutes, slow again from ${second.from} to ${second.to}, UTC`}>
        <span className="story-bad" style={{ width: w(first.from, first.to) }}>{first.minutes} min</span>
        <span className="story-ok" style={{ width: w(first.to, second.from) }}>{gapMinutes} min</span>
        <span className="story-bad story-again" style={{ width: w(second.from, second.to) }}>{second.minutes} min</span>
      </div>
      <p className="story-times small" aria-hidden="true"><span>{first.from}</span><span>{second.to} UTC</span></p>
      <p className="story-t">
        A change slowed one of GitLab’s canary servers. The team wrote it up, reverted it and paused deploys there. Then it was deployed again.
      </p>
      <p className="small muted story-src">Public records: <Source url={first.url}>first incident</Source>, <Source url={second.url}>second incident</Source></p>
    </article>
  );
}

/** Apache Airflow: one line, merged without the safeguard, fixed two years later. */
export function AirflowStory() {
  const a = stories.airflow;
  return (
    <article className="story">
      <p className="story-k">Apache Airflow · {day(a.added.date)}</p>
      <h2 className="story-h">{a.days} days to fix one line. Flashback stops it on day one.</h2>
      <div className="story-code">
        <p><span className="story-tag">Merged</span><code>{a.code}</code></p>
        <p className="is-fixed"><span className="story-tag">{day(a.fixed.date)}</span><code>{a.fixedCode}</code></p>
      </div>
      <p className="story-t">
        Without a timeout this call can wait forever, and it’s part of signing in. The fix says why: “{a.fixed.quote}”. A lesson written as one rule stops the first version.
      </p>
      <p className="small muted story-src">Public records: <Source url={a.added.url}>the line</Source>, <Source url={a.fixed.url}>the fix</Source></p>
    </article>
  );
}
