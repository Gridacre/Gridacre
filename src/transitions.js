const loader = document.querySelector('.page-loader');
const isInvestorDashboardLoader = document.body.matches('.dashboard-page, .investor-home, .handoff-dashboard, .investor-subpage, .investor-security-page');

if (loader && (isInvestorDashboardLoader || !matchMedia('(prefers-reduced-motion: reduce)').matches)) {
  let showTimer;
  let resetTimer;
  let pending = false;
  let queuedEvent;

  function reset() {
    clearTimeout(showTimer);
    clearTimeout(resetTimer);
    pending = false;
    queuedEvent = undefined;
    loader.classList.remove('visible');
    if (loader.hidePopover && loader.matches(':popover-open')) loader.hidePopover();
  }

  function showPendingLoader(event) {
    const link = event.target.closest?.('a[href]');
    if (!link || event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey ||
        event.shiftKey || event.altKey || link.hasAttribute('download') || link.hasAttribute('data-no-page-loader') || (link.target && link.target !== '_self')) return;

    const next = new URL(link.href, location.href);
    if (next.origin !== location.origin || /^\/(assets|api)\//.test(next.pathname)) return;
    if (next.pathname === location.pathname && next.search === location.search) return;
    if (/\.[\w]+$/.test(next.pathname) && !next.pathname.endsWith('.html')) return;

    queueLoading(event);
  }

  function queueLoading(event, authoritative = false) {
    if (!pending || authoritative) queuedEvent = event;
    if (pending) return;
    pending = true;
    showTimer = setTimeout(() => {
      if (queuedEvent?.defaultPrevented) {
        reset();
        return;
      }
      loader.classList.add('visible');
      if (loader.showPopover) loader.showPopover();
      else document.querySelector('dialog[open]')?.close?.();
    }, isInvestorDashboardLoader ? 65 : 100);
    // Recover when the browser abandons navigation without swapping documents.
    resetTimer = setTimeout(reset, isInvestorDashboardLoader ? 30000 : 8000);
  }

  document.addEventListener('click', showPendingLoader);
  document.addEventListener('gridacre:navigating', () => queueLoading(undefined, true));
  document.addEventListener('submit', event => {
    const form = event.target;
    const action = event.submitter?.getAttribute('formaction') || form.getAttribute('action');
    const method = event.submitter?.getAttribute('formmethod') || form.method;
    if (event.defaultPrevented || form.hasAttribute('data-form-feedback') || method?.toLowerCase() !== 'post' || (form.target && form.target !== '_self')) return;
    if (new URL(action || location.href, location.href).origin === location.origin) queueLoading(event);
  });
  addEventListener('pagehide', reset);
  addEventListener('pageshow', reset);
  window.navigation?.addEventListener('navigateerror', reset);
  if (isInvestorDashboardLoader) window.navigation?.addEventListener('navigate', event => {
    const next = new URL(event.destination.url);
    if (event.sourceElement?.closest?.('[data-no-page-loader]') || event.destination.sameDocument || event.downloadRequest != null || next.origin !== location.origin) return;
    if (next.pathname.endsWith('/dashboard/earnings') && next.pathname === location.pathname) return;
    if (!/^\/(?:dashboard|investor)(?:[/?]|$)/.test(next.pathname)) return;
    queueLoading(event, true);
  });
}

document.addEventListener('invalid', event => {
  if (event.target.closest?.('[data-form-feedback]') || matchMedia('(prefers-reduced-motion: reduce)').matches || !event.target.animate) return;
  if (event.target.getAnimations().some(animation => animation.id === 'gridacre-invalid')) return;
  const shake = event.target.animate([{transform:'translateX(0)'},{transform:'translateX(-3px)'},{transform:'translateX(3px)'},{transform:'translateX(0)'}],{duration:220});
  shake.id = 'gridacre-invalid';
}, true);
