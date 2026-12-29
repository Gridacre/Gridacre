import { accountEmblem, pairedEmblem, checkIcon } from './investor-brand.mjs';
import { randomUUID } from 'node:crypto';
import { adminCard, adminModal, adminWorkspaceHead } from './admin-workspace.mjs';
import { renderAdminNavigation } from '../../src/admin-shell.js';
import { cryptoDestinations, depositAmountPattern, validateWithdrawalDestination } from './crypto-destinations.mjs';
import { icon } from './investor-navigation.mjs';
import { amountString, balanceMarkup, day, escape, money, moneyDisplayHead, pageLoaderHead, pageLoader } from './investor-dashboard-view.mjs';

export const earningsPath = '/dashboard/earnings';
export const adminEarningsPath = '/admin/earnings';
const uuid = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;

function hundredths(input) {
  if (!/^(?:0|[1-9][0-9]{0,10})(?:\.[0-9]{1,2})?$/.test(input)) return null;
  const [whole, decimal = ''] = input.split('.');
  return BigInt(whole) * 100n + BigInt(decimal.padEnd(2, '0'));
}

const dollars = value => money(value == null ? null : BigInt(value));
const assetLabel = id => {
  const item = cryptoDestinations.find(item => item.id === id);
  return item ? item.asset + ' · ' + item.network : '';
};
const label = kind => kind === 'payout' ? 'Earnings payout' : 'Crypto withdrawal';
const state = status => ({ pending: 'Pending review', sending: 'Awaiting manual send confirmation', sent: 'Sent', approved: 'Credited to wallet', rejected: 'Declined' })[status];
const dateOf = timestamp => day(timestamp.slice(0, 10));
const value = (form, key) => String(form.get(key) ?? '').trim();

async function readForm(request) {
  if (!request.headers.get('content-type')?.startsWith('application/x-www-form-urlencoded')) return new URLSearchParams();
  const body = await request.text();
  return body.length <= 8192 ? new URLSearchParams(body) : new URLSearchParams();
}

export async function submitCashRequest(request, client, service, userId) {
  const form = await readForm(request);
  const key = value(form, 'key');
  const kind = value(form, 'kind');
  const cents = hundredths(value(form, 'amount'));
  if (!uuid.test(key) || !cents || cents > 1000000000000n) return { error:'Enter a valid USD amount.', kind };
  let result;
  if (kind === 'payout') {
    result = await client.rpc('gridacre_request_cash', {
      p_key: key, p_kind: 'payout', p_cents: String(cents)
    });
  } else if (kind === 'withdrawal') {
    const asset = value(form, 'asset');
    const address = value(form, 'destination');
    if (address.length > 90 || !validateWithdrawalDestination(asset, address)) {
      return { error:'Enter a valid wallet address for the selected network.', kind };
    }
    result = await service.rpc('gridacre_request_withdrawal', {
      p_user: userId, p_key: key, p_cents: String(cents), p_asset: asset, p_destination: address
    });
  } else {
    return { error:'Select a request type.', kind };
  }
  const { data, error } = result;
  if (error?.code === '22023') return { error:error.message, kind };
  if (error) throw error;
  return { id:data, kind };
}

function payoutForm(max, preview) {
  if (max == null || BigInt(max) <= 0n) return '<p>No earnings are available to request yet.</p>';
  const maxAmount = amountString(BigInt(max), 2);
  return `<form method="post" action="${preview ? '/dashboard-earnings.html' : earningsPath}" class="cash-form"${preview ? ' data-preview-payout' : ''}>
    <input type="hidden" name="key" value="${randomUUID()}"><input type="hidden" name="kind" value="payout">
    <label class="cash-amount">Payout amount (USD)
      <span><b aria-hidden="true">$</b><input name="amount" type="number" inputmode="decimal" min="0.01" max="${maxAmount}" step="0.01" placeholder="0.00" required></span>
    </label>
    <button class="light-cta" type="submit">Request payout</button>
    ${preview ? '<p role="status" data-payout-preview-status hidden></p>' : ''}
  </form>`;
}

