const cryptoPage = document.querySelector('.crypto-deposit-screen');

const demo = cryptoPage?.querySelector('[data-demo-deposit]');
if (demo) {
  const select = demo.querySelector('[data-deposit-asset]');
  demo.addEventListener('submit', event => {
    event.preventDefault();
    const id = demo.elements.txid.value;
    const row = document.createElement('li');
    const entry = document.createElement('details');
    entry.className = 'deposit-activity-item';
    const summary = document.createElement('summary');
    summary.className = 'transfer-history-row';
    const network = document.createElement('strong');
    network.textContent = select.selectedOptions[0].textContent;
    const status = document.createElement('b');
    status.textContent = 'Pending review';
    const txid = document.createElement('code');
    txid.className = 'deposit-activity-details';
    txid.textContent = id;
    summary.append(network, status);
    entry.append(summary, txid);
    row.append(entry);
    cryptoPage.querySelector('[data-no-deposits]')?.remove();
    cryptoPage.querySelector('[data-crypto-history]').prepend(row);
    cryptoPage.querySelector('[data-deposit-message]').textContent = 'Sample submission added to this preview.';
    demo.reset();
  });
}
