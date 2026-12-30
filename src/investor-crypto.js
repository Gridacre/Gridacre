const cryptoPage = document.querySelector('.crypto-deposit-screen');

cryptoPage?.addEventListener('change', async event => {
  const select = event.target.closest('[data-deposit-asset]');
  if (!select) return;
  const form = select.form;
  const url = new URL(form.action);
  const current = url.searchParams.get('asset');
  if (select.value === current) return;
  if (form.querySelector('[data-feedback-state]')) {
    select.value = current;
    return;
  }

  url.searchParams.set('asset', select.value);
  const submit = form.querySelector('[data-confirm-submit]');
  const details = form.querySelector('.deposit-destination');
  const hadFocus = document.activeElement === select;
  form.setAttribute('aria-busy', 'true');
  select.disabled = submit.disabled = true;
  if (details) details.hidden = true;
  try {
    const response = await fetch(url);
    if (response.redirected) return location.assign(url);
    const markup = new DOMParser().parseFromString(await response.text(), 'text/html');
    const nextForm = markup.querySelector('.crypto-submission');
    const nextSelect = nextForm?.querySelector('[data-deposit-asset]');
    if (!response.ok || nextSelect?.value !== url.searchParams.get('asset')) throw new Error('Network unavailable.');
    form.replaceWith(nextForm);
    history.replaceState(null, '', url);
    if (hadFocus) nextSelect.focus({ preventScroll: true });
  } catch {
    select.value = current;
    let note = form.querySelector('[data-deposit-message]');
    if (!note) {
      note = document.createElement('p');
      note.setAttribute('data-deposit-message', '');
      note.setAttribute('role', 'status');
      form.append(note);
    }
    note.textContent = 'Could not load that network. Try again.';
  } finally {
    form.removeAttribute('aria-busy');
    select.disabled = submit.disabled = false;
    if (details) details.hidden = false;
    if (hadFocus && select.isConnected && document.activeElement === document.body) select.focus({ preventScroll: true });
  }
});

cryptoPage?.addEventListener('click', async event => {
  if (!event.target.closest('[data-copy-crypto]')) return;
  const address = cryptoPage.querySelector('#crypto-receive-address');
  const status = cryptoPage.querySelector('[data-copy-status]');
  try {
    await navigator.clipboard.writeText(address.value);
    status.textContent = 'Address copied.';
  } catch {
    address.select();
    status.textContent = 'Select and copy the full address above.';
  }
});
