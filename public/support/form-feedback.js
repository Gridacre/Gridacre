(() => {
  if (window.gridacreFeedback) return;
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const inFlight = new WeakSet();
  const selector = 'form[data-form-feedback]';
  const transferIcons = {
    withdrawal: `<svg class="feedback-plane" viewBox="0 0 60 44" fill="none" aria-hidden="true">
      <path class="feedback-plane-trail" d="M4 20h13 M2 24h10 M6 28h11"/>
      <path d="M24 10 54 22 24 34 31 22 24 10m7 12h23"/>
    </svg>`,
    deposit: `<svg class="feedback-wallet" viewBox="0 0 76 76" fill="none" aria-hidden="true">
      <path d="M20 26h33l3 8"/>
      <path class="feedback-deposit-arrow" d="M38 19v17m-6-6 6 6 6-6"/>
      <rect x="15" y="34" width="46" height="18" rx="5"/>
      <rect x="47" y="38" width="16" height="10" rx="3"/>
      <circle cx="52" cy="43" r="1.4" fill="currentColor" stroke="none"/>
    </svg>`
  };

  function waitForAnimation(element, name) {
    return element.getAnimations?.().find(animation => animation.animationName === name)?.finished.catch(() => {});
  }

  function shake(target) {
    if (!target.animate || reducedMotion.matches || target.getAnimations().some(animation => animation.id === 'gridacre-shake')) return;
    const animation = target.animate([
      { transform: 'none' }, { transform: 'translateX(-3px)' },
      { transform: 'translateX(3px)' }, { transform: 'translateX(-2px)' }, { transform: 'none' }
    ], { duration: 220, easing: 'ease-out' });
    animation.id = 'gridacre-shake';
  }

  function report(form, text) {
    let note = form.querySelector('[data-feedback-error]');
    if (!note) {
      note = document.createElement('p');
      note.className = 'form-feedback-note';
      note.setAttribute('data-feedback-error', '');
      note.setAttribute('role', 'alert');
      note.tabIndex = -1;
      form.prepend(note);
    }
    note.textContent = text;
    note.focus({ preventScroll: true });
    if (note.getBoundingClientRect().top < 0) note.scrollIntoView({ block: 'nearest' });
    shake(form);
  }

  function targetFor(markup, target) {
    if (target === 'withdrawal') {
      const page = markup.querySelector('.transfer-page');
      if (page?.querySelector('dialog[data-open-on-load]')) return page;
      return null;
    }
    if (target === 'deposit') {
      const page = markup.querySelector('.crypto-deposit-screen');
      return page?.querySelector('.deposit-confirm[data-open-on-load]') ? page : null;
    }
    return target === 'signin' ? markup.querySelector('.signin-shell') || markup.querySelector('main .login') : null;
  }

  function replacePage(page, response, target) {
    if (target === 'withdrawal') {
      document.querySelector('.transfer-page').replaceWith(page);
      const path = response.headers.get('content-location');
      if (path) history.replaceState(null, '', path);
      page.querySelector('dialog[data-open-on-load]').showModal();
    } else if (target === 'deposit') {
      const current = document.querySelector('.crypto-deposit-screen');
      for (const section of ['.crypto-submission', '.crypto-history']) {
        current.querySelector(section).replaceWith(page.querySelector(section));
      }
      const path = response.headers.get('content-location');
      if (path) history.replaceState(null, '', path);
      const dialog = page.querySelector('.deposit-confirm');
      current.querySelector('.deposit-confirm')?.remove();
      current.append(dialog);
      dialog.addEventListener('close', () => {
        current.querySelector('.crypto-submission [data-confirm-submit]').focus({ preventScroll: true });
      }, { once: true });
      dialog.showModal();
    } else {
      if (page.matches('.login')) {
        document.querySelector('main .login').replaceWith(page);
        page.querySelector('h1')?.setAttribute('tabindex', '-1');
        page.querySelector('h1')?.focus();
        return;
      }
      const shell = document.querySelector('.signin-shell');
      if (shell) shell.replaceWith(page);
      else {
        document.body.className = 'signin';
        const loader = document.querySelector('.page-loader');
        document.body.replaceChildren(...(loader ? [loader, page] : [page]));
      }
      page.querySelector('h1')?.setAttribute('tabindex', '-1');
      page.querySelector('h1')?.focus();
    }
  }

  document.addEventListener('click', async event => {
    const depositDone = event.target.closest('[data-deposit-done]');
    if (depositDone) {
      depositDone.closest('dialog').close();
      return;
    }
    const finish = event.target.closest('[data-withdrawal-done]');
    if (finish) {
      finish.closest('dialog').close();
      const current = new URL(location.href);
      if (current.searchParams.has('request')) {
        current.searchParams.delete('request');
        history.replaceState(null, '', current);
      }
      return;
    }
    const link = event.target.closest('[data-withdrawal-details]');
    if (!link || event.defaultPrevented || event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    if (link.hasAttribute('aria-busy')) return;
    link.setAttribute('aria-busy', 'true');
    try {
      const response = await fetch(link.href);
      const page = new DOMParser().parseFromString(await response.text(), 'text/html');
      const dialog = page.querySelector('.transfer-confirm[data-open-on-load]');
      if (!response.ok || !dialog) {
        location.assign(link.href);
        return;
      }
      document.querySelector('.transfer-confirm')?.remove();
      link.closest('.transfer-page').append(dialog);
      history.replaceState(null, '', link.href);
      dialog.showModal();
    } catch {
      location.assign(link.href);
    } finally {
      link.removeAttribute('aria-busy');
    }
  });

  document.addEventListener('invalid', event => {
    const form = event.target.closest(selector);
    if (!form || form.hasAttribute('data-validating')) return;
    form.setAttribute('data-validating', '');
    requestAnimationFrame(() => form.removeAttribute('data-validating'));
    shake(event.target.closest('label') || event.target);
  }, true);

  // Admin review dialogs can be inserted after initial page load.
  document.addEventListener('submit', event => {
    if (!document.body.classList.contains('admin-workspace')) return;
    const form = event.target;
    const button = event.submitter;
    if (!button || button.matches('[role=switch]') || form.method !== 'post' || form.hasAttribute('data-form-feedback') ||
        !location.pathname.startsWith('/admin/') || form.getAttribute('action') === '/admin/logout') return;
    const url = new URL(form.getAttribute('action') || location.href,location.href);
    if (url.pathname !== location.pathname || url.origin !== location.origin) return;
    form.dataset.formFeedback = 'action';
    for (const submit of form.querySelectorAll('button:not([type]),button[type=submit]')) {
      submit.dataset.confirmSubmit = 'Saving';
      wrapLabel(submit);
    }
  },true);
  function wrapLabel(button) {
    for (const node of Array.from(button.childNodes)) {
      if (node.nodeType !== 3 || !node.textContent.trim()) continue;
      const span = document.createElement('span');
      span.textContent = node.textContent;
      node.replaceWith(span);
    }
  }
  window.gridacreFeedback = button => {
    if (!button) return async () => {};
    wrapLabel(button);
    button.dataset.confirmSubmit = 'Saving';
    button.dataset.feedbackState = 'pending';
    const status = document.createElement('span');
    status.className = 'feedback-button-status';
    status.innerHTML = '<span class="feedback-spinner"></span><svg class="feedback-check" width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="m5 12 4 4L19 6" pathLength="1" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    status.style.setProperty('--feedback-width', button.offsetWidth / 44);
    status.style.setProperty('--feedback-height', button.offsetHeight / 44);
    button.append(status);
    const first = waitForAnimation(status.firstChild, 'feedback-first-turn');
    return async ok => {
      if (ok) {
        await first;
        button.dataset.feedbackState = 'done';
        await waitForAnimation(status.querySelector('path'), 'feedback-draw');
        if (!reducedMotion.matches) await new Promise(resolve=>setTimeout(resolve,300));
      } else shake(button);
      status.remove();
      delete button.dataset.feedbackState;
    };
  };
  document.addEventListener('submit', async event => {
    const form = event.target;
    const button = event.submitter || form.querySelector?.('[data-confirm-submit]');
    if (!form.matches(selector) || !button?.hasAttribute('data-confirm-submit') || event.defaultPrevented) return;
    if (!window.fetch || !window.DOMParser) return;
    const url = new URL(button.getAttribute('formaction') || form.getAttribute('action') || location.href, location.href);
    if (url.origin !== location.origin || (button.getAttribute('formmethod') || form.getAttribute('method'))?.toLowerCase() !== 'post') return;
    event.preventDefault();
    if (inFlight.has(form)) return;
    inFlight.add(form);
    form.querySelector('[data-feedback-error]')?.remove();
    const target = form.dataset.formFeedback;
    const transferIcon = transferIcons[target];
    const status = document.createElement('span');
    status.className = 'feedback-button-status';
    status.innerHTML = (transferIcon ? '<span class="feedback-transfer-bubble" aria-hidden="true"></span>' : '') +
      '<span class="feedback-spinner" aria-hidden="true"></span>' +
      (transferIcon
        ? transferIcon
        : '<svg class="feedback-check" width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="m5 12 4 4L19 6" pathLength="1" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>') +
      '<span class="feedback-label" role="status"></span>';
    const { width, height } = button.getBoundingClientRect();
    const diameter = transferIcon ? 48 : 44;
    status.style.setProperty('--feedback-width', width / diameter);
    status.style.setProperty('--feedback-height', height / diameter);
    const label = status.querySelector('.feedback-label');
    button.append(status);
    button.dataset.feedbackState = 'pending';
    label.textContent = button.dataset.confirmSubmit;
    button.setAttribute('aria-disabled', 'true');
    const firstTurn = waitForAnimation(status.querySelector('.feedback-spinner'), transferIcon ? 'feedback-transfer-turn' : 'feedback-first-turn');
    function resetButton() {
      status.remove();
      delete button.dataset.feedbackState;
      button.removeAttribute('aria-disabled');
      inFlight.delete(form);
    }
    let navigating = false;
    try {
      const fields = new FormData(form);
      if (button.name) fields.append(button.name, button.value);
      const response = await fetch(url, {
        method: 'POST', credentials: 'same-origin',
        headers: { 'x-gridacre-form-feedback': '1' },
        body: form.getAttribute('enctype') === 'multipart/form-data' ? fields : new URLSearchParams(fields)
      });
      const type = response.headers.get('content-type') || '';
      const data = type.includes('application/json') ? await response.json() : null;
      const markup = data ? null : new DOMParser().parseFromString(await response.text(), 'text/html');
      const message = data?.error || markup?.querySelector('main [role="alert"], [data-deposit-message]')?.textContent.trim();
      const confirmed = response.ok && response.headers.get('x-gridacre-form-confirmed') === '1';
      const page = confirmed && markup ? targetFor(markup, target) : null;
      const next = confirmed && data?.location ? new URL(data.location, location.href) : null;
      if (!page && (!next || next.origin !== location.origin)) {
        return report(form, message || (response.redirected ? 'Your session may have expired. Sign in again and check your activity.' :
          'We could not confirm this request. Check your details and try again.'));
      }
      await firstTurn;
      if (target === 'withdrawal') {
        const bounds = status.getBoundingClientRect();
        const remainingX = document.documentElement.clientWidth - (bounds.left + bounds.width / 2) - 32;
        const remainingY = bounds.top + bounds.height / 2 - 18;
        const flight = Math.max(40, Math.min(620, remainingX));
        status.style.setProperty('--feedback-flight-x', flight + 'px');
        status.style.setProperty('--feedback-flight-y', -Math.max(32, Math.min(flight * 0.76, remainingY)) + 'px');
      }
      button.dataset.feedbackState = 'done';
      if (!transferIcon) label.textContent = button.dataset.feedbackDone || 'Confirmed';
      if (transferIcon) {
        const plane = status.querySelector('.feedback-plane');
        if (plane) await waitForAnimation(plane, 'feedback-plane-flight');
        else await waitForAnimation(status.querySelector('.feedback-wallet'), 'feedback-wallet-settle');
      } else {
        await (waitForAnimation(status.querySelector('.feedback-check path'), 'feedback-draw') ||
          (reducedMotion.matches ? undefined : new Promise(resolve => setTimeout(resolve, 180))));
      }
      if (next) {
        if (target === 'signin') {
          window.gridacreNavigation?.navigate(next, next.pathname.startsWith('/admin') ? 'Opening Admin…' : 'Opening your dashboard…');
        } else {
          document.dispatchEvent(new Event('gridacre:quiet-navigation'));
        }
        const restore = () => {
          window.removeEventListener('pageshow', restore);
          window.navigation?.removeEventListener('navigateerror', restore);
          resetButton();
        };
        window.addEventListener('pageshow', restore, { once: true });
        window.navigation?.addEventListener('navigateerror', restore, { once: true });
        location.assign(next);
        navigating = true;
      } else replacePage(page, response, target);
    } catch {
      report(form, target === 'withdrawal'
        ? 'We could not confirm your withdrawal. Check Withdrawal activity before trying again.'
        : target === 'deposit'
        ? 'We could not confirm your deposit. Check Deposit history before trying again.'
        : target === 'action'
          ? 'We could not confirm this request. Check your account activity before trying again.'
          : 'We could not confirm this request. Check your connection and try again.');
    } finally {
      if (!navigating) resetButton();
    }
  });
})();