export function withdrawalBody(data, { notice, requestId, preview = false } = {}) {
  const request = data.requests.find(row => row.id === requestId && row.kind === 'withdrawal');
  const completed = request?.status === 'sent';
  const confirmation = (request || preview) ? `<dialog class="light-sheet transfer-confirm" aria-labelledby="transfer-confirm-title" ${request ? 'data-open-on-load' : 'data-preview-transfer-confirm'}>
    ${pairedEmblem(completed || preview ? checkIcon : '<span aria-hidden="true">…</span>')}
    <h2 id="transfer-confirm-title">${completed ? 'Transfer completed!' : request?.status === 'rejected' ? 'Withdrawal declined' : 'Withdrawal requested'}</h2>
    <p>${request && completed ? `Transfer of <strong>${dollars(request.usd_cents)}</strong> has been sent to your ${escape(assetLabel(request.asset))} address.` :
      request?.status === 'rejected' ? 'This withdrawal was declined.' : 'Your withdrawal is queued for manual review.'}</p>
    <button class="light-cta" data-investor-close type="button">Done</button></dialog>` : '';
  const max = data.wallet.cash;
  return `<main class="transfer-page" id="main"><h1>Withdraw crypto</h1>
    ${notice ? `<p class="cash-message" role="alert">${escape(notice)}</p>` : ''}
    <section class="transaction-card">
    ${data.wallet.reconciled && max != null && BigInt(max) > 0n ? `<form method="post" action="${earningsPath}?view=withdraw" ${preview ? 'data-preview-transfer' : ''}>
      <input type="hidden" name="key" value="${randomUUID()}"><input type="hidden" name="kind" value="withdrawal">
      <label class="transaction-amount reference-field">Enter an amount (USD)<span><b aria-hidden="true">$</b><input name="amount" type="number" inputmode="decimal" min="0.01" max="${amountString(BigInt(max),2)}" step="0.01" placeholder="0.00" required></span></label>
      <span class="account-balance-pill">${accountEmblem()} Balance ${dollars(max)}</span>
      <label class="transfer-field">Asset and network<select name="asset" required><option value="">Choose a network</option>${cryptoDestinations.map(asset => `<option value="${asset.id}">${assetLabel(asset.id)}</option>`).join('')}</select></label>
      <label class="transfer-field">Receiving wallet address<input name="destination" maxlength="90" autocomplete="off" autocapitalize="off" spellcheck="false" required></label>
      <button class="light-cta" type="submit">Request withdrawal</button>
    </form>` : `<p>${data.wallet.reconciled ? 'No cash is available to withdraw.' : 'Your wallet balance is being reconciled.'}</p>`}
    </section>
    ${data.requests.some(row=>row.kind==='withdrawal') ? `<section class="transfer-history"><h2>Withdrawal activity</h2><ul>${data.requests.filter(row=>row.kind==='withdrawal').map(row=>`<li><a href="${preview ? '/dashboard-transfer.html' : earningsPath+'?view=withdraw&amp;request='+encodeURIComponent(row.id)}"><span><strong>${dollars(row.usd_cents)}</strong><small>${escape(assetLabel(row.asset))} · ${dateOf(row.created_at)}</small></span><b>${state(row.status)}</b></a></li>`).join('')}</ul></section>` : ''}
    ${confirmation}</main>`;
}

export function earningsBody(data, notice, error, { preview = false } = {}) {
  const metricAmount = value => balanceMarkup(value == null ? null : BigInt(value));
  return `<main class="cash-workspace" id="main">
  <a class="cash-wallet-link" href="${preview ? '/dashboard-wallet.html' : '/dashboard/wallet'}">${accountEmblem()} Gridacre Wallet</a>
  <h1>Earnings and withdrawals</h1>
  ${notice ? `<p class="cash-message" role="${error ? 'alert' : 'status'}">${escape(notice)}</p>` : ''}
  <dl class="cash-metrics cash-summary">
  <div><dt>Accrued earnings</dt><dd>${metricAmount(data.accrued)}</dd></div>
  <div><dt>Available for payout</dt><dd>${metricAmount(data.eligible)}</dd></div>
  <div><dt>Payouts under review</dt><dd>${metricAmount(data.pending)}</dd></div>
  </dl>
  <div class="cash-columns">
    <section class="cash-card cash-action"><h2><span class="dashboard-panel-icon">${icon('arrowIn')}</span> Request a payout</h2>
      <p>Earnings post weekly. Each purchase reaches its first payout checkpoint after 30 days. Approved payouts go to your wallet.</p>
      ${payoutForm(data.eligible, preview)}</section>
    <section class="cash-card cash-action cash-withdraw-entry"><h2><span class="dashboard-panel-icon">${icon('arrowOut')}</span> Withdraw crypto</h2>
      <div class="cash-withdraw-balance">${accountEmblem()}<div><span>Wallet balance</span><strong>${metricAmount(data.wallet.cash)}</strong></div></div>
      <a class="light-cta" href="${preview ? '/dashboard-withdraw.html' : earningsPath+'?view=withdraw'}">Withdraw</a>
    </section>
  </div>
  <section class="cash-card"><h2>Portfolio earnings</h2>
  ${!data.rows.length ? '<p>Earnings appear here after a confirmed investment starts earning.</p>' : data.rows.map(row => `<div class="cash-row">
  <h3>${escape(row.name)}</h3><dl class="cash-metrics">
  <div><dt>Annual rate</dt><dd>${row.annual_bps == null ? '—' : amountString(BigInt(row.annual_bps), 2) + '%'}</dd></div>
  <div><dt>Principal held</dt><dd>${dollars(row.held_cents)}</dd></div><div><dt>Earnings to date</dt><dd>${dollars(row.earned_cents)}</dd></div>
  </dl></div>`).join('')}</section>
  <section class="cash-card"><h2>Recent requests</h2>${!data.requests.length ? '<p>No requests yet.</p>' : data.requests.map(row => `<article class="cash-row"><h3>${label(row.kind)} · ${dollars(row.usd_cents)}</h3>
  <p>${state(row.status)} · ${dateOf(row.created_at)}${row.asset ? ' · ' + assetLabel(row.asset) : ''}</p>
  ${row.destination ? `<p class="cash-address">${escape(row.destination)}</p>` : ''}
  ${row.txid ? `<p class="cash-address">Sent ${escape(row.sent_amount)} ${row.asset.toUpperCase()} · Transaction ${escape(row.txid)}</p>` : ''}</article>`).join('')}</section></main>`;
}

