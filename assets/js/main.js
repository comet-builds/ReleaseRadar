(() => {
  const Store = globalThis.App.Store;
  const UI = globalThis.App.UI;
  const Utils = globalThis.App.Utils;

  const apiKeyInput = document.getElementById('api-key-input');
  const apiKeyError = document.getElementById('api-key-error');
  const refreshValInput = document.getElementById('refresh-value-input');
  const refreshUnitSelect = document.getElementById('refresh-unit-select');
  const newLabelInput = document.getElementById('new-label-period-input');
  const newRepoInput = document.getElementById('new-repo-input');
  const newRepoError = document.getElementById('new-repo-error');
  const importError = document.getElementById('import-error');
  const addModal = document.getElementById('add-modal');
  const addRepoForm = document.getElementById('add-repo-form');
  const settingsModal = document.getElementById('settings-modal');
  const settingsForm = document.getElementById('settings-form');

  let refreshTimer = null;

  function setFieldError(input, errorEl, message) {
    if (message) {
      input.setAttribute('aria-invalid', 'true');
      errorEl.textContent = message;
      errorEl.classList.remove('hidden');
    } else {
      input.removeAttribute('aria-invalid');
      errorEl.textContent = '';
      errorEl.classList.add('hidden');
    }
  }

  function triggerRefresh(forceRefresh) {
    UI.refreshUI(forceRefresh).catch((err) => {
      console.error('Failed to refresh UI:', err);
    });
  }

  function setupAutoRefresh() {
    if (refreshTimer) clearInterval(refreshTimer);

    if (Store.state.refreshRate > 0) {
      let multiplier = 1000 * 60;
      if (Store.state.refreshUnit === 'seconds') multiplier = 1000;
      if (Store.state.refreshUnit === 'hours') multiplier = 1000 * 60 * 60;

      const ms = Store.state.refreshRate * multiplier;
      refreshTimer = setInterval(() => {
        triggerRefresh(true);
      }, ms);
    }
  }

  function manualRefresh() {
    triggerRefresh(true);
    setupAutoRefresh();
  }

  function handleAddRepoSubmit(e) {
    e.preventDefault();
    let val = newRepoInput.value.trim().replace(/\/$/, '');

    if (val.includes('github.com')) {
      const match = val.match(/github\.com\/([^/?#]+)\/([^/?#]+)/);
      if (match?.[1] && match?.[2]) {
        val = `${match[1]}/${match[2]}`;
      }
    }

    const parts = val.split('/');
    if (parts.length !== 2 || !parts[0] || !parts[1]) {
      setFieldError(
        newRepoInput,
        newRepoError,
        'Invalid format. Use "Owner/Repo" (e.g. microsoft/vscode) or a full GitHub URL.',
      );
      newRepoInput.focus();
      return;
    }

    if (Store.repoExists(parts[0], parts[1])) {
      setFieldError(newRepoInput, newRepoError, 'Repository is already tracked.');
      newRepoInput.focus();
      return;
    }

    Store.addRepo(parts[0], parts[1]);
    triggerRefresh(false);
    addModal.close();
  }

  function handleSettingsSubmit(e) {
    e.preventDefault();
    const newApiKey = apiKeyInput.value.trim();

    if (!Store.isValidApiKey(newApiKey)) {
      setFieldError(
        apiKeyInput,
        apiKeyError,
        'Invalid token format. It should start with "ghp_", "github_pat_", etc.',
      );
      apiKeyInput.focus();
      return;
    }

    let rVal = Number.parseInt(refreshValInput.value, 10);
    if (Number.isNaN(rVal) || rVal < 0) rVal = 0;

    let lVal = Number.parseInt(newLabelInput.value, 10);
    if (Number.isNaN(lVal) || lVal < 0) lVal = 7;

    const newTheme =
      document.querySelector('input[name="theme"]:checked')?.value || 'device';

    Store.updateSettings({
      apiKey: newApiKey,
      refreshRate: rVal,
      refreshUnit: refreshUnitSelect.value,
      newLabelPeriod: lVal,
      theme: newTheme,
    });

    setupAutoRefresh();
    triggerRefresh(false);
    settingsModal.returnValue = 'saved';
    settingsModal.close();
  }

  function exportConfig() {
    const exportData = {
      projects: Store.state.projects,
      theme: Store.state.theme,
      refreshRate: Store.state.refreshRate,
      refreshUnit: Store.state.refreshUnit,
      newLabelPeriod: Store.state.newLabelPeriod,
    };
    const blob = new Blob([JSON.stringify(exportData, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'releaseradar-config.json';
    a.click();
    URL.revokeObjectURL(url);
  }

  function setImportError(message = '') {
    importError.textContent = message;
    importError.classList.toggle('hidden', !message);
  }

  async function processImport(file) {
    setImportError();

    try {
      const text = await file.text();
      const data = JSON.parse(text);

      if (!Store.importConfig(data)) {
        throw new TypeError('Invalid file format');
      }

      UI.populateSettings();
      triggerRefresh(false);
      setupAutoRefresh();

      if (settingsModal.open) {
        settingsModal.returnValue = 'saved';
        settingsModal.close();
      }
      Utils.showToast('Configuration imported successfully.', 'success');
    } catch (err) {
      setImportError(`Error importing file: ${err.message}`);
    }
  }

  async function importConfigHandler(input) {
    const file = input.files[0];
    input.value = '';
    if (!file) return;

    const confirmed = await UI.confirmDialog({
      title: 'Import Configuration',
      message:
        'This will overwrite your current projects list and settings. Are you sure you want to continue?',
      confirmText: 'Import',
    });
    if (confirmed) {
      await processImport(file);
    }
  }

  function setupEventListeners() {
    document.getElementById('refresh-btn')?.addEventListener('click', manualRefresh);

    addRepoForm?.addEventListener('submit', handleAddRepoSubmit);
    newRepoInput?.addEventListener('input', () => setFieldError(newRepoInput, newRepoError, ''));
    addModal?.addEventListener('close', () => {
      addRepoForm?.reset();
      setFieldError(newRepoInput, newRepoError, '');
    });

    settingsForm?.addEventListener('submit', handleSettingsSubmit);
    apiKeyInput?.addEventListener('input', () => setFieldError(apiKeyInput, apiKeyError, ''));

    settingsModal?.addEventListener('command', (e) => {
      if (e.command === 'show-modal') {
        UI.populateSettings();
        setFieldError(apiKeyInput, apiKeyError, '');
        setImportError();
      }
    });

    settingsModal?.addEventListener('cancel', async (e) => {
      if (!UI.hasUnsavedSettings()) return;
      e.preventDefault();
      const discard = await UI.confirmDialog({
        title: 'Unsaved Changes',
        message: 'You have unsaved changes. Discard them and close settings?',
        confirmText: 'Discard',
      });
      if (discard) {
        settingsModal.close('discard');
      }
    });

    settingsModal?.addEventListener('close', () => {
      if (settingsModal.returnValue !== 'saved') {
        UI.applyTheme(Store.state.theme);
      }
      settingsModal.returnValue = '';
      setImportError();
    });

    for (const radio of document.querySelectorAll('input[name="theme"]')) {
      radio.addEventListener('change', () => {
        UI.applyTheme(radio.value);
      });
    }

    globalThis.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => {
      const selected = document.querySelector('input[name="theme"]:checked')?.value;
      if (selected === 'device' || (!selected && Store.state.theme === 'device')) {
        UI.applyTheme('device');
      }
    });

    window.addEventListener('storage', (e) => {
      if (e.key !== 'releaseradar') return;
      Store.reloadFromStorage();
      UI.populateSettings();
      setupAutoRefresh();
      triggerRefresh(false);
    });

    document
      .getElementById('import-config-input')
      ?.addEventListener('change', (e) => void importConfigHandler(e.target));
    document.getElementById('export-config-btn')?.addEventListener('click', exportConfig);
  }

  UI.populateSettings();
  setupEventListeners();
  triggerRefresh(true);
  setupAutoRefresh();

  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    const swPolicy = trustedTypes.createPolicy('app-sw', {
      createScriptURL: (url) => {
        if (url !== './sw.js') throw new TypeError(`Disallowed script URL: ${url}`);
        return url;
      },
    });

    window.addEventListener('load', () => {
      navigator.serviceWorker.register(swPolicy.createScriptURL('./sw.js')).catch((err) => {
        console.error('Service worker registration failed:', err);
      });
    });
  }
})();
