// Demo reset: delete an old page, or set it aside when that isn't possible. Pure (the calls come in), so it is tested.
const pause = (ms) => new Promise((done) => setTimeout(done, ms));

/** 404: already gone. 403: not allowed here. 5xx: the server's own hiccup, so one more try before setting it aside. */
export async function deleteOr(del, setAside, wait = () => pause(1000)) {
  for (let tries = 0; ; tries++) {
    try {
      return await del();
    } catch (e) {
      if (e.status === 404) return null;
      if (e.status >= 500 && tries === 0) await wait();
      else if (e.status === 403 || e.status >= 500) return setAside();
      else throw e;
    }
  }
}
