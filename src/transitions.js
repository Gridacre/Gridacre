const loader = document.querySelector('.page-loader');
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

if (loader && !reduced) {
  let navigationPending = false;
  const dismiss = () => {
    navigationPending = false;
    loader.classList.remove('visible');
  };
  if (document.readyState !== 'complete') {
    loader.classList.add('visible');
    const presented = performance.now();
    addEventListener('load', () => {
      setTimeout(dismiss, Math.max(0, 180 - (performance.now() - presented)));
    }, { once: true });
    setTimeout(() => { if (!navigationPending) dismiss(); }, 1000);
  }
  addEventListener('pageshow', event => { if (event.persisted) dismiss(); });
  document.addEventListener('click', event => {
    const link = event.target.closest('a[href]');
    if (!link || event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey ||
        event.shiftKey || event.altKey || link.hasAttribute('download') || (link.target && link.target !== '_self')) return;
    const next = new URL(link.href, location.href);
    if (next.origin !== location.origin || next.pathname === location.pathname ||
        next.pathname.startsWith('/assets/') || (/\.[\w]+$/.test(next.pathname) && !next.pathname.startsWith('/mobile-reference'))) return;
    if (navigationPending) return;
    navigationPending = true;
    event.preventDefault();
    loader.classList.add('visible');
    setTimeout(() => location.assign(next.href), 105);
  });
}
