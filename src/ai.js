import { jira, route } from './data/http.js';
import { adfToText } from './data/adf.js';
import { lessonsMaterial } from './lessons.js';
import { assertIssueKey } from './service.js';
import { LESSON_SYSTEM, causeSettings, lessonsPrompt, parseLessons, draftLines } from './engine/aiLessons.js';

// R33: Claude through Forge LLMs drafts an incident's lessons, and a guard where a causing change set a value. The model
// runs on Atlassian's platform, so nothing leaves it and the app stays Runs on Atlassian. Everything degrades to "no
// AI": the writer works the same by hand. Nothing is saved here: the person edits, sees the dry run and approves.

let impl = null; // tests put a stand-in here
let cached = null; // { at, model }
const TTL = 5 * 60 * 1000;
export const __setLlmForTests = (x) => ((impl = x), (cached = null));
const llm = async () => impl ?? import('@forge/llm');

/** Prefer a Sonnet, then a Haiku, then any active model. */
export function pickModel(models = []) {
  const active = models.filter((m) => m?.status === 'active' && m.model);
  const of = (c) => active.filter((m) => m.class === c || m.model.includes(c)).sort((a, b) => (a.model < b.model ? 1 : -1))[0];
  return (of('sonnet') ?? of('haiku') ?? active[0])?.model ?? null;
}

/** Whether the model can be used now. Never throws. */
export async function aiStatus() {
  if (cached && Date.now() - cached.at < TTL) return { available: !!cached.model, model: cached.model };
  try {
    const { list } = await llm();
    cached = { at: Date.now(), model: pickModel((await list())?.models ?? []) };
  } catch (e) {
    console.warn('Forge LLMs not available:', e?.message ?? e);
    cached = { at: Date.now(), model: null };
  }
  return { available: !!cached.model, model: cached.model };
}

const textOf = (res) => {
  const c = res?.choices?.[0]?.message?.content;
  return typeof c === 'string' ? c : (c ?? []).map((x) => (typeof x === 'string' ? x : x?.text ?? '')).join('');
};

/** Drafts for the lessons box, read as the user (they must be able to see the incident and its causes). */
export async function draftLessonsAi(incidentKey) {
  const key = assertIssueKey(incidentKey);
  const status = await aiStatus();
  if (!status.available) return { available: false, reason: 'Forge LLMs are not available on this site yet. Write the lessons by hand, or ask the Flashback agent in Rovo.' };
  const material = await lessonsMaterial(key);
  const causes = await Promise.all(
    (material.causedBy ?? []).slice(0, 3).map(async (c) => {
      const i = await jira.get(route`/rest/api/3/issue/${c.key}?fields=description`).catch(() => null);
      return { key: c.key, description: adfToText(i?.fields?.description) };
    }),
  );
  material.causeSettings = causeSettings(causes);
  const { chat } = await llm();
  const res = await chat({
    model: status.model,
    messages: [
      { role: 'system', content: [{ type: 'text', text: LESSON_SYSTEM }] },
      { role: 'user', content: [{ type: 'text', text: lessonsPrompt(material) }] },
    ],
    temperature: 0,
    max_completion_tokens: 2000, // four lessons with quotes and guards; 700 could cut the JSON off
  });
  const { lessons, dropped } = parseLessons(textOf(res), material);
  // counts only, never the words: enough to see why a draft came back empty
  console.info('lesson draft', JSON.stringify({ model: status.model, finish: res?.choices?.[0]?.finish_reason ?? null, chars: textOf(res).length, kept: lessons.length, dropped }));
  return { available: true, model: status.model, lessons, dropped, text: draftLines(lessons) };
}
