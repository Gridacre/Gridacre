import { renderAdminNavigation } from '../../src/admin-shell.js';
import { adminCard, adminModal, adminWorkspaceHead, instantPayoutControl } from './admin-workspace.mjs';
import { cryptoDestinations } from './crypto-destinations.mjs';
import { escape, money, moneyDisplayHead, pageLoaderHead, pageLoader } from './investor-dashboard-view.mjs';

export const adminInvestorsPath = '/admin/investors';
const pageSize = 25;
const uuid = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
const depositColumns = 'id,user_id,asset,txid,reported_amount,status,credited_cents,created_at,reviewed_at,verification_note';
const statuses = { pending: 'Pending', approved: 'Approved', rejected: 'Rejected' };
const dividendResults = {
  cash:'Dividend credited to cash.', reinvested:'Dividend credited and reinvested.',
  already_cash:'This dividend was already credited to cash.', already_reinvested:'This dividend was already reinvested.'
};
const headers = {
  'cache-control': 'private, no-store',
  'content-type': 'text/html; charset=utf-8',
  'x-content-type-options': 'nosniff',
  'referrer-policy': 'same-origin',
  'x-robots-tag': 'noindex, nofollow',
  'content-security-policy': "default-src 'none'; script-src 'self'; style-src 'self'; font-src 'self'; img-src 'self'; connect-src 'self'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'"
};

