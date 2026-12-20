import { runCheck } from './service.js';
import { runAsApp, runAsUser } from './data/http.js';
import { autoCheckKey } from './engine/autocheck.js';

// R29 trigger: avi:jira:created:issue and avi:jira:updated:issue. Re-checks the change as the app (a trigger has no
// user) and lets runCheck write the indexed verdict property, which it rewrites only when the verdict changed. Nothing
// else is written and nothing is shown to anyone: the panel still reads as the viewer.
export async function onIssueChanged(event) {
  const key = autoCheckKey(event);
  if (!key) return;
  runAsApp();
  try {
    await runCheck(key);
  } catch (e) {
    console.warn('auto check skipped', key, e.message);
  } finally {
    runAsUser();
  }
}
