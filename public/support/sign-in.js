(() => {
  const passwordToggle = document.querySelector('[data-signin-show]');
  if (passwordToggle) {
    const password = document.getElementById(passwordToggle.getAttribute('aria-controls'));
    passwordToggle.hidden = false;
    passwordToggle.addEventListener('click', () => {
      const showing = password.type === 'password';
      password.type = showing ? 'text' : 'password';
      passwordToggle.textContent = showing ? 'Hide' : 'Show';
    });
  }

  const form = document.querySelector('[data-signin-form]');
  if (!form) return;
  const primary = form.querySelector('[data-signin-pending]');
  const progress = document.querySelector('[data-signin-progress]');
  const label = primary.querySelector('span');
  const original = label.textContent;
  form.addEventListener('submit', event => {
    if (event.defaultPrevented) return;
    if (form.hasAttribute('aria-busy')) {
      event.preventDefault();
      return;
    }
    if (event.submitter && event.submitter !== primary && !event.submitter.hasAttribute('data-signin-resend')) return;
    const pending = event.submitter?.dataset.signinResend || primary.dataset.signinPending;
    form.setAttribute('aria-busy', 'true');
    primary.setAttribute('data-busy', '');
    primary.setAttribute('aria-disabled', 'true');
    label.textContent = pending;
    progress.textContent = pending;
  });

  window.addEventListener('pageshow', () => {
    form.removeAttribute('aria-busy');
    primary.removeAttribute('data-busy');
    primary.removeAttribute('aria-disabled');
    label.textContent = original;
    progress.textContent = '';
  });
})();
