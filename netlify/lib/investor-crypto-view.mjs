import { checkIcon, dashboardHeading, pairedEmblem } from './investor-brand.mjs';
import { icon } from './investor-navigation.mjs';
import QRCode from 'qrcode';
import { cryptoDestinations, depositAmountPattern } from './crypto-destinations.mjs';
import { balanceMarkup, day, escape } from './investor-dashboard-view.mjs';

export async function cryptoDepositBody({ selected, enabled = false, preview = false, sandbox = false,
  rows = [], message = '', amount = '', txid = '', submitted, submittedDeposit
} = {}) {
  const route = preview ? '/dashboard-deposits.html' : '/dashboard/deposits';
  const active = cryptoDestinations.find(item => item.id === selected) ?? cryptoDestinations[0];
  const usable = enabled && !preview;
  const showAddress = usable && !sandbox;
  const qr = showAddress ? await QRCode.toString(active.address, { type: 'svg', margin: 3, errorCorrectionLevel: 'M' }) : '';
  const networkLabel = item => `${item.asset} · ${item.network}`;
  const choices = cryptoDestinations.map(item =>
    `<option value="${item.id}"${item.id === active.id ? ' selected' : ''}>${escape(networkLabel(item))}</option>`).join('');
  const history = rows.map(row => {
    const item = cryptoDestinations.find(candidate => candidate.id === row.asset);
    const status = row.status === 'approved' ? 'Credited' : row.status === 'rejected' ? 'Rejected' : 'Pending review';
    const reported = row.reported_amount ? `${escape(row.reported_amount)} ${escape(item?.asset ?? '')}` : '';
    const credited = row.status === 'approved';
    const timestamp = row.created_at instanceof Date ? row.created_at.toISOString() : row.created_at;
    return `<li><details class="deposit-activity-item">
      <summary class="transfer-history-row"><span><strong>${credited ? balanceMarkup(BigInt(row.credited_cents)) : reported || escape(item?.asset || '')}</strong>
      <small>${escape(item?.network || '')}${timestamp ? ` · ${day(timestamp.slice(0, 10))}` : ''}</small></span>
      <b class="crypto-history-status">${row.status === 'pending' ? icon('clock') : ''}${status}</b></summary>
      <div class="deposit-activity-details">${reported ? `<small>Reported amount · ${reported}</small>` : ''}
      <small>Transaction ID</small><code>${escape(row.txid)}</code></div>
    </details></li>`;
  }).join('');
  const submittedRow = submitted && (submittedDeposit || rows.find(row => row.asset === active.id && row.txid === submitted));
  const title = submittedRow?.status === 'pending' ? 'Your deposit is pending review' :
    submittedRow?.status === 'approved' ? 'Your deposit was credited' :
    submittedRow?.status === 'rejected' ? 'Deposit declined' : 'Deposit received';
  const receiptIcon = submittedRow?.status === 'approved' ? checkIcon :
    icon(submittedRow?.status === 'rejected' ? 'close' : 'clock');
  const confirmation = submitted ? `<dialog class="light-sheet transfer-confirm deposit-confirm" aria-labelledby="deposit-confirm-title" data-open-on-load>
    ${pairedEmblem(receiptIcon)}
    <h2 id="deposit-confirm-title">${title}</h2>
    ${submittedRow?.reported_amount ? `<strong class="transfer-receipt-amount">${escape(submittedRow.reported_amount)} <span>${active.asset}</span></strong>
    <p>Reported deposit amount<br>${escape(active.network)}</p>` : `<p>${escape(active.network)}</p>`}
    <button class="light-cta" data-deposit-done type="button">Done</button></dialog>` : '';
  return `<main id="main" class="transfer-page crypto-deposit-screen">
    <a class="withdrawal-back" data-no-page-loader href="${preview ? '/dashboard-wallet.html' : '/dashboard/wallet'}">Back to wallet</a>
    ${dashboardHeading('Deposit crypto', icon('arrowIn'))}
    <section class="transaction-card">
    ${usable || preview ? `<form class="crypto-submission" action="${route}?asset=${active.id}" method="post" ${preview ? 'data-demo-deposit' : 'data-form-feedback="deposit"'}>
      ${usable ? `<label class="transaction-amount checkout-amount">Amount sent (${active.asset})
      <span><input name="amount" type="text" inputmode="decimal" autocomplete="off" maxlength="21" placeholder="0.00"
        required pattern="${depositAmountPattern(active.decimals)}" value="${escape(amount)}"></span></label>` : ''}
      <label class="transfer-field">Asset and network<select name="asset" data-deposit-asset>${choices}</select></label>
      ${usable ? `<noscript><p class="deposit-network-links">Load network: ${cryptoDestinations.map(item => `<a href="${route}?asset=${item.id}">${escape(networkLabel(item))}</a>`).join(' ')}</p></noscript>` : ''}
      <details class="deposit-destination">
        <summary>Receiving address and QR code</summary>
        ${showAddress ? `<p>Send only ${active.asset} on ${escape(active.network)}.</p>
        <div class="crypto-qr" aria-hidden="true">${qr}</div>
        <label class="transfer-field">Receiving address
          <input id="crypto-receive-address" value="${active.address}" readonly spellcheck="false"></label>
        <button class="light-muted" type="button" data-copy-crypto>Copy address</button>
        <p data-copy-status role="status"></p>
        <p>Compare the full address against the address you verified separately before sending. Enter the amount after any withdrawal fee.</p>
        ${active.contract ? `<details><summary>Supported token contract</summary><code>${active.contract}</code></details>` : ''}`
        : '<p>Live addresses and payments are disabled in this preview.</p>'}
      </details>
      <label class="transfer-field">Transaction ID
        <input name="txid" autocomplete="off" spellcheck="false" maxlength="66" value="${escape(txid)}" required pattern="(?:0[xX])?[A-Fa-f0-9]{64}"></label>
      <button class="light-cta" type="submit"${usable ? ' data-confirm-submit="Submitting your deposit"' : ''}><span>Submit for review</span></button>
      ${message || preview ? `<p data-deposit-message role="status">${escape(message)}</p>` : ''}
    </form>` : '<p>Crypto deposits are unavailable.</p>'}
    </section>
    <section class="transfer-history crypto-history" aria-labelledby="crypto-history-title"><h2 id="crypto-history-title">Deposit activity</h2>
      <ul data-crypto-history>${history}</ul>${history ? '' : '<p data-no-deposits>No deposits recorded.</p>'}
    </section>${confirmation}
  </main>`;
}
