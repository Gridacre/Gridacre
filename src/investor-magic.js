const confirmation = document.querySelector('[data-magic-confirm]');
const token = new URLSearchParams(location.hash.slice(1)).get('token_hash') || '';
if (confirmation) {
  history.replaceState(null, '', location.pathname);
  if (/^(?:[a-f0-9]{56}|[a-f0-9]{64})$/i.test(token)) {
    confirmation.elements.token_hash.value = token;
    confirmation.querySelector('button').disabled = false;
  } else {
    document.querySelector('[data-magic-status]').textContent = 'This link is incomplete. Request a new link below.';
  }
}
