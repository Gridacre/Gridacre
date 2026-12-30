(() => {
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

  function showSignInLoader() {
    const loader = document.createElement('dialog');
    loader.className = 'signin-logo-loader';
    loader.setAttribute('aria-label', 'Opening your dashboard');
    loader.innerHTML = '<div class="signin-logo-stage"><svg viewBox="0 0 64 64" width="64" height="64" aria-hidden="true"><rect x="1" y="1" width="29" height="29" rx="4"/><rect x="34" y="1" width="29" height="29" rx="4"/><rect x="1" y="34" width="29" height="29" rx="4"/><rect x="34" y="34" width="29" height="29" rx="4"/></svg><p role="status">Opening your dashboard…</p></div>';
    document.body.append(loader);
    loader.addEventListener('cancel', event => event.preventDefault());
    loader.showModal();
    return loader;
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
    return markup.querySelector('.signin-shell') || markup.querySelector('main .login');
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
        document.body.replaceChildren(page);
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

  document.addEventListener('submit', async event => {
    const form = event.target;
    const button = event.submitter || form.querySelector?.('[data-confirm-submit]');
    if (!form.matches(selector) || !button?.hasAttribute('data-confirm-submit') || event.defaultPrevented) return;
    if (!window.fetch || !window.DOMParser) return;
    const url = new URL(form.action);
    if (url.origin !== location.origin || form.method !== 'post') return;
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
    if (transferIcon) {
      const { width, height } = button.getBoundingClientRect();
      status.style.setProperty('--feedback-width', width / 48);
      status.style.setProperty('--feedback-height', height / 48);
    }
    const label = status.querySelector('.feedback-label');
    button.append(status);
    button.dataset.feedbackState = 'pending';
    label.textContent = button.dataset.confirmSubmit;
    button.setAttribute('aria-disabled', 'true');
    const firstTurn = waitForAnimation(status.querySelector('.feedback-spinner'), transferIcon ? 'feedback-transfer-turn' : 'feedback-first-turn');
    let logoLoader;
    function resetButton() {
      logoLoader?.remove();
      status.remove();
      delete button.dataset.feedbackState;
      button.removeAttribute('aria-disabled');
      inFlight.delete(form);
    }
    let navigating = false;
    try {
      const response = await fetch(url, {
        method: 'POST', credentials: 'same-origin',
        headers: { 'x-gridacre-form-feedback': '1' },
        body: new URLSearchParams(new FormData(form, button))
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
      if (!transferIcon) label.textContent = 'Confirmed';
      if (transferIcon) {
        const plane = status.querySelector('.feedback-plane');
        if (plane) await waitForAnimation(plane, 'feedback-plane-flight');
        else await waitForAnimation(status.querySelector('.feedback-wallet'), 'feedback-wallet-settle');
      } else {
        await (waitForAnimation(status.querySelector('.feedback-check path'), 'feedback-draw') ||
          new Promise(resolve => setTimeout(resolve, 180)));
      }
      if (next) {
        if (target === 'signin' && window.HTMLDialogElement?.prototype.showModal) {
          logoLoader = showSignInLoader();
          await waitForAnimation(logoLoader.querySelector('svg'), 'signin-logo-pulse');
        }
        location.assign(next);
        window.addEventListener('pageshow', resetButton, { once: true });
        navigating = true;
      } else replacePage(page, response, target);
    } catch {
      report(form, target === 'withdrawal'
        ? 'We could not confirm your withdrawal. Check Withdrawal activity before trying again.'
        : target === 'deposit'
        ? 'We could not confirm your deposit. Check Deposit history before trying again.'
        : 'We could not confirm this request. Check your connection and try again.');
    } finally {
      if (!navigating) resetButton();
    }
  });
})();
