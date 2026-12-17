globalThis.App = globalThis.App || {};

globalThis.App.Store = (() => {
  const STATE_KEY = 'releaseradar';
  const VALID_THEMES = new Set(['light', 'dark', 'device']);
  const VALID_UNITS = new Set(['seconds', 'minutes', 'hours']);

  const isNonNegativeInt = (val) => Number.isInteger(val) && val >= 0;

  function createDefaultState() {
    return {
      projects: [],
      apiKey: '',
      theme: 'device',
      refreshRate: 60,
      refreshUnit: 'minutes',
      newLabelPeriod: 7,
    };
  }

  function normalizeState(raw) {
    const defaults = createDefaultState();
    if (!raw || typeof raw !== 'object') return defaults;

    const projects = Array.isArray(raw.projects)
      ? raw.projects
          .filter(
            (p) =>
              p &&
              typeof p.owner === 'string' &&
              p.owner.trim() &&
              typeof p.name === 'string' &&
              p.name.trim(),
          )
          .map((p) => ({ owner: p.owner.trim(), name: p.name.trim() }))
      : [];

    return {
      projects,
      apiKey: typeof raw.apiKey === 'string' ? raw.apiKey : '',
      theme: VALID_THEMES.has(raw.theme) ? raw.theme : 'device',
      refreshRate: isNonNegativeInt(raw.refreshRate) ? raw.refreshRate : 60,
      refreshUnit: VALID_UNITS.has(raw.refreshUnit) ? raw.refreshUnit : 'minutes',
      newLabelPeriod: isNonNegativeInt(raw.newLabelPeriod) ? raw.newLabelPeriod : 7,
    };
  }

  function readStoredState() {
    try {
      return normalizeState(JSON.parse(localStorage.getItem(STATE_KEY)));
    } catch {
      return createDefaultState();
    }
  }

  const state = readStoredState();

  const getRepoKey = (owner, name) => `${owner.toLowerCase()}/${name.toLowerCase()}`;
  let projectMap = new Map();

  function rebuildProjectMap() {
    projectMap = new Map();
    for (const p of state.projects) {
      projectMap.set(getRepoKey(p.owner, p.name), p);
    }
  }

  rebuildProjectMap();

  let saveHandle = null;

  function saveState() {
    if (saveHandle) cancelIdleCallback(saveHandle);
    saveHandle = requestIdleCallback(() => {
      localStorage.setItem(STATE_KEY, JSON.stringify(state));
      saveHandle = null;
    });
  }

  function reloadFromStorage() {
    if (saveHandle) {
      cancelIdleCallback(saveHandle);
      saveHandle = null;
    }
    Object.assign(state, readStoredState());
    rebuildProjectMap();
  }

  function isValidApiKey(key) {
    if (!key) return true;
    return (
      key.startsWith('ghp_') ||
      key.startsWith('gho_') ||
      key.startsWith('ghu_') ||
      key.startsWith('ghs_') ||
      key.startsWith('ghr_') ||
      key.startsWith('github_pat_')
    );
  }

  function addRepo(owner, name) {
    const p = { owner, name };
    state.projects.push(p);
    projectMap.set(getRepoKey(owner, name), p);
    saveState();
  }

  function removeRepo(owner, name) {
    const key = getRepoKey(owner, name);
    const p = projectMap.get(key);
    if (p) {
      projectMap.delete(key);
      const index = state.projects.indexOf(p);
      if (index !== -1) {
        state.projects.splice(index, 1);
      }
      saveState();
    }
  }

  function repoExists(owner, name) {
    return projectMap.has(getRepoKey(owner, name));
  }

  function updateSettings({ apiKey, refreshRate, refreshUnit, newLabelPeriod, theme }) {
    if (apiKey !== undefined) state.apiKey = apiKey;
    if (refreshRate !== undefined) state.refreshRate = refreshRate;
    if (refreshUnit !== undefined) state.refreshUnit = refreshUnit;
    if (newLabelPeriod !== undefined) state.newLabelPeriod = newLabelPeriod;
    if (theme !== undefined) state.theme = theme;
    saveState();
  }

  function parseImportProjects(projects) {
    if (!Array.isArray(projects)) return null;

    const normalized = [];
    for (const p of projects) {
      if (typeof p?.owner !== 'string' || typeof p?.name !== 'string') return null;
      const owner = p.owner.trim();
      const name = p.name.trim();
      if (!owner || !name) return null;
      normalized.push({ owner, name });
    }
    return normalized;
  }

  function isValidImportSettings(data) {
    if (data.theme !== undefined && !VALID_THEMES.has(data.theme)) return false;
    if (data.refreshUnit !== undefined && !VALID_UNITS.has(data.refreshUnit)) return false;
    if (data.refreshRate !== undefined && !isNonNegativeInt(data.refreshRate)) return false;
    if (data.newLabelPeriod !== undefined && !isNonNegativeInt(data.newLabelPeriod)) return false;
    return true;
  }

  function importConfig(data) {
    if (!data || typeof data !== 'object' || !isValidImportSettings(data)) return false;
    const normalizedProjects = parseImportProjects(data.projects);
    if (!normalizedProjects) return false;

    state.projects = normalizedProjects;
    rebuildProjectMap();

    if (data.theme !== undefined) state.theme = data.theme;
    if (data.refreshRate !== undefined) state.refreshRate = data.refreshRate;
    if (data.refreshUnit !== undefined) state.refreshUnit = data.refreshUnit;
    if (data.newLabelPeriod !== undefined) state.newLabelPeriod = data.newLabelPeriod;

    saveState();
    return true;
  }

  return {
    state,
    reloadFromStorage,
    isValidApiKey,
    addRepo,
    removeRepo,
    repoExists,
    updateSettings,
    importConfig,
  };
})();
