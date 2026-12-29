(() => {
  let pending;
  let opener;
  const findDialog = () => document.querySelector('[data-admin-dialog]');

  function show(dialog) {
    if (!dialog?.showModal) return;
    dialog.removeAttribute('open');
    dialog.addEventListener('cancel', event => {
      event.preventDefault();
      dialog.querySelector('[data-admin-close]').click();
    });
    dialog.showModal();
    dialog.querySelector('h2')?.focus({ preventScroll: true });
  }

  function clearDialog() {
    const dialog = findDialog();
    if (dialog?.open) dialog.close();
    dialog?.remove();
  }

  function renderDialog(dialog) {
    clearDialog();
    if (dialog) {
      document.querySelector('.operations').append(dialog);
      show(dialog);
    } else opener?.focus({ preventScroll: true });
  }

  show(findDialog());
  document.addEventListener('click', async event => {
    const link = event.target.closest('[data-admin-open],[data-admin-close]');
    if (!link || !link.href || event.defaultPrevented || event.button || event.metaKey ||
        event.ctrlKey || event.shiftKey || event.altKey || !window.HTMLDialogElement?.prototype.showModal) return;
    const url = new URL(link.href);
    if (url.origin !== location.origin || url.pathname !== location.pathname) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    if (!findDialog() && link.hasAttribute('data-admin-open')) opener = link;
    pending?.abort();
    const request = new AbortController();
    pending = request;
    const trigger = link;
    trigger.setAttribute('aria-busy','true');
    try {
      const response = await fetch(url, { signal: request.signal, headers: { accept: 'text/html' } });
      if (response.redirected || !response.ok) {
        location.assign(response.url || url);
        return;
      }
      const doc = new DOMParser().parseFromString(await response.text(), 'text/html');
      if (request.signal.aborted) return;
      const dialog = doc.querySelector('[data-admin-dialog]');
      if (link.hasAttribute('data-admin-open') && !dialog) {
        location.assign(url);
        return;
      }
      if (link.hasAttribute('data-admin-close') && !dialog) {
        history.replaceState(null, '', url);
      } else if (!findDialog()) {
        history.pushState(null, '', url);
      } else {
        history.replaceState(null, '', url);
      }
      renderDialog(dialog);
    } catch (error) {
      if (!request.signal.aborted) location.assign(url);
    } finally {
      trigger.removeAttribute('aria-busy');
    }
  }, true);

  window.addEventListener('popstate', () => location.reload());
})();
