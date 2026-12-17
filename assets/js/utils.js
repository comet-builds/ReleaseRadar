globalThis.App = globalThis.App || {};

globalThis.App.Utils = (() => {
  const SVG_NS = 'http://www.w3.org/2000/svg';

  const ICON_DEFS = {
    github: {
      baseClass: 'w-5 h-5',
      paths: [
        {
          d: 'M9 19c-5 1.5-5-2.5-7-3m14 6v-3.87a3.37 3.37 0 0 0-.94-2.61c3.14-.35 6.44-1.54 6.44-7A5.44 5.44 0 0 0 20 4.77 5.07 5.07 0 0 0 19.91 1S18.73.65 16 2.48a13.38 13.38 0 0 0-7 0C6.27.65 5.09 1 5.09 1A5.07 5.07 0 0 0 5 4.77a5.44 5.44 0 0 0-1.5 3.78c0 5.42 3.3 6.61 6.44 7A3.37 3.37 0 0 0 9 18.13V22',
        },
      ],
    },
    download: {
      baseClass: 'w-4 h-4 text-slate-400 group-hover:text-indigo-500 transition-colors',
      paths: [
        { d: 'M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4' },
      ],
    },
    chevron: {
      baseClass: 'w-4 h-4',
      paths: [{ d: 'M19 9l-7 7-7-7' }],
    },
    trash: {
      baseClass: 'w-4 h-4',
      paths: [
        {
          d: 'M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16',
        },
      ],
    },
    refresh: {
      baseClass: 'w-5 h-5',
      paths: [
        {
          d: 'M16.023 9.348h4.992v-.001M2.985 19.644v-4.992m0 0h4.992m-4.993 0l3.181 3.183a8.25 8.25 0 0013.803-3.7M4.031 9.865a8.25 8.25 0 0113.803-3.7l3.181 3.182m0-4.991v4.99',
        },
      ],
    },
    error: {
      baseClass: 'w-5 h-5 flex-shrink-0',
      paths: [{ d: 'M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z' }],
    },
    success: {
      baseClass: 'w-5 h-5 flex-shrink-0',
      paths: [{ d: 'M5 13l4 4L9 17l10-10' }],
    },
    close: {
      baseClass: 'w-4 h-4',
      paths: [{ d: 'M6 18L18 6M6 6l12 12' }],
    },
  };

  function createIcon(name, extraClass = '') {
    const def = ICON_DEFS[name];
    const svg = document.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('fill', 'none');
    svg.setAttribute('stroke', 'currentColor');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('class', extraClass ? `${def.baseClass} ${extraClass}` : def.baseClass);

    for (const item of def.paths) {
      const path = document.createElementNS(SVG_NS, 'path');
      path.setAttribute('stroke-linecap', 'round');
      path.setAttribute('stroke-linejoin', 'round');
      path.setAttribute('stroke-width', '2');
      path.setAttribute('d', item.d);
      svg.appendChild(path);
    }

    return svg;
  }

  const dateFormatter = new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
  const timeFormatter = new Intl.DateTimeFormat(undefined, { hour: '2-digit', minute: '2-digit' });

  function formatDate(str) {
    const date = new Date(str);
    if (Number.isNaN(date.getTime())) {
      return 'Invalid Date • Invalid Date';
    }
    return `${dateFormatter.format(date)} • ${timeFormatter.format(date)}`;
  }

  function isSafeHttpsUrl(url) {
    try {
      const parsed = new URL(url);
      return parsed.protocol === 'https:' ? parsed.href : '#';
    } catch {
      return '#';
    }
  }

  let toastContainer;

  function showToast(message, type = 'success') {
    toastContainer ??= document.getElementById('toast-container');
    if (!toastContainer) return;

    if (!toastContainer.matches(':popover-open')) {
      toastContainer.showPopover();
    }

    document.ariaNotify(message);

    const el = document.createElement('div');
    const toneClasses =
      type === 'error'
        ? 'border-red-200 dark:border-red-900/30 text-red-600 dark:text-red-400'
        : 'border-emerald-200 dark:border-emerald-900/30 text-emerald-600 dark:text-emerald-400';

    el.className = `toast-item pointer-events-auto bg-white dark:bg-slate-800 border shadow-lg rounded-lg p-4 flex items-center gap-3 max-w-sm w-full ${toneClasses}`;
    el.appendChild(createIcon(type === 'error' ? 'error' : 'success'));

    const messageSpan = document.createElement('span');
    messageSpan.className = 'text-sm font-medium break-words flex-grow';
    messageSpan.textContent = message;
    el.appendChild(messageSpan);

    const dismissBtn = document.createElement('button');
    dismissBtn.type = 'button';
    dismissBtn.setAttribute('aria-label', 'Dismiss notification');
    dismissBtn.className = 'p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 transition-colors flex-shrink-0';
    dismissBtn.appendChild(createIcon('close'));
    el.appendChild(dismissBtn);

    toastContainer.appendChild(el);

    let dismissed = false;
    let timerId = null;

    const dismiss = async () => {
      if (dismissed) return;
      dismissed = true;
      clearTimeout(timerId);
      el.classList.add('is-leaving');
      await Promise.allSettled(el.getAnimations().map((a) => a.finished));
      el.remove();
      if (toastContainer.childElementCount === 0 && toastContainer.matches(':popover-open')) {
        toastContainer.hidePopover();
      }
    };

    const scheduleDismiss = () => {
      clearTimeout(timerId);
      timerId = setTimeout(() => {
        if (!el.matches(':focus-within')) {
          void dismiss();
        }
      }, 4000);
    };

    dismissBtn.addEventListener('click', () => {
      void dismiss();
    });

    el.addEventListener('focusout', () => {
      requestAnimationFrame(() => {
        if (!el.matches(':focus-within')) {
          scheduleDismiss();
        }
      });
    });

    scheduleDismiss();
  }

  return { createIcon, formatDate, isSafeHttpsUrl, showToast };
})();
