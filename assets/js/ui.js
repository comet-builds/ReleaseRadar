globalThis.App = globalThis.App || {};

globalThis.App.UI = (() => {
  const Store = globalThis.App.Store;
  const Utils = globalThis.App.Utils;
  const Github = globalThis.App.Github;

  const apiKeyInput = document.getElementById('api-key-input');
  const refreshValInput = document.getElementById('refresh-value-input');
  const refreshUnitSelect = document.getElementById('refresh-unit-select');
  const newLabelInput = document.getElementById('new-label-period-input');
  const projectsContainer = document.getElementById('projects-container');
  const emptyStateContainer = document.getElementById('empty-state');
  const headerAddRepoBtn = document.getElementById('header-add-repo-btn');
  const refreshBtnElement = document.getElementById('refresh-btn');
  const colorSchemeMeta = document.querySelector('meta[name="color-scheme"]');
  const confirmModal = document.getElementById('confirm-modal');
  const confirmModalTitle = document.getElementById('confirm-modal-title');
  const confirmModalMessage = document.getElementById('confirm-modal-message');
  const confirmModalOkBtn = document.getElementById('confirm-modal-ok-btn');
  const darkMediaQuery = globalThis.matchMedia('(prefers-color-scheme: dark)');

  async function runConcurrently(items, fn, limit) {
    const list = Array.from(items);
    if (list.length === 0) return [];

    const results = new Array(list.length);
    let nextIndex = 0;

    const runWorker = async () => {
      if (nextIndex >= list.length) return;
      const index = nextIndex++;
      try {
        const value = await fn(list[index]);
        results[index] = { status: 'fulfilled', value };
      } catch (reason) {
        results[index] = { status: 'rejected', reason };
      }
      await runWorker();
    };

    const workerCount = Math.min(Math.max(limit, 1), list.length);
    await Promise.all(Array.from({ length: workerCount }, runWorker));
    return results;
  }

  function confirmDialog({ title = 'Confirm Action', message, confirmText = 'Confirm' }) {
    confirmModalTitle.textContent = title;
    confirmModalMessage.textContent = message;
    confirmModalOkBtn.textContent = confirmText;

    const { promise, resolve } = Promise.withResolvers();
    confirmModal.addEventListener(
      'close',
      () => {
        const confirmed = confirmModal.returnValue === 'confirm';
        confirmModal.returnValue = '';
        resolve(confirmed);
      },
      { once: true },
    );

    confirmModal.showModal();
    return promise;
  }

  function flattenDetailsTags(html) {
    if (!html) return document.createDocumentFragment();
    const doc = Document.parseHTML(html);

    for (const el of doc.body.querySelectorAll('details')) {
      const div = document.createElement('div');
      div.className = 'border-l-2 border-slate-200 dark:border-slate-700 pl-4 my-3 space-y-2';

      while (el.firstChild) {
        const node = el.firstChild;
        if (node.nodeName === 'SUMMARY') {
          node.remove();
        } else {
          div.appendChild(node);
        }
      }
      el.replaceWith(div);
    }

    for (const link of doc.body.querySelectorAll('a[href]')) {
      link.rel = 'noopener noreferrer';
    }

    const fragment = document.createDocumentFragment();
    fragment.append(...doc.body.childNodes);
    return fragment;
  }

  function createAssetList(assets) {
    if (!assets?.length) {
      const p = document.createElement('p');
      p.className = 'text-sm text-slate-400 italic py-1';
      p.textContent = 'No attached assets.';
      return p;
    }

    const ul = document.createElement('ul');
    ul.className = 'space-y-2 mt-3';
    const fragment = document.createDocumentFragment();

    for (const a of assets) {
      const li = document.createElement('li');

      const link = document.createElement('a');
      link.href = Utils.isSafeHttpsUrl(a.browser_download_url);
      link.className =
        'group flex items-center justify-between p-2 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-100 dark:border-slate-700 hover:border-indigo-200 dark:hover:border-indigo-800 hover:bg-indigo-50/50 dark:hover:bg-indigo-900/20 transition-all text-sm';

      const div = document.createElement('div');
      div.className = 'flex items-center overflow-hidden';

      const iconDiv = document.createElement('div');
      iconDiv.className = 'mr-3 flex-shrink-0';
      iconDiv.appendChild(Utils.createIcon('download'));
      div.appendChild(iconDiv);

      const nameSpan = document.createElement('span');
      nameSpan.className =
        'truncate font-medium text-slate-700 dark:text-slate-300 group-hover:text-indigo-700 dark:group-hover:text-indigo-400 transition-colors';
      nameSpan.textContent = a.name;
      div.appendChild(nameSpan);

      link.appendChild(div);

      const sizeSpan = document.createElement('span');
      sizeSpan.className =
        'ml-3 text-xs font-mono text-slate-400 whitespace-nowrap bg-white dark:bg-slate-800 px-1.5 py-0.5 rounded border border-slate-100 dark:border-slate-700 shadow-sm';
      sizeSpan.textContent = `${(a.size / 1048576).toFixed(2)} MB`;
      link.appendChild(sizeSpan);

      li.appendChild(link);
      fragment.appendChild(li);
    }

    ul.appendChild(fragment);
    return ul;
  }

  function createReleaseCard(release, label, isPre, isFresh) {
    const labelColor = isPre
      ? 'text-amber-600 dark:text-amber-400'
      : 'text-slate-500 dark:text-slate-400';

    const card = document.createElement('div');
    card.className =
      'bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 flex flex-col transition-all hover:shadow-md h-full';

    const headerContainer = document.createElement('div');
    headerContainer.className = 'release-card-header flex-grow';

    const headerRow = document.createElement('div');
    headerRow.className = 'flex justify-between items-start mb-4';

    const leftCol = document.createElement('div');
    leftCol.className = 'min-w-0 flex-1 mr-2';

    const labelSpan = document.createElement('span');
    labelSpan.className = `text-xs font-bold uppercase tracking-widest ${labelColor} mb-1 block`;
    labelSpan.textContent = label;
    leftCol.appendChild(labelSpan);

    const titleRow = document.createElement('div');
    titleRow.className = 'flex items-center gap-2 flex-wrap';

    const titleHeading = document.createElement('h3');
    titleHeading.className = 'text-lg font-bold';

    const titleLink = document.createElement('a');
    titleLink.href = Utils.isSafeHttpsUrl(release.html_url);
    titleLink.target = '_blank';
    titleLink.rel = 'noopener noreferrer';
    titleLink.className =
      'flex items-center text-slate-900 dark:text-white hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors break-all';
    titleLink.textContent = release.tag_name;
    titleHeading.appendChild(titleLink);
    titleRow.appendChild(titleHeading);

    if (isFresh) {
      const badgeBase =
        'inline-flex items-center px-2 py-0.5 rounded text-xs font-bold uppercase tracking-wide shadow-sm';
      const stableBadge =
        'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-600/20 dark:bg-emerald-900/30 dark:text-emerald-400 dark:ring-emerald-500/30';
      const preBadge =
        'bg-amber-50 text-amber-700 ring-1 ring-amber-600/20 dark:bg-amber-900/30 dark:text-amber-400 dark:ring-amber-500/30';

      const badge = document.createElement('span');
      badge.className = `${badgeBase} ${isPre ? preBadge : stableBadge}`;
      badge.textContent = 'New';
      titleRow.appendChild(badge);
    }

    leftCol.appendChild(titleRow);
    headerRow.appendChild(leftCol);

    const dateSpan = document.createElement('span');
    dateSpan.className =
      'text-xs font-medium text-slate-400 whitespace-nowrap bg-slate-50 dark:bg-slate-900 px-2 py-1 rounded-md border border-slate-100 dark:border-slate-700';
    dateSpan.textContent = Utils.formatDate(release.published_at);
    headerRow.appendChild(dateSpan);

    headerContainer.appendChild(headerRow);
    card.appendChild(headerContainer);

    const disclosure = document.createElement('details');
    disclosure.className = 'release-disclosure';

    const summary = document.createElement('summary');
    summary.className =
      'flex items-center justify-center gap-2 py-2 px-4 bg-slate-50 dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 text-sm font-medium rounded-lg border border-slate-200 dark:border-slate-700 transition-colors';

    const closedLabel = document.createElement('span');
    closedLabel.className = 'label-closed';
    closedLabel.textContent = 'View Assets & Notes';
    summary.appendChild(closedLabel);

    const openLabel = document.createElement('span');
    openLabel.className = 'label-open';
    openLabel.textContent = 'Hide Details';
    summary.appendChild(openLabel);

    summary.appendChild(Utils.createIcon('chevron', 'disclosure-chevron'));
    disclosure.appendChild(summary);

    const detailsSection = document.createElement('div');
    detailsSection.className =
      'border-t border-slate-100 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-900/50 rounded-b-xl';

    const detailsContent = document.createElement('div');
    detailsContent.className = 'p-5';

    const assetsHeader = document.createElement('h4');
    assetsHeader.className = 'text-xs font-bold uppercase tracking-wider text-slate-400 mb-3';
    assetsHeader.textContent = 'Assets';
    detailsContent.appendChild(assetsHeader);

    detailsContent.appendChild(createAssetList(release.assets));

    const notesHeader = document.createElement('h4');
    notesHeader.className = 'text-xs font-bold uppercase tracking-wider text-slate-400 mt-6 mb-3';
    notesHeader.textContent = 'Release Notes';
    detailsContent.appendChild(notesHeader);

    const notesContainer = document.createElement('div');
    notesContainer.className =
      'prose prose-sm prose-slate dark:prose-invert max-w-none break-words bg-white dark:bg-slate-800 p-4 rounded-lg border border-slate-200 dark:border-slate-700 shadow-sm';

    if (release.body) {
      notesContainer.appendChild(flattenDetailsTags(globalThis.marked.parse(release.body)));
    } else {
      const noNotes = document.createElement('p');
      noNotes.className = 'text-slate-400 italic';
      noNotes.textContent = 'No release notes.';
      notesContainer.appendChild(noNotes);
    }

    detailsContent.appendChild(notesContainer);
    detailsSection.appendChild(detailsContent);
    disclosure.appendChild(detailsSection);

    card.appendChild(disclosure);

    return card;
  }

  async function handleRemoveRepo(owner, name) {
    const confirmed = await confirmDialog({
      title: 'Remove Repository',
      message: `Are you sure you want to stop tracking ${name}?`,
      confirmText: 'Remove',
    });
    if (!confirmed) return;

    Store.removeRepo(owner, name);
    refreshUI().catch((err) => {
      console.error('Failed to refresh UI:', err);
    });
    Utils.showToast(`${name} removed.`, 'success');
  }

  function createProjectCard(p) {
    const el = document.createElement('article');
    el.className =
      'bg-white dark:bg-slate-800 rounded-2xl shadow-sm ring-1 ring-slate-900/5 dark:ring-white/10 overflow-hidden animate-fade-in relative';
    el.dataset.owner = p.owner;
    el.dataset.name = p.name;
    el.dataset.latest = '0';

    const header = document.createElement('div');
    header.className =
      'px-6 py-4 border-b border-slate-100 dark:border-slate-700 flex items-center gap-3 bg-white dark:bg-slate-800';

    const iconDiv = document.createElement('div');
    iconDiv.className =
      'text-slate-800 dark:text-slate-200 p-1.5 bg-slate-50 dark:bg-slate-700 rounded-md border border-slate-200/60 dark:border-slate-600';
    iconDiv.appendChild(Utils.createIcon('github'));
    header.appendChild(iconDiv);

    const h2 = document.createElement('h2');
    h2.className = 'text-lg font-semibold tracking-tight break-all flex-grow';

    const link = document.createElement('a');
    link.href = `https://github.com/${encodeURIComponent(p.owner)}/${encodeURIComponent(p.name)}`;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.className =
      'text-slate-900 dark:text-white hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors';
    link.textContent = p.name;
    h2.appendChild(link);
    header.appendChild(h2);

    const ownerSpan = document.createElement('span');
    ownerSpan.className =
      'text-xs text-slate-400 font-mono ml-auto bg-slate-50 dark:bg-slate-700 px-2 py-1 rounded hidden sm:inline-block self-center';
    ownerSpan.textContent = p.owner;
    header.appendChild(ownerSpan);

    const deleteContainer = document.createElement('div');
    deleteContainer.className = 'ml-2';

    const deleteBtn = document.createElement('button');
    deleteBtn.type = 'button';
    deleteBtn.className =
      'p-1.5 text-slate-300 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 rounded transition-colors';
    deleteBtn.setAttribute('aria-label', `Remove ${p.name}`);
    deleteBtn.appendChild(Utils.createIcon('trash'));
    deleteBtn.addEventListener('click', () => {
      void handleRemoveRepo(p.owner, p.name);
    });
    deleteContainer.appendChild(deleteBtn);
    header.appendChild(deleteContainer);

    el.appendChild(header);

    const contentArea = document.createElement('div');
    contentArea.className = 'p-6 content-area bg-slate-50/30 dark:bg-slate-900/30 min-h-[160px]';

    const loadingBox = document.createElement('div');
    loadingBox.className = 'flex flex-col items-center justify-center py-10 gap-3 text-slate-400';

    const progress = document.createElement('progress');
    progress.setAttribute('aria-label', 'Checking releases');
    progress.className = 'loading-spinner';
    loadingBox.appendChild(progress);

    const loadingText = document.createElement('span');
    loadingText.className = 'text-sm font-medium animate-pulse';
    loadingText.textContent = 'Checking releases...';
    loadingBox.appendChild(loadingText);

    contentArea.appendChild(loadingBox);
    el.appendChild(contentArea);

    return el;
  }

  async function renderProject(card, forceRefresh = false) {
    const { owner, name } = card.dataset;
    const content = card.querySelector('.content-area');

    try {
      const { data, stable, pre } = await Github.fetchRepoData(owner, name, forceRefresh);

      const latestPublished = data[0]?.published_at || stable?.published_at;
      if (latestPublished) card.dataset.latest = String(new Date(latestPublished).getTime());

      const freshMs = (Store.state.newLabelPeriod ?? 7) * 24 * 3600 * 1000;
      const now = Date.now();
      const getFreshness = (release) =>
        release ? now - new Date(release.published_at).getTime() <= freshMs : false;

      const newSignature = {
        stableId: stable?.id,
        preId: pre?.id,
        stableFresh: getFreshness(stable),
        preFresh: getFreshness(pre),
        error: null,
      };

      const prevSignature = card._renderCache;
      if (
        prevSignature &&
        prevSignature.stableId === newSignature.stableId &&
        prevSignature.preId === newSignature.preId &&
        prevSignature.stableFresh === newSignature.stableFresh &&
        prevSignature.preFresh === newSignature.preFresh &&
        prevSignature.error === null
      ) {
        return;
      }

      card._renderCache = newSignature;

      if (!stable && !pre) {
        const emptyBox = document.createElement('div');
        emptyBox.className =
          'text-center text-slate-400 py-8 bg-slate-50 dark:bg-slate-900 rounded-lg border border-dashed border-slate-200 dark:border-slate-700';
        emptyBox.textContent = 'No suitable releases found.';
        content.replaceChildren(emptyBox);
        return;
      }

      const grid = document.createElement('div');
      grid.className = 'grid grid-cols-1 md:grid-cols-2 gap-6 items-start';

      if (stable) {
        grid.appendChild(createReleaseCard(stable, 'Latest Stable', false, newSignature.stableFresh));
      } else {
        const spacer = document.createElement('div');
        spacer.className = 'hidden md:block';
        grid.appendChild(spacer);
      }

      if (pre && (!stable || pre.published_at > stable.published_at)) {
        grid.appendChild(createReleaseCard(pre, 'Pre-release', true, newSignature.preFresh));
      }

      content.replaceChildren(grid);
    } catch (err) {
      const errorSignature = { error: err.message };
      const prevSignature = card._renderCache;
      if (prevSignature && prevSignature.error === errorSignature.error) {
        return;
      }

      card._renderCache = errorSignature;

      const errorBox = document.createElement('div');
      errorBox.className =
        'bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400 p-4 rounded-xl text-sm border border-red-100 dark:border-red-900/30 flex items-center gap-3';
      errorBox.appendChild(Utils.createIcon('error'));

      const strong = document.createElement('strong');
      strong.textContent = 'Error:';
      errorBox.appendChild(strong);

      const msgSpan = document.createElement('span');
      msgSpan.textContent = err.message;
      errorBox.appendChild(msgSpan);

      content.replaceChildren(errorBox);
    }
  }

  function updateRefreshIcon(btn, forceRefresh) {
    if (!btn) return;
    let svg = btn.querySelector('svg');
    if (!svg) {
      svg = Utils.createIcon('refresh');
      btn.replaceChildren(svg);
    }
    svg.classList.toggle('animate-spin', forceRefresh);
  }

  function updateEmptyState(container, emptyState, headerAddBtn) {
    const isEmpty = Store.state.projects.length === 0;
    if (isEmpty) {
      container.replaceChildren();
    }
    emptyState.classList.toggle('hidden', !isEmpty);
    container.classList.toggle('hidden', isEmpty);
    headerAddBtn?.classList.toggle('hidden', isEmpty);
    return isEmpty;
  }

  function reconcileCards(container) {
    const existingCards = new Map();
    for (const card of container.children) {
      if (card.dataset.owner && card.dataset.name) {
        existingCards.set(`${card.dataset.owner}/${card.dataset.name}`, card);
      }
    }

    const activeKeys = new Set();
    const newCardsFragment = document.createDocumentFragment();

    for (const p of Store.state.projects) {
      const key = `${p.owner}/${p.name}`;
      activeKeys.add(key);

      if (!existingCards.has(key)) {
        const newCard = createProjectCard(p);
        newCardsFragment.appendChild(newCard);
        existingCards.set(key, newCard);
      }
    }

    container.appendChild(newCardsFragment);

    for (const [key, card] of existingCards.entries()) {
      if (!activeKeys.has(key)) {
        card.remove();
        existingCards.delete(key);
      }
    }

    return Array.from(existingCards.values());
  }

  function sortAndReorderCards(container, cards) {
    const parsedValues = new Map();
    for (const card of cards) {
      parsedValues.set(card, Number(card.dataset.latest) || 0);
    }

    cards.sort((a, b) => parsedValues.get(b) - parsedValues.get(a));

    const currentChildren = container.children;
    let needsReorder = cards.length !== currentChildren.length;
    if (!needsReorder) {
      for (let i = 0; i < cards.length; i++) {
        if (cards[i] !== currentChildren[i]) {
          needsReorder = true;
          break;
        }
      }
    }

    if (needsReorder) {
      for (const card of cards) {
        container.moveBefore(card, null);
      }
    }
  }

  async function refreshUI(forceRefresh = false) {
    updateRefreshIcon(refreshBtnElement, forceRefresh);

    if (!updateEmptyState(projectsContainer, emptyStateContainer, headerAddRepoBtn)) {
      const cards = reconcileCards(projectsContainer);
      await runConcurrently(cards, (card) => renderProject(card, forceRefresh), 5);
      sortAndReorderCards(projectsContainer, cards);
    }

    if (refreshBtnElement && forceRefresh) {
      setTimeout(() => {
        refreshBtnElement.querySelector('svg')?.classList.remove('animate-spin');
      }, 500);
    }
  }

  function applyTheme(themeName = null) {
    const targetTheme = themeName || Store.state.theme;
    const isDark =
      targetTheme === 'device' ? darkMediaQuery.matches : targetTheme === 'dark';

    document.documentElement.classList.toggle('dark', isDark);

    if (colorSchemeMeta) {
      colorSchemeMeta.content = targetTheme === 'device' ? 'light dark' : targetTheme;
    }

    const radio = document.querySelector(`input[name="theme"][value="${CSS.escape(targetTheme)}"]`);
    if (radio) radio.checked = true;
  }

  function populateSettings() {
    apiKeyInput.value = Store.state.apiKey || '';
    refreshValInput.value = String(Store.state.refreshRate);
    refreshUnitSelect.value = Store.state.refreshUnit;
    newLabelInput.value = String(Store.state.newLabelPeriod ?? 7);
    applyTheme(Store.state.theme);
  }

  function hasUnsavedSettings() {
    if (apiKeyInput.value.trim() !== (Store.state.apiKey || '')) return true;

    let rVal = Number.parseInt(refreshValInput.value, 10);
    if (Number.isNaN(rVal) || rVal < 0) rVal = 0;
    if (rVal !== Store.state.refreshRate) return true;

    if (refreshUnitSelect.value !== Store.state.refreshUnit) return true;

    let lVal = Number.parseInt(newLabelInput.value, 10);
    if (Number.isNaN(lVal) || lVal < 0) lVal = 7;
    const stateLabelPeriod = Store.state.newLabelPeriod ?? 7;
    if (lVal !== stateLabelPeriod) return true;

    const selectedTheme =
      document.querySelector('input[name="theme"]:checked')?.value || Store.state.theme;
    if (selectedTheme !== Store.state.theme) return true;

    return false;
  }

  return {
    confirmDialog,
    refreshUI,
    applyTheme,
    populateSettings,
    hasUnsavedSettings,
  };
})();