function page(request, body, status = 200) {
  const params = new URL(request.url).searchParams;
  const accounts = params.get('view') === 'accounts';
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>${accounts ? 'Investors' : 'Deposits'} | Gridacre</title>
<link rel="stylesheet" href="/style.css"><link rel="stylesheet" href="/theme.css">${moneyDisplayHead}${pageLoaderHead}${adminWorkspaceHead}</head>
<body class="editor theme-editor crm-shell admin-workspace">${pageLoader}${renderAdminNavigation(accounts ? 'investors' : 'deposits')}
<div class="crm-workspace">${accounts ? `<header class="crm-topbar">
<form action="${adminInvestorsPath}" method="get" role="search">
<input type="hidden" name="view" value="accounts"><input type="search" name="q" maxlength="254" aria-label="Search investors" placeholder="Search investors" value="${escape(params.get('q') || '')}">
<button>Search</button></form></header>` : ''}
<main class="operations">${body}</main></div></body></html>`;
  return new Response(request.method === 'HEAD' ? null : html, { status, headers });
}

function redirect(location) {
  return new Response(null, { status: 303, headers: { ...headers, location } });
}

async function run(query) {
  const { data, error } = await query;
  if (error) throw error;
  return data;
}

function paging(url, index, rows) {
  const link = value => {
    const next = new URL(url);
    next.searchParams.set('page', String(value));
    return escape(next.pathname + next.search);
  };
  return `<nav class="operations-pages" aria-label="Pagination">${index > 1 ? `<a href="${link(index - 1)}">Previous page</a>` : ''}
${rows.length > pageSize ? `<a href="${link(index + 1)}">Next page</a>` : ''}</nav>`;
}

function date(value) {
  return value ? new Date(value).toISOString().slice(0, 10) : '—';
}

function decisions(url, values = {}) {
  const action = escape(url.pathname + url.search);
  return `<form class="operations-card operations-form" action="${action}" method="post">
<h3>Review decision</h3>
<p>Before approving, confirm the network, receiving address, token, amount, and that the investor sent the transfer.</p>
<label>Verified USD credit <input name="credit" inputmode="decimal" maxlength="14" placeholder="0.00" value="${escape(values.credit)}" aria-describedby="credit-help"></label>
<p id="credit-help">Use the verified USD value. Leave this field empty to reject.</p>
<label>Verification note <textarea name="note" minlength="12" maxlength="1000" required>${escape(values.note)}</textarea></label>
<div class="operations-actions"><button class="cta green" name="decision" value="approve">Approve deposit</button>
<button class="cta pale" name="decision" value="reject">Reject deposit</button></div></form>`;
}

function detail(row, account, values, url) {
  const asset = cryptoDestinations.find(item => item.id === row.asset);
  return `<section class="operations-card"><h2 class="deposit-review-title">${escape(asset?.asset)} deposit <span class="crm-badge crm-${row.status}">${statuses[row.status]}</span></h2>
<dl class="operations-details">
<div><dt>Investor</dt><dd><a data-admin-open href="${adminInvestorsPath}?view=accounts&amp;tab=deposits&amp;investor=${row.user_id}">${escape(account?.email || row.user_id)}</a></dd></div>
<div><dt>Network</dt><dd>${escape(asset?.network)}</dd></div><div><dt>Reported amount</dt><dd>${row.reported_amount ? escape(row.reported_amount) + ' ' + escape(asset?.asset) : '—'}</dd></div>
<div><dt>Submitted</dt><dd>${date(row.created_at)}</dd></div>
<div><dt>Transaction ID</dt><dd><code>${escape(row.txid)}</code></dd></div>
${row.status !== 'pending' ? `<div><dt>Reviewed</dt><dd>${date(row.reviewed_at)}</dd></div>
<div><dt>Approved USD credit</dt><dd>${row.credited_cents == null ? '—' : money(BigInt(row.credited_cents))}</dd></div>
<div><dt>Review note</dt><dd>${escape(row.verification_note)}</dd></div>` : ''}</dl></section>
${row.status === 'pending' ? decisions(url, values) : ''}`;
}

function creditCents(input) {
  if (!/^(?:0|[1-9][0-9]{0,10})(?:\.[0-9]{1,2})?$/.test(input)) return null;
  const [whole, fractional = ''] = input.split('.');
  const cents = Number(whole) * 100 + Number(fractional.padEnd(2, '0'));
  return cents >= 1 && cents <= 1_000_000_000_000 ? cents : null;
}

async function formData(request) {
  if (!request.headers.get('content-type')?.startsWith('application/x-www-form-urlencoded')) return null;
  const body = await request.text();
  return body.length <= 16000 ? new URLSearchParams(body) : null;
}

async function accountById(client, id) {
  const { data, error } = await client.auth.admin.getUserById(id);
  if (error?.status === 404 || error?.code === 'user_not_found') return null;
  if (error) throw error;
  return data.user;
}

async function depositDetail(request, client, id, url, index) {
  const find = () => run(client.from('gridacre_crypto_deposits').select(depositColumns).eq('id', id).maybeSingle());
  const row = await find();
  if (!row) return page(request, '<p>Deposit claim not found.</p>', 404);
  const account = await accountById(client, row.user_id);
  const back = new URL(url);
  back.searchParams.delete('deposit');
  const fromAccount = back.searchParams.get('view') === 'accounts' && back.searchParams.get('investor') === row.user_id;
  if (fromAccount) back.searchParams.set('tab', 'deposits');
  const render = (notice = '', values, status) => {
    const modal = adminModal({title: 'Deposit review', icon: 'wallet',
      back: back.pathname + back.search, content: notice + detail(row, account, values, url)});
    return fromAccount ? page(request, `<h1>Investors</h1>${modal}`, status) : deposits(request, client, back, index, modal, status);
  };
  if (request.method !== 'POST') return render();
  if (row.status !== 'pending') return render('<p role="alert">This deposit has already been reviewed.</p>', undefined, 409);

  const form = await formData(request);
  const note = form?.get('note')?.trim() ?? '';
  const credit = form?.get('credit')?.trim() ?? '';
  const decision = form?.get('decision');
  const cents = decision === 'approve' ? creditCents(credit) : null;
  if (note.length < 12 || note.length > 1000 || (decision === 'approve' ? cents === null : decision !== 'reject' || credit !== '')) {
    return render('<p class="operations-alert" role="alert">Enter a verification note and a valid USD amount to approve, or clear the amount to reject.</p>', { credit, note }, 400);
  }

  const { error } = await client.rpc('gridacre_review_crypto_deposit', {
    p_id: id, p_credited_cents: cents, p_verification_note: note
  });
  if (!error) return redirect(url.pathname + url.search);
  if (error.code === '23505') {
    return render('<p class="operations-alert" role="alert">This transaction has already been credited. Review the claim before taking another action.</p>', { credit, note }, 409);
  }
  if (error.code === 'P0001') {
    const latest = await find();
    if (!latest || latest.status !== 'pending') return redirect(url.pathname + url.search);
  }
  throw error;
}

async function deposits(request, client, url, index, modal = '', status = 200) {
  const tab = Object.hasOwn(statuses, url.searchParams.get('status')) ? url.searchParams.get('status') : 'pending';
  const offset = (index - 1) * pageSize;
  const rows = await run(client.from('gridacre_crypto_deposits')
    .select('id,user_id,asset,reported_amount,created_at,reviewed_at,credited_cents').eq('status', tab)
    .order(tab === 'pending' ? 'created_at' : 'reviewed_at', { ascending: tab === 'pending' }).order('id')
    .range(offset, offset + pageSize));
  const list = rows.slice(0, pageSize).map(row => {
    const asset = cryptoDestinations.find(item => item.id === row.asset);
    const query = new URLSearchParams(url.search);
    query.set('deposit', row.id);
    return adminCard({
      href: adminInvestorsPath + '?' + query, icon: 'wallet',
      title: `${row.reported_amount ? row.reported_amount + ' ' : ''}${asset?.asset || row.asset.toUpperCase()}`,
      detail: `${asset?.network || 'Crypto deposit'} · ${date(tab === 'pending' ? row.created_at : row.reviewed_at)}`,
      value: row.credited_cents == null ? 'Open claim' : money(BigInt(row.credited_cents)),
      status: statuses[tab], tone: tab === 'pending' ? 'pending' : tab === 'approved' ? 'good' : 'closed'
    });
  }).join('');
  return page(request, `<h1>Deposits</h1><p class="admin-section-note">Open a claim to verify the transfer or review its outcome.</p>
<nav class="theme-editor-nav" aria-label="Deposit status">
${Object.entries(statuses).map(([key, label]) => `<a href="${adminInvestorsPath}?status=${key}"${tab === key ? ' aria-current="page"' : ''}>${label}</a>`).join('')}</nav>
${list ? `<div class="admin-grid">${list}</div>` : '<p>No deposits in this view.</p>'}${paging(url, index, rows)}${modal}`, status);
}

function initials(name) {
  return escape(name.trim().split(/[\s@]+/).slice(0, 2).map(word => [...word][0] || '').join('').toUpperCase());
}

function accountUrl(url, params = {}) {
  const query = new URLSearchParams({ view: 'accounts' });
  for (const key of ['q', 'page', 'investor', 'tab']) {
    const value = Object.hasOwn(params, key) ? params[key] : url.searchParams.get(key);
    if (value) query.set(key, value);
  }
  return adminInvestorsPath + '?' + query;
}

async function paidDividendForm(client, id, url, ira) {
  const {data, error} = await client.rpc('gridacre_dividend_payment_accounts', {p_user:id});
  if (error?.code === 'PGRST202' || error?.code === '42883') return '<p role="alert">Install the dividend-reinvestment.sql migration to record paid dividends.</p>';
  if (error) throw error;
  const options = data.filter(row => row.account !== 'ira' || ira).map(row =>
    `<option value="${escape(row.id)}:${row.account}">${escape(row.name)} · ${row.account === 'ira' ? 'Traditional IRA' : 'Gridacre Wallet'}</option>`).join('');
  if (!options) return '';
  const notice = dividendResults[url.searchParams.get('dividend')];
  return `<section class="operations-card"><h3>Record a paid dividend</h3>
  ${Object.hasOwn(dividendResults,url.searchParams.get('dividend')) ? `<p role="status">${notice}</p>` : ''}
  <form class="operations-form" action="${escape(accountUrl(url, {tab:'activity'}))}" method="post">
    <label>Portfolio and account <select name="dividend-account" required><option value="">Choose a holding</option>${options}</select></label>
    <label>Paid amount (USD) <input name="credit" inputmode="decimal" maxlength="14" required></label>
    <label>Payment reference <input name="payment-reference" maxlength="100" required></label>
    <p>Use a unique reference for each account credit. Gridacre credits the selected account and applies the investor’s reinvestment preference.</p>
    <label class="cash-confirm"><input name="confirmed-payment" type="checkbox" value="yes" required> I verified this dividend was paid and hasn’t been credited in Gridacre.</label>
    <button class="cta green" name="action" value="paid-dividend">Record paid dividend</button>
  </form></section>`;
}

async function submitPaidDividend(request, client, id, url, form, { dividendOperator, dividendIra }) {
  const back = accountUrl(url, {tab:'activity'});
  const reject = (message, status = 400) => page(request, `<h1>Record a paid dividend</h1><p role="alert">${escape(message)}</p><p><a href="${escape(back)}">Back to investor activity</a></p>`,status);
  const holding = /^([a-z0-9][a-z0-9-]{0,79}):(cash|ira)$/.exec(form.get('dividend-account') ?? '');
  const credit = creditCents(form.get('credit')?.trim() ?? '');
  const reference = form.get('payment-reference')?.trim() ?? '';
  if (!holding || holding[2] === 'ira' && !dividendIra || !credit || form.get('confirmed-payment') !== 'yes' ||
    !/^[a-zA-Z0-9][a-zA-Z0-9._:/-]{0,99}$/.test(reference)) {
    return reject('Choose a holding and enter the verified amount and a payment reference. Use letters, numbers, or . _ : / - in the reference.');
  }
  const { data, error } = await client.rpc('gridacre_record_paid_dividend', {
    p_user:id, p_portfolio:holding[1], p_funding_account:holding[2], p_reference:reference,
    p_cents:credit, p_operator:dividendOperator, p_allow_reinvestment:true
  });
  if (error?.code === 'PGRST202' || error?.code === '42883') return reject('Install the dividend-reinvestment.sql migration first.',503);
  if (error?.code === '22023') return reject(error.message);
  if (error) throw error;
  return redirect(back + '&dividend=' + data);
}

async function investorProfile(client, id) {
  const result = await client.from('gridacre_investors').select('user_id,instant_payout_paused').eq('user_id', id).maybeSingle();
  if (result.error?.code === '42703' || result.error?.code === 'PGRST204') {
    return run(client.from('gridacre_investors').select('user_id').eq('user_id', id).maybeSingle());
  }
  return run(result);
}

async function investorDetail(request, client, id, url, options) {
  const [account, profile] = await Promise.all([
    accountById(client, id),
    investorProfile(client, id)
  ]);
  if (!account) return page(request, '<p>Investor account not found.</p>', 404);
  if (request.method === 'POST') {
    const form = await formData(request);
    if (form?.get('action') === 'paid-dividend' && profile && options.dividendOperator) {
      return submitPaidDividend(request, client, id, url, form, options);
    }
    if (form?.get('action') === 'instant-payout' && profile && ['pause','resume'].includes(form.get('setting'))) {
      await run(client.rpc('gridacre_set_instant_payout_pause', {p_user:id,p_paused:form.get('setting') === 'pause'}));
      return redirect(accountUrl(url, {tab:'overview'}));
    }
    if (form?.get('action') !== 'enroll' || !account.email_confirmed_at) {
      return page(request, '<p role="alert">Only a confirmed Supabase account can be enrolled.</p>', 400);
    }
    await run(client.from('gridacre_investors').upsert({ user_id: id }, { onConflict: 'user_id', ignoreDuplicates: true }));
    return redirect(accountUrl(url));
  }
  const metadata = account.user_metadata || {};
  const name = [metadata.full_name, metadata.name, account.email, id].find(value => typeof value === 'string' && value.trim()).trim().slice(0, 120);
  const tabs = { overview: 'Overview', deposits: 'Deposits', activity: 'Activity' };
  const selected = url.searchParams.get('tab');
  const tab = Object.hasOwn(tabs, selected) ? selected : profile ? 'deposits' : 'overview';
  const index = Number(url.searchParams.get('records') || '1');
  if (!Number.isSafeInteger(index) || index < 1 || index > 10000) return page(request, '<p>Invalid page number.</p>', 400);
  const offset = (index - 1) * pageSize;
  let items = [];
  let records = '';
  if (tab === 'deposits') {
    if (profile) items = await run(client.from('gridacre_crypto_deposits').select('id,asset,status,reported_amount,credited_cents,created_at')
      .eq('user_id', id).order('created_at', { ascending: false }).order('id').range(offset, offset + pageSize));
    records = `<h2 class="crm-record-title">Deposits</h2><ol class="crm-records">${items.slice(0, pageSize).map(item => {
      const asset = item.asset.toUpperCase();
      return `<li><span class="crm-asset" aria-hidden="true">${asset === 'USDC' ? '$' : asset === 'USDT' ? 'T' : '&#8383;'}</span><div class="crm-deposit-amount"><strong>${item.reported_amount ? escape(item.reported_amount) + ' ' : ''}${escape(asset)}</strong>
<small>${date(item.created_at)}${item.credited_cents == null ? '' : ' · ' + money(BigInt(item.credited_cents))}</small></div>
<span class="crm-badge crm-${item.status}">${statuses[item.status]}</span><a class="crm-deposit-action" data-admin-open href="${escape(accountUrl(url, { tab:'deposits' }) + '&deposit=' + item.id)}"><span>${item.status === 'pending' ? 'Review deposit' : 'View deposit'}</span></a></li>`;
    }).join('')}</ol>${items.length ? '' : '<p class="crm-empty">No deposits recorded.</p>'}`;
  } else if (tab === 'activity') {
    if (profile) items = await run(client.from('gridacre_investor_activity').select('source_id,portfolio_id,executed_on,kind,usd_cents')
      .eq('user_id', id).order('executed_on', { ascending: false }).order('source_id').range(offset, offset + pageSize));
    records = `<h2 class="crm-record-title">Portfolio activity</h2><ol class="operations-list">${items.slice(0, pageSize).map(row =>
      `<li><div><strong>${escape(row.kind)} · ${money(BigInt(row.usd_cents))}</strong><span>${escape(row.portfolio_id)} · ${date(row.executed_on)}</span></div></li>`).join('')}</ol>${items.length ? '' : '<p class="crm-empty">No portfolio activity recorded.</p>'}`;
    if (profile && options.dividendOperator) records += await paidDividendForm(client, id, url, options.dividendIra);
  } else {
    records = `<section class="operations-card"><h2 class="crm-record-title">Account details</h2><dl class="operations-details">
<div><dt>Email</dt><dd>${escape(account.email)}</dd></div><div><dt>User UID</dt><dd><code>${id}</code></dd></div>
<div><dt>Joined</dt><dd>${date(account.created_at)}</dd></div>
<div><dt>Email status</dt><dd>${account.email_confirmed_at ? 'Confirmed' : 'Awaiting confirmation'}</dd></div></dl>
${typeof profile?.instant_payout_paused === 'boolean' ? instantPayoutControl(profile.instant_payout_paused, accountUrl(url, {tab:'overview'})) : ''}
${!profile && account.email_confirmed_at ? `<form action="${escape(accountUrl(url))}" method="post"><button class="cta green" name="action" value="enroll">Enroll investor</button></form>` : ''}</section>`;
  }
  const recordPage = value => {
    const next = new URL(url);
    next.searchParams.set('records', String(value));
    return escape(next.pathname + next.search);
  };
  const content = !profile && tab !== 'overview' ? `<p class="crm-empty"><a href="${escape(accountUrl(url, { tab: 'overview' }))}">Open account details to manage enrollment</a></p>` : '';
  return `<article class="crm-profile" data-investor-profile="${id}"><header class="crm-identity"><span class="crm-avatar crm-profile-avatar" aria-hidden="true">${initials(name)}</span>
<div><h2>${escape(name)}</h2>${account.email && name !== account.email ? `<p>${escape(account.email)}</p>` : ''}</div>
<span class="crm-badge crm-${profile ? 'approved' : 'pending'}">${profile ? 'Enrolled' : 'Enrollment required'}</span></header>
<nav class="crm-segmented" data-selected-tab="${tab}" aria-label="Investor profile"><span class="crm-tab-highlight" aria-hidden="true"></span>${Object.entries(tabs).map(([key, label]) =>
    `<a href="${escape(accountUrl(url, { tab: key }))}"${tab === key ? ' aria-current="page"' : ''} data-admin-open>${label}</a>`).join('')}</nav>
<div class="crm-tab-view"><div class="crm-tab-track"><div class="crm-tab-page">${content}${records}<nav class="operations-pages" aria-label="Account record pagination">
${index > 1 ? `<a data-admin-open href="${recordPage(index - 1)}">Previous page</a>` : ''}
${items.length > pageSize ? `<a data-admin-open href="${recordPage(index + 1)}">Next page</a>` : ''}</nav></div></div></div></article>`;
}

async function investors(request, client, url, index, id, options) {
  const q = (url.searchParams.get('q') || '').trim().slice(0, 254);
  const [rows, profile] = await Promise.all([
    run(client.rpc('gridacre_admin_investor_directory', { p_query: q, p_offset: (index - 1) * pageSize })),
    id ? investorDetail(request, client, id, url, options) : ''
  ]);
  if (profile instanceof Response) return profile;
  const list = rows.slice(0, pageSize).map(row => adminCard({
    href: accountUrl(url, { investor: row.user_id, tab: 'overview' }), icon: 'user', title: row.display_name,
    detail: row.email !== row.display_name ? row.email : '', value: 'Open account',
    status: row.enrolled ? 'Enrolled' : 'Enrollment required', tone: row.enrolled ? 'good' : 'pending'
  })).join('');
  const listUrl = new URL(accountUrl(url, { investor: null, tab: null }), url.origin);
  return page(request, `<h1>Investors</h1><p class="admin-section-note">Open an account to see its details, deposits, and activity.</p>
${list ? `<div class="admin-grid">${list}</div>` : '<p class="crm-empty">No matching investors.</p>'}
${paging(listUrl,index,rows)}${profile ? adminModal({ title: 'Investor account', back: listUrl.pathname + listUrl.search, content: profile }) : ''}`);

}

export async function adminInvestors(request, client, options = {}) {
  const url = new URL(request.url);
  const deposit = url.searchParams.get('deposit');
  const account = url.searchParams.get('investor');
  const accountView = url.searchParams.get('view') === 'accounts';
  const index = Number(url.searchParams.get('page') || '1');
  const read = request.method === 'GET' || request.method === 'HEAD';
  const id = deposit ?? (accountView ? account : null);
  if (id !== null && !uuid.test(id)) return page(request, '<p>Enter a valid record ID.</p>', 400);
  if (!Number.isSafeInteger(index) || index < 1 || index > 10000) return page(request, '<p>Invalid page number.</p>', 400);
  if (!read && (request.method !== 'POST' || !id)) return page(request, '<p>Method not allowed.</p>', 405);
  try {
    if (deposit) return await depositDetail(request, client, deposit, url, index);
    if (accountView) return read ? await investors(request, client, url, index, account, options) : await investorDetail(request, client, account, url, options);
    return await deposits(request, client, url, index);
  } catch (error) {
    if (['42P01', '42703', 'PGRST202', 'PGRST204', 'PGRST205'].includes(error.code)) {
      const migration = accountView && error.code === 'PGRST202'
        ? 'admin-investors.sql'
        : accountView ? 'investor-dashboard.sql, then crypto-deposits.sql' : 'crypto-deposits.sql';
      return page(request, `<h1>${accountView ? 'Investors' : 'Deposits'}</h1>
<p role="alert">Check the required Supabase migration for this screen. Run <code>${migration}</code> from the project’s <code>supabase/</code> folder in the Supabase SQL Editor for this Netlify site. Supabase error <code>${error.code}</code>.</p>`, 503);
    }
    console.error('Gridacre investor operations failed:', error?.code || error?.status || error?.name || 'unknown');
    return page(request, '<p role="alert">Unable to load or update this record. Try again and check the Netlify function log if it persists.</p>', 500);
  }
}
