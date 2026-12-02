const loader = document.querySelector('.page-loader');

if (loader && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
  let showTimer;
  let resetTimer;

  function reset() {
    clearTimeout(showTimer);
    clearTimeout(resetTimer);
    loader.classList.remove('visible');
  }

  function showPendingLoader(event) {
    const link = event.target.closest?.('a[href]');
    if (!link || event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey ||
        event.shiftKey || event.altKey || link.hasAttribute('download') || (link.target && link.target !== '_self')) return;

    const next = new URL(link.href, location.href);
    if (next.origin !== location.origin || /^\/(assets|api)\//.test(next.pathname)) return;
    if (next.pathname === location.pathname && next.search === location.search) return;
    if (/\.[\w]+$/.test(next.pathname) && !next.pathname.endsWith('.html')) return;

    reset();
    showTimer = setTimeout(() => {
      if (!event.defaultPrevented) loader.classList.add('visible');
    }, 100);
    // Recover when the browser abandons a navigation without swapping documents.
    resetTimer = setTimeout(reset, 8000);
  }

  document.addEventListener('click', showPendingLoader);
  addEventListener('pagehide', reset);
  addEventListener('pageshow', reset);
  window.navigation?.addEventListener('navigateerror', reset);
}