const adminHeaders = {
  'cache-control': 'private, no-store',
  'content-type': 'text/html; charset=utf-8',
  'x-content-type-options': 'nosniff',
  'referrer-policy': 'same-origin',
  'x-robots-tag': 'noindex, nofollow',
  'content-security-policy': "default-src 'none'; script-src 'self'; style-src 'self'; font-src 'self'; img-src 'self'; connect-src 'self'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'"
};

function adminPage(request, content, status = 200) {
  return new Response(request.method === 'HEAD' ? null : `<!doctype html><html lang="en"><head><meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1"><title>Earnings operations | Gridacre</title>
  <link rel="stylesheet" href="/style.css"><link rel="stylesheet" href="/theme.css">${moneyDisplayHead}${pageLoaderHead}${adminWorkspaceHead}</head>
  <body class="editor theme-editor crm-shell admin-workspace">${pageLoader}${renderAdminNavigation('earnings')}
  <div class="crm-workspace">
  <main class="operations cash-operations">${content}</main></div></body></html>`, { status, headers: adminHeaders });
}

async function adminChange(form, client) {
  if (value(form, 'action') === 'rate') {
    const rate = hundredths(value(form, 'rate'));
    const effective = value(form, 'effective');
    const portfolio = value(form, 'portfolio');
    if (rate == null || rate > 10000n || !/^\d{4}-\d{2}-\d{2}$/.test(effective) || !/^[a-z0-9][a-z0-9-]{0,79}$/.test(portfolio)) {
      return 'Enter an annual rate from 0% to 100% and a valid effective date.';
    }
    const { error } = await client.rpc('gridacre_set_earning_rate', { p_portfolio: portfolio, p_effective: effective, p_bps: Number(rate) });
    if (error?.code === '22023') return error.message;
    if (error) throw error;
    return '';
  }
  const id = value(form, 'id');
  const status = value(form, 'status');
  const note = value(form, 'note');
  const hash = value(form, 'transaction').replace(/^0x/i, '').toLowerCase();
  const amount = value(form, 'sent');
  if (value(form, 'action') !== 'review' || !uuid.test(id) || !note || note.length > 1000) return 'Enter a review note.';
  if (status === 'sent' && (!/^[a-f0-9]{64}$/.test(hash) || !new RegExp('^' + depositAmountPattern(8) + '$').test(amount))) {
    return 'Enter the amount actually sent and a valid transaction hash.';
  }
  if (value(form, 'checked') !== 'yes') return 'Confirm the review instruction before saving.';
  const { error } = await client.rpc('gridacre_review_cash', {
    p_id: id, p_status: status, p_note: note, p_txid: status === 'sent' ? hash : null, p_amount: status === 'sent' ? amount : null
  });
  if (error?.code === '22023') return error.message;
  if (error?.code === '23505') return 'That transaction hash is already recorded for this network.';
  if (error?.code === 'P0002') return 'Request unavailable.';
  if (error) throw error;
  return '';
}

