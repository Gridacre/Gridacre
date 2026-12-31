(() => {
  if (window.gridacreNavigation || window.self !== window.top && new URLSearchParams(location.search).has('gridacre-edit')) return;
  const key = 'gridacre.route.start';
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const minimum = () => reduced.matches ? 0 : 1200;
  const clean = path => path.replace(/\/index\.html$/, '').replace(/\/$/, '') || '/';
  const dark = path => /^\/(dashboard|investor|admin)(\/|$)/.test(path);
  const local = '[data-no-page-loader],[data-offering-tab],[data-project-filter],[data-admin-open],[data-admin-close],[data-gridacre-chat],[data-dividend-preference-form],[data-withdrawal-details]';
  const root = document.documentElement;
  let layer, started, finish, deadline, fading, quiet = false;
  let current = clean(location.pathname);
  function store(value) {
    try {
      if (value) sessionStorage.setItem(key, JSON.stringify(value));
      else sessionStorage.removeItem(key);
    } catch { /* Storage may be disabled. Navigation still works. */ }
  }
  function reset() {
    clearTimeout(deadline);
    clearTimeout(finish);
    clearTimeout(fading);
    started = null;
    quiet = false;
    if (layer) {
      layer.classList.remove('visible','leaving');
      layer.setAttribute('aria-hidden','true');
      if (layer.hidePopover && layer.matches(':popover-open')) layer.hidePopover();
    }
    root?.removeAttribute('data-gridacre-busy');
  }
  function display(path, at = Date.now(), message) {
    clearTimeout(finish);
    clearTimeout(fading);
    if (!layer) {
      layer = document.querySelector('.page-loader');
      if (!layer) {
        layer = document.createElement('div');
        layer.className = 'page-loader';
        layer.setAttribute('popover','manual');
        (document.body || root).append(layer);
      }
      layer.innerHTML = '<span class="page-loader-mark" aria-hidden="true"><i></i><i></i><i></i><i></i></span><span class="page-loader-label" role="status"></span>';
    }
    if (!started) {
      started = at;
      const age = Math.max(0, Date.now()-at);
      layer.style.setProperty('--elapsed', -age + 'ms');
      layer.dataset.surface = dark(path) ? 'dark' : 'light';
      layer.querySelector('.page-loader-label').textContent = message || 'Loading…';
      layer.setAttribute('aria-hidden','false');
      root.setAttribute('data-gridacre-busy','');
      layer.classList.add('visible');
      if (layer.showPopover && !layer.matches(':popover-open')) layer.showPopover();
      else if (!layer.showPopover) document.querySelector('dialog[open]')?.close?.();
    }
    layer.classList.remove('leaving');
    clearTimeout(deadline);
    deadline = setTimeout(() => { store(null); reset(); }, 30000);
  }
  function publicBusy() {
    const mark = document.querySelector('#root .gridacre-loading-mark[width="88"]');
    return mark?.closest('[aria-hidden]')?.getAttribute('aria-hidden') === 'false';
  }
  function ready() {
    if (!started) return;
    clearTimeout(finish);
    finish = setTimeout(() => {
      // Public route chunks can mount after DOMContentLoaded.
      if (publicBusy() &&
          Date.now() - started < 12000) {
        finish = setTimeout(ready, 60);
        return;
      }
      if (reduced.matches) return reset();
      layer.classList.add('leaving');
      fading = setTimeout(reset, 160);
    }, Math.max(0, minimum() - (Date.now() - started)));
  }
  function navigate(url, message) {
    if (quiet) return;
    const next = new URL(url, location.href);
    if (next.origin !== location.origin || /^\/(assets|api)\//.test(next.pathname) ||
        (/\.\w+$/.test(next.pathname) && !next.pathname.endsWith('.html'))) return;
    const path = clean(next.pathname);
    display(path, Date.now(), message);
    store({path, at:started, message});
  }
  window.gridacreNavigation = {navigate, ready};
  let entry;
  try { entry = JSON.parse(sessionStorage.getItem(key)); } catch {}
  store(null);
  const nav = window.performance?.getEntriesByType('navigation')[0];
  if (entry && entry.at <= Date.now() && Date.now()-entry.at < 30000 &&
      (entry.path === current || nav?.redirectCount || ['/login','/get-started'].includes(entry.path))) {
    display(entry.path, entry.at, entry.message);
  } else if (nav?.type === 'reload' || nav?.type === 'back_forward') {
    display(current);
  }
  function mounted() {
    if (layer) document.querySelectorAll('.page-loader').forEach(el => { if (el !== layer) el.remove(); });
    const app = document.querySelector('#root');
    if (app) {
      let busy = publicBusy();
      if (busy && !started) display(current);
      new MutationObserver(() => {
        const active = publicBusy();
        if (active === busy) return;
        busy = active;
        if (active && !started) display(current);
        if (started) ready();
      }).observe(app, {subtree:true,childList:true,attributes:true,attributeFilter:['aria-hidden']});
    }
    requestAnimationFrame(() => requestAnimationFrame(ready));
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mounted, {once:true});
  else mounted();

  document.addEventListener('click', event => {
    const link = event.target.closest?.('a[href]');
    if (!link || event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey ||
        event.shiftKey || event.altKey || link.hasAttribute('download') || link.closest?.(local) ||
        (link.target && link.target !== '_self')) return;
    const next = new URL(link.href, location.href);
    if (clean(next.pathname) === current && next.search === location.search && next.href.includes('#')) return;
    navigate(next);
  });
  document.addEventListener('gridacre:navigating', event => {
    if (!event.detail?.instant && event.detail?.url) navigate(event.detail.url);
  });
  document.addEventListener('gridacre:quiet-navigation', () => { quiet = true; setTimeout(() => quiet = false, 3000); });
  document.addEventListener('submit', event => {
    const form = event.target;
    const button = event.submitter;
    if (event.defaultPrevented || form.target && form.target !== '_self' || button?.closest(local) ||
        form.closest(local) || form.hasAttribute('data-form-feedback') && button?.hasAttribute('data-confirm-submit') ||
        form.method === 'dialog') return;
    const url = button?.getAttribute('formaction') || form.getAttribute('action') || location.href;
    queueMicrotask(() => { if (!event.defaultPrevented) navigate(url); });
  });
  // React's history router never unloads the page. Ignore local filters and tab state.
  function routeChanged() {
    const path = clean(location.pathname);
    if (path === current) return;
    current = path;
    store(null);
    display(path);
    requestAnimationFrame(() => requestAnimationFrame(ready));
  }
  if (document.querySelector('#root') || document.querySelector('script[src*="private-site.js"]')) {
    for (const name of ['pushState','replaceState']) {
      const original = history[name];
      history[name] = function(...args) {
        const result = original.apply(this,args);
        routeChanged();
        return result;
      };
    }
    addEventListener('popstate', routeChanged);
  }
  window.navigation?.addEventListener('navigate', event => {
    if (event.defaultPrevented || event.destination.sameDocument || event.downloadRequest != null ||
        event.sourceElement?.closest?.(local) || event.hashChange) return;
    navigate(event.destination.url);
  });
  window.navigation?.addEventListener('navigateerror', () => { store(null); reset(); });
  addEventListener('pagehide', reset);
  addEventListener('pageshow', event => { if (event.persisted) { store(null); reset(); } });

  document.addEventListener('invalid', event => {
    if (event.target.closest?.('[data-form-feedback]') || reduced.matches || !event.target.animate) return;
    if (event.target.getAnimations().some(animation => animation.id === 'gridacre-invalid')) return;
    const shake = event.target.animate([{transform:'translateX(0)'},{transform:'translateX(-3px)'},{transform:'translateX(3px)'},{transform:'translateX(0)'}],{duration:220});
    shake.id = 'gridacre-invalid';
  }, true);
})();
