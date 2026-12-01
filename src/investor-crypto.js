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

const demo = cryptoPage?.querySelector('[data-demo-deposit]');
if (demo) {
  const choices = cryptoPage.querySelectorAll('[data-demo-asset]');
  let selected = choices[0];
  for (const choice of choices) {
    choice.addEventListener('click', () => {
      selected = choice;
      for (const option of choices) option.setAttribute('aria-pressed', String(option === choice));
      cryptoPage.querySelector('[data-crypto-network]').textContent = choice.dataset.network;
    });
  }
  demo.addEventListener('submit', event => {
    event.preventDefault();
    const id = new FormData(demo).get('txid');
    const row = document.createElement('li');
    row.textContent = selected.querySelector('b').textContent + ' · ' + id + ' · Pending review';
    cryptoPage.querySelector('[data-no-deposits]')?.remove();
    cryptoPage.querySelector('[data-crypto-history]').prepend(row);
    cryptoPage.querySelector('[data-deposit-message]').textContent = 'Sample submission added to this preview.';
    demo.reset();
  });
}
