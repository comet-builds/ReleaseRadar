(() => {
  let theme = 'device';
  try {
    const saved = JSON.parse(localStorage.getItem('releaseradar'));
    if (saved?.theme === 'light' || saved?.theme === 'dark' || saved?.theme === 'device') {
      theme = saved.theme;
    }
  } catch {
    // Ignore storage access or malformed JSON errors
  }

  const meta = document.querySelector('meta[name="color-scheme"]');
  if (meta) {
    meta.content = theme === 'device' ? 'light dark' : theme;
  }

  const isDark =
    theme === 'dark' ||
    (theme === 'device' && matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.classList.toggle('dark', isDark);
})();