function decision(row, next, caption, confirmation, action) {
  return `<form class="operations-form" method="post" action="${escape(action)}">
  <input type="hidden" name="action" value="review"><input type="hidden" name="id" value="${row.id}"><input type="hidden" name="status" value="${next}">
  ${next === 'sent' ? `<label>Crypto amount sent<input name="sent" inputmode="decimal" required></label><label>Transaction hash<input name="transaction" maxlength="66" required></label>` : ''}
  <label>Private review note<textarea name="note" required maxlength="1000"></textarea></label>
  <label class="cash-confirm"><input type="checkbox" name="checked" value="yes" required> ${confirmation}</label>
  <button class="cta green" type="submit">${caption}</button></form>`;
}

export async function adminEarnings(request, client, enabled) {
  if (!enabled) return adminPage(request, '<h1>Earnings operations</h1><p>Apply the manual earnings migration and enable the Netlify setting to use this section.</p>', 503);
  if (!['GET','HEAD','POST'].includes(request.method)) return adminPage(request, 'Method not allowed.', 405);
  let notice = '';
  let previousForm;
  if (request.method === 'POST') {
    previousForm = await readForm(request);
    notice = await adminChange(previousForm, client);
    if (!notice) return new Response(null, { status: 303, headers: { ...adminHeaders, location: adminEarningsPath + '?saved=1' } });
  }
  const params = new URL(request.url).searchParams;
  const submitted = request.method === 'POST' && notice ? previousForm : null;
  const history = params.get('view') === 'history';
  const pageNumber = Number(params.get('page'));
  const page = Number.isInteger(pageNumber) && pageNumber > 0 && pageNumber < 10001 ? pageNumber : 1;
  const from = (page - 1) * 25;
  const rows = client.from('gridacre_cash_requests').select('*').order('created_at', { ascending: false })
    .order('id', { ascending: false }).range(from, from + 25);
  const results = await Promise.all([
    client.from('gridacre_investment_portfolios').select('id,name').order('name'),
    client.from('gridacre_earning_rates').select('portfolio_id,effective_on,annual_bps').order('effective_on', { ascending: false }),
    history ? rows.in('status', ['approved','sent','rejected']) : rows.in('status', ['pending','sending'])
  ]);
  for (const result of results) if (result.error) throw result.error;
  const [portfolios, rates, requests] = results.map(result => result.data);
  const today = new Date().toISOString().slice(0, 10);
  const latest = new Map();
  for (const entry of rates) {
    if (entry.effective_on <= today && !latest.has(entry.portfolio_id)) latest.set(entry.portfolio_id, entry);
  }
  const scheduled = rates.filter(row => row.effective_on > today).reverse();
  const displayRate = row => `<li>${escape(portfolios.find(p => p.id === row.portfolio_id)?.name)} · ${amountString(BigInt(row.annual_bps),2)}% · ${day(row.effective_on)}</li>`;
  const listUrl = (pageIndex, extra = {}) => {
    const query = new URLSearchParams({ view: history ? 'history' : 'queue', page: String(pageIndex), ...extra });
    return adminEarningsPath + '?' + query;
  };
  const selectedPortfolio = portfolios.find(item => item.id === (submitted?.get('portfolio') || params.get('portfolio')));
  const selectedRequest = requests.slice(0,25).find(item => item.id === (submitted?.get('id') || params.get('request')));
  let modal = '';
  if (selectedPortfolio) {
    const current = latest.get(selectedPortfolio.id);
    const scheduledRates = scheduled.filter(row => row.portfolio_id === selectedPortfolio.id);
    modal = adminModal({ title: selectedPortfolio.name, back: listUrl(page), content: `
      ${notice ? `<p role="alert">${escape(notice)}</p>` : ''}
      <p class="admin-section-note">${current ? `Current annual rate · ${amountString(BigInt(current.annual_bps),2)}% since ${day(current.effective_on)}` : 'No annual rate is configured.'}</p>
      <form class="operations-form" method="post" action="${adminEarningsPath}">
        <input type="hidden" name="action" value="rate"><input type="hidden" name="portfolio" value="${escape(selectedPortfolio.id)}">
        <label>Annual rate (%)<input name="rate" type="number" min="0" max="100" step="0.01" value="${escape(submitted?.get('rate') ?? (current ? amountString(BigInt(current.annual_bps),2) : ''))}" required></label>
        <label>Effective date (UTC)<input name="effective" type="date" min="${today}" value="${escape(submitted?.get('effective') ?? today)}" required></label>
        <p class="admin-section-note">New rates apply from the chosen date. Earlier accrued earnings keep their original rate.</p>
        <button class="cta green" type="submit">Save rate</button>
      </form>
      ${scheduledRates.length ? `<h3>Scheduled rates</h3><ul>${scheduledRates.map(displayRate).join('')}</ul>` : ''}`
    });
  } else if (selectedRequest) {
    const row = selectedRequest;
    const choices = [];
    if (row.status === 'pending' && row.kind === 'payout') choices.push(['approved', 'Approve and credit wallet', 'I verified that this payout is funded.']);
    if (row.status === 'pending' && row.kind === 'withdrawal') choices.push(['sending', 'Mark ready for manual send', 'I verified the network, destination and requested amount.']);
    if (row.status === 'sending') choices.push(['sent', 'Record completed transfer', 'I sent this transfer and verified the transaction.']);
    if (['pending','sending'].includes(row.status)) choices.push(['rejected', 'Decline request', 'I confirm no transfer or credit was made for this request.']);
    const selected = choices.find(option => option[0] === (submitted?.get('status') || params.get('decision')));
    modal = adminModal({ title: label(row.kind), back: listUrl(page), content: `
      ${notice ? `<p role="alert">${escape(notice)}</p>` : ''}
      <section class="operations-card"><h2>${dollars(row.usd_cents)}</h2>
      <p>${state(row.status)} · ${dateOf(row.created_at)} · <a href="/admin/investors?view=accounts&amp;investor=${row.user_id}">View investor</a></p>
      ${row.asset ? `<p>${escape(assetLabel(row.asset))} <strong class="cash-address">${escape(row.destination)}</strong></p>` : ''}
      ${row.txid ? `<p class="cash-address">Sent ${escape(row.sent_amount)} · Transaction ${escape(row.txid)}</p>` : ''}
      ${row.review_note ? `<p>${escape(row.review_note)}</p>` : ''}</section>
      ${selected ? `<p><a href="${escape(listUrl(page, { request: row.id }))}" data-admin-open>Back to request</a></p>${decision(row, ...selected, listUrl(page, { request: row.id, decision: selected[0] }))}` : `<div class="operations-actions">${choices.map(([next, caption], index) => `<a class="cta ${index ? 'pale' : 'green'}" href="${escape(listUrl(page,{ request: row.id, decision: next }))}" data-admin-open>${caption}</a>`).join('')}</div>`}`
    });
  }
  const portfolioCards = portfolios.map(portfolio => {
    const rate = latest.get(portfolio.id);
    return adminCard({ href: listUrl(page,{ portfolio: portfolio.id }), icon: 'trend', title: portfolio.name,
      detail: rate ? `Effective ${day(rate.effective_on)}` : 'Set an annual earning rate',
      value: rate ? amountString(BigInt(rate.annual_bps),2) + '% annually' : '',
      status: rate ? 'Current rate' : 'No rate', tone: rate ? 'good' : 'neutral' });
  }).join('');
  const requestCards = requests.slice(0,25).map(row => adminCard({
    href: listUrl(page,{ request: row.id }),
    icon: 'wallet', title: label(row.kind), detail: dateOf(row.created_at), value: dollars(row.usd_cents),
    status: state(row.status), tone: ['pending','sending'].includes(row.status) ? 'pending' : row.status === 'rejected' ? 'closed' : 'good'
  })).join('');
  return adminPage(request, `<h1>Earnings</h1>
  ${notice && !modal ? `<p role="alert">${escape(notice)}</p>` : params.has('saved') ? '<p role="status">Saved.</p>' : ''}
  <section><h2>Annual earning rates</h2><p class="admin-section-note">Select a portfolio to review its rate or schedule a change.</p>
  ${portfolioCards ? `<div class="admin-grid">${portfolioCards}</div>` : '<p>No portfolios are configured.</p>'}</section>
  <section><h2>Cash requests</h2><nav class="theme-editor-nav" aria-label="Cash request status"><a href="${adminEarningsPath}"${history ? '' : ' aria-current="page"'}>Review queue</a>
  <a href="${adminEarningsPath}?view=history"${history ? ' aria-current="page"' : ''}>Request history</a></nav>
  ${requestCards ? `<div class="admin-grid">${requestCards}</div>` : '<p>No requests to display.</p>'}
  <nav class="operations-pages" aria-label="Cash request pages">${page > 1 ? `<a href="${escape(listUrl(page - 1))}">Previous page</a>` : ''}${requests.length > 25 ? `<a href="${escape(listUrl(page + 1))}">Next page</a>` : ''}</nav>
  </section>${modal}`, notice ? 400 : 200);
}
