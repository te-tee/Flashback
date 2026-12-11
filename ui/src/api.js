import { invoke } from '@forge/bridge';

/** Call a resolver; resolvers return { ok, data | error } so failures surface as readable messages. */
export async function call(name, payload) {
  const res = await invoke(name, payload);
  if (!res?.ok) throw Object.assign(new Error(res?.error ?? 'Something went wrong'), { user: !!res?.user });
  return res.data;
}
