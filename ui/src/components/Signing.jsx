import React, { useEffect, useState } from 'react';
import { call } from '../api.js';

// R27: tamper evidence is only real when the ledger key is set. Say which, and give the one command that turns it on.
export default function Signing() {
  const [on, setOn] = useState(null);
  useEffect(() => void call('getSettings').then((s) => setOn(!!s.signing), () => setOn(null)), []);
  if (on === null) return null;
  return (
    <section className="card">
      <h3 className="section-title">Signed decision records: {on ? 'on' : 'off'}</h3>
      {on ? (
        <p className="muted small">Every fix, accepted risk and release is signed with a key only the app holds and chained to the entry before it. An edit made outside Flashback breaks the chain, and the forged entry stops counting.</p>
      ) : (
        <>
          <p className="small">Accepted risks are recorded but not yet signed, so an edit made outside Flashback would not be detected. Turn signing on once per environment from the Forge CLI:</p>
          <pre className="small">forge variables set --encrypt FLASHBACK_LEDGER_KEY &lt;32 or more random characters&gt;</pre>
          <p className="muted small">The key is an encrypted Forge variable shared by the Jira and Confluence installations, so both verify the same records. It is never logged or shown.</p>
        </>
      )}
    </section>
  );
}
