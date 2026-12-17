globalThis.App = globalThis.App || {};

globalThis.App.Github = (() => {
  const Store = globalThis.App.Store;

  const FETCH_LIMIT = 15;
  const REQUEST_TIMEOUT_MS = 15_000;
  const GITHUB_API = 'https://api.github.com/repos/';
  const cache = new Map();

  function processReleases(data) {
    let stable;
    let pre;

    for (const r of data) {
      if (r.prerelease) {
        if (!pre || r.published_at > pre.published_at) {
          pre = r;
        }
      } else if (!stable || r.published_at > stable.published_at) {
        stable = r;
      }
    }

    return { stable, pre };
  }

  async function fetchRepoData(owner, name, forceRefresh = false) {
    const cacheKey = `${owner.toLowerCase()}/${name.toLowerCase()}`;
    if (!forceRefresh && cache.has(cacheKey)) {
      return cache.get(cacheKey);
    }

    const headers = { Accept: 'application/vnd.github.v3+json' };
    if (Store.state.apiKey) headers.Authorization = `token ${Store.state.apiKey}`;

    const encodedOwner = encodeURIComponent(owner);
    const encodedName = encodeURIComponent(name);

    let res;
    try {
      res = await fetch(`${GITHUB_API}${encodedOwner}/${encodedName}/releases?per_page=${FETCH_LIMIT}`, {
        headers,
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      });
    } catch (err) {
      if (err instanceof DOMException && err.name === 'TimeoutError') {
        throw new Error('Request timed out.', { cause: err });
      }
      throw err;
    }

    if (res.status === 403) throw new Error('API Rate Limit. Add Token in Settings.');
    if (res.status === 404) throw new Error('Repository not found.');
    if (!res.ok) throw new Error(`Error (${res.status})`);

    const data = await res.json();
    let { stable, pre } = processReleases(data);

    if (!stable) {
      try {
        const stableRes = await fetch(`${GITHUB_API}${encodedOwner}/${encodedName}/releases/latest`, {
          headers,
          signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
        });
        if (stableRes.ok) stable = await stableRes.json();
      } catch {
        // Ignore missing latest release
      }
    }

    const result = { data, stable, pre };
    cache.set(cacheKey, result);
    return result;
  }

  return { fetchRepoData };
})();
