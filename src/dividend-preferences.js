(() => {
  function setEnabled(button, enabled) {
    button.setAttribute('aria-checked', String(enabled));
    button.value = enabled ? 'disable' : 'enable';
  }

  document.addEventListener('submit', async event => {
    const form = event.target;
    if (!form.matches('[data-dividend-preference-form]')) return;
    const button = form.querySelector('[role="switch"]');
    const status = form.querySelector('[role="status"]');
    const dividendPreferenceError = form.closest('.dividend-preferences').querySelector('[data-dividend-preference-error]');
    event.preventDefault();
    if (button.disabled || button.getAttribute('aria-disabled') === 'true') return;

    const previous = button.getAttribute('aria-checked') === 'true';
    const body = new URLSearchParams(new FormData(form));
    body.set('mode', button.value);
    status.textContent = '';
    if (dividendPreferenceError.dataset.portfolio === button.getAttribute('aria-label')) {
      dividendPreferenceError.hidden = true;
    }
    button.setAttribute('aria-disabled', 'true');
    setEnabled(button, !previous);

    let failureMessage = 'Could not confirm the change. Refresh to check the saved setting.';
    try {
      const response = await fetch(form.action, {
        method: 'POST', headers: { Accept: 'application/json' }, body,
        redirect: 'error', signal: AbortSignal.timeout?.(12000)
      });
      const result = await response.json();
      if (!response.ok || typeof result?.enabled !== 'boolean') {
        if (response.status < 500 && typeof result?.error === 'string') failureMessage = result.error;
        throw new Error('Dividend preference was not confirmed.');
      }
      setEnabled(button, result.enabled);
      status.textContent = result.enabled ? 'Automatic reinvestment is on.' : 'Automatic reinvestment is off.';
    } catch {
      setEnabled(button, previous);
      dividendPreferenceError.dataset.portfolio = button.getAttribute('aria-label');
      dividendPreferenceError.hidden = false;
      dividendPreferenceError.textContent = failureMessage;
    } finally {
      button.removeAttribute('aria-disabled');
    }
  }, { capture:true });
})();
