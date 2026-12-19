// R50 dashboard gadget settings: projects the person can browse, read as them, for the project picker.
import { jira, route } from './data/http.js';

export async function gadgetProjects() {
  const res = await jira.get(route`/rest/api/3/project/search?maxResults=100&orderBy=name&action=browse`);
  return (res?.values ?? []).filter((p) => p?.key && p?.name).map((p) => ({ key: String(p.key), name: String(p.name) })).slice(0, 100);
}
