(() => {
  for (const toggle of document.querySelectorAll('[data-signin-show]')) toggle.hidden = false;
  document.addEventListener('click', event => {
    const toggle = event.target.closest('[data-signin-show]');
    if (!toggle) return;
    const password = document.getElementById(toggle.getAttribute('aria-controls'));
    if (!password) return;
    const showing = password.type === 'password';
    password.type = showing ? 'text' : 'password';
    toggle.textContent = showing ? 'Hide' : 'Show';
  });
})();
