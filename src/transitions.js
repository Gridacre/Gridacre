const loader = document.querySelector('.page-loader');

if (loader && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
  let showTimer;
  let resetTimer;

  function reset() {
    clearTimeout(showTimer);
    clearTimeout(resetTimer);
    loader.classList.remove('visible');
    if (loader.hidePopover && loader.matches(':popover-open')) loader.hidePopover();
  }

  function showPendingLoader(event) {
    const link = event.target.closest?.('a[href]');
    if (!link || event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey ||
        event.shiftKey || event.altKey || link.hasAttribute('download') || (link.target && link.target !== '_self')) return;

    const next = new URL(link.href, location.href);
    if (next.origin !== location.origin || /^\/(assets|api)\//.test(next.pathname)) return;
    if (next.pathname === location.pathname && next.search === location.search) return;
    if (/\.[\w]+$/.test(next.pathname) && !next.pathname.endsWith('.html')) return;

    queueLoading(event);
  }

  function queueLoading(event) {
    reset();
    showTimer = setTimeout(() => {
      if (event?.defaultPrevented) return;
      loader.classList.add('visible');
      if (loader.showPopover) loader.showPopover();
      else document.querySelector('dialog[open]')?.close?.();
    }, 100);
    // Recover when the browser abandons navigation without swapping documents.
    resetTimer = setTimeout(reset, 8000);
  }

  document.addEventListener('click', showPendingLoader);
  document.addEventListener('gridacre:navigating', () => queueLoading());
  document.addEventListener('submit', event => {
    const form = event.target;
    const action = event.submitter?.getAttribute('formaction') || form.getAttribute('action');
    const method = event.submitter?.getAttribute('formmethod') || form.method;
    if (method?.toLowerCase() !== 'post' || (form.target && form.target !== '_self')) return;
    if (new URL(action || location.href, location.href).origin === location.origin) queueLoading(event);
  });
  addEventListener('pagehide', reset);
  addEventListener('pageshow', reset);
  window.navigation?.addEventListener('navigateerror', reset);
}
