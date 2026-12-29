import { dashboardHeading } from './investor-brand.mjs';
import { icon } from './investor-navigation.mjs';
import QRCode from 'qrcode';
import { cryptoDestinations, depositAmountPattern } from './crypto-destinations.mjs';
import { balanceMarkup, escape } from './investor-dashboard-view.mjs';

export async function cryptoDepositBody({ selected, enabled = false, preview = false, rows = [], message = '', amount = '', txid = '' } = {}) {
  const route = preview ? '/dashboard-deposits.html' : '/dashboard/deposits';
  const active = cryptoDestinations.find(item => item.id === selected) ?? cryptoDestinations[0];
  const usable = enabled && !preview;
  const qr = usable ? await QRCode.toString(active.address, { type: 'svg', margin: 3, errorCorrectionLevel: 'M' }) : '';
  const choices = cryptoDestinations.map(item => preview
    ? `<button type="button" aria-pressed="${item.id === active.id}" data-demo-asset="${item.id}" data-network="${item.network}"><b>${item.asset}</b><span>${item.network}</span></button>`
    : `<a href="${route}?asset=${item.id}"${item.id === active.id ? ' aria-current="true"' : ''}><b>${item.asset}</b><span>${item.network}</span></a>`).join('');
  const history = rows.map(row => {
    const item = cryptoDestinations.find(candidate => candidate.id === row.asset);
    const status = row.status === 'approved' ? 'Credited' : row.status === 'rejected' ? 'Rejected' : 'Pending review';
    const reported = row.reported_amount ? `${escape(row.reported_amount)} ${item?.asset ?? ''} reported` : '';
    const credited = row.status === 'approved';
    return `<li><div><b>${credited ? balanceMarkup(BigInt(row.credited_cents)) : reported || escape(item?.asset || '')}</b>
      ${credited && reported ? `<small>${reported}</small>` : ''}
      <small>${escape(item?.network || '')}</small><small>${escape(row.txid)}</small></div><strong>${status}</strong></li>`;
  }).join('');
  return `<main id="main" class="crypto-deposit-screen">
    ${dashboardHeading('Deposit crypto', icon('arrowIn'))}
    <nav class="crypto-choices" aria-label="Asset and network">${choices}</nav>
    <section class="crypto-address-card">
      <h2 data-crypto-network>${active.network}</h2>
      ${usable ? `<p>Send only ${active.asset} on this network.</p>
      <div class="crypto-qr" aria-hidden="true">${qr}</div>
      <label for="crypto-receive-address">Receiving address</label>
      <input id="crypto-receive-address" class="crypto-address" value="${active.address}" readonly spellcheck="false">
      <button class="light-muted" type="button" data-copy-crypto>Copy address</button>
      <p data-copy-status role="status"></p>
      <p>Compare the full address against the address you verified separately before sending.</p>
      ${active.contract ? `<details><summary>Supported token contract</summary><code>${active.contract}</code></details>` : ''}`
      : `<p>${preview ? 'Preview only. Live addresses and payments are disabled.' : 'Crypto deposits are unavailable.'}</p>`}
    </section>
    ${usable || preview ? `<form class="crypto-submission" action="${route}?asset=${active.id}" method="post"${preview ? ' data-demo-deposit' : ''}>
      <h2>Submit a transaction</h2>
      ${usable ? `<label for="deposit-amount">Amount sent (${active.asset})</label>
      <input id="deposit-amount" name="amount" type="text" inputmode="decimal" autocomplete="off" maxlength="21"
        required pattern="${depositAmountPattern(active.decimals)}" value="${escape(amount)}" aria-describedby="deposit-amount-hint">
      <p id="deposit-amount-hint">Enter the amount after any withdrawal fee.</p>` : ''}
      <label for="deposit-txid">Transaction ID</label><input id="deposit-txid" name="txid" autocomplete="off" spellcheck="false" maxlength="66" value="${escape(txid)}" required pattern="(?:0[xX])?[A-Fa-f0-9]{64}">
      <button class="light-cta" type="submit">Submit for review</button>
      <p data-deposit-message role="status">${escape(message)}</p>
    </form>` : ''}
    <section class="crypto-history" aria-labelledby="crypto-history-title"><h2 id="crypto-history-title">Deposit history</h2>
      <ul data-crypto-history>${history}</ul>${history ? '' : '<p data-no-deposits>No deposits recorded.</p>'}
    </section>
  </main>`;
}
