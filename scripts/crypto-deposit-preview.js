const cryptoPage = document.querySelector('.crypto-deposit-screen');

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
