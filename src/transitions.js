(() => {
  const loader = document.querySelector('.page-loader');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const branded = document.body.matches('.dashboard-page, .investor-home, .handoff-dashboard, .investor-subpage, .investor-security-page, .investor-signin, .signin, .admin-workspace');
  const localControl = '[data-no-page-loader], [data-offering-tab], [data-project-filter], [data-admin-open], [data-admin-close], [data-gridacre-chat], [data-dividend-preference-form]';

  if (loader && (branded || !reducedMotion.matches)) {
    let showTimer;
    let resetTimer;
    let navigationTimer;
    let quietTimer;
    let pending = false;
    let quiet = false;
    let queuedEvent;
    let resumingForm;
    const safetyDelay = branded ? 30000 : 8000;

    function reset() {
      clearTimeout(showTimer);
      clearTimeout(resetTimer);
      clearTimeout(navigationTimer);
      clearTimeout(quietTimer);
      pending = quiet = false;
      queuedEvent = resumingForm = undefined;
      loader.classList.remove('visible');
      loader.setAttribute?.('aria-hidden', 'true');
      if (loader.hidePopover && loader.matches(':popover-open')) loader.hidePopover();
    }

    function show(message = 'Loading…') {
      clearTimeout(showTimer);
      clearTimeout(resetTimer);
      pending = true;
      const label = loader.querySelector?.('.page-loader-label');
      if (label) label.textContent = message;
      loader.setAttribute?.('aria-hidden', 'false');
      if (!loader.classList.contains?.('visible')) loader.classList.add('visible');
      if (loader.showPopover && !loader.matches(':popover-open')) loader.showPopover();
      else if (!loader.showPopover) document.querySelector('dialog[open]')?.close?.();
      resetTimer = setTimeout(reset, safetyDelay);
    }

    function queueLoading(event, authoritative = false) {
      if (quiet) return;
      if (!pending || authoritative) queuedEvent = event;
      if (pending) return;
      pending = true;
      showTimer = setTimeout(() => {
        if (queuedEvent?.defaultPrevented) reset();
        else show();
      }, branded ? 65 : 100);
      resetTimer = setTimeout(reset, safetyDelay);
    }

    function quietNavigation() {
      quiet = true;
      clearTimeout(quietTimer);
      quietTimer = setTimeout(() => { quiet = false; }, safetyDelay);
    }

    function eligiblePage(next) {
      return next.origin === location.origin && !/^\/(assets|api)\//.test(next.pathname) &&
        (!/\.[\w]+$/.test(next.pathname) || next.pathname.endsWith('.html'));
    }

    function samePage(next) {
      const clean = path => path.replace(/\/$/, '');
      return clean(next.pathname) === clean(location.pathname) && next.search === location.search;
    }

    function withVisibleLoader(continueNavigation) {
      if (navigationTimer) return;
      quiet = false;
      show();
      if (reducedMotion.matches) {
        continueNavigation();
        return;
      }
      navigationTimer = setTimeout(() => {
        navigationTimer = undefined;
        continueNavigation();
      }, 180);
    }

    document.addEventListener('click', event => {
      const link = event.target.closest?.('a[href]');
      if (!link || event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey ||
          event.shiftKey || event.altKey || link.hasAttribute('download') || link.hasAttribute('data-no-page-loader') ||
          link.closest?.(localControl) || (link.target && link.target !== '_self')) return;

      const next = new URL(link.href, location.href);
      if (!eligiblePage(next) || samePage(next)) return;
      if (!branded || reducedMotion.matches) {
        queueLoading(event);
        return;
      }
      event.preventDefault();
      withVisibleLoader(() => location.assign(next));
    });

    document.addEventListener('gridacre:navigating', event => {
      const destination = event.detail?.url;
      if (!destination) {
        queueLoading(undefined, true);
        return;
      }
      const next = new URL(destination, location.href);
      if (!eligiblePage(next)) return;
      if (event.detail.instant || samePage(next)) {
        quietNavigation();
        return;
      }
      if (!branded || reducedMotion.matches) {
        queueLoading(undefined, true);
        return;
      }
      event.preventDefault();
      withVisibleLoader(() => location.assign(next));
    });
    document.addEventListener('gridacre:show-loader', event => show(event.detail));
    document.addEventListener('gridacre:quiet-navigation', quietNavigation);

    document.addEventListener('submit', event => {
      const form = event.target;
      const button = event.submitter;
      const action = button?.getAttribute('formaction') || form.getAttribute('action');
      const method = button?.getAttribute('formmethod') || form.method;
      if (event.defaultPrevented || resumingForm === form || (form.target && form.target !== '_self')) return;
      if (button?.closest(localControl) || form.closest(localControl)) {
        quietNavigation();
        return;
      }
      if (form.hasAttribute('data-form-feedback') && button?.hasAttribute('data-confirm-submit')) return;
      if (new URL(action || location.href, location.href).origin !== location.origin) return;
      if (branded && button?.hasAttribute('data-page-loader') && form.requestSubmit && !reducedMotion.matches) {
        event.preventDefault();
        withVisibleLoader(() => {
          resumingForm = form;
          form.requestSubmit(button);
          resumingForm = undefined;
        });
        return;
      }
      if (method?.toLowerCase() === 'post') queueLoading(event);
    });
    addEventListener('pagehide', reset);
    addEventListener('pageshow', reset);
    window.navigation?.addEventListener('navigateerror', reset);
    if (branded) window.navigation?.addEventListener('navigate', event => {
      const next = new URL(event.destination.url);
      if (quiet || event.sourceElement?.closest?.(localControl) || event.destination.sameDocument ||
          event.downloadRequest != null || next.origin !== location.origin) return;
      if (next.pathname.endsWith('/dashboard/earnings') && next.pathname === location.pathname) return;
      if (!/^\/(?:dashboard|investor|admin)(?:[/?]|$)/.test(next.pathname)) return;
      queueLoading(event, true);
    });
  }

  document.addEventListener('invalid', event => {
    if (event.target.closest?.('[data-form-feedback]') || reducedMotion.matches || !event.target.animate) return;
    if (event.target.getAnimations().some(animation => animation.id === 'gridacre-invalid')) return;
    const shake = event.target.animate([{transform:'translateX(0)'},{transform:'translateX(-3px)'},{transform:'translateX(3px)'},{transform:'translateX(0)'}],{duration:220});
    shake.id = 'gridacre-invalid';
  }, true);
})();
