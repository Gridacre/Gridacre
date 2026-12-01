const cryptoPage = document.querySelector('.crypto-deposit-screen');
const copy = cryptoPage?.querySelector('[data-copy-crypto]');

copy?.addEventListener('click', async () => {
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
