import { accountEmblem, dashboardEmblem, dashboardHeading, checkIcon, pairedEmblem } from './investor-brand.mjs';
import { icon } from './investor-navigation.mjs';
import { coreDollarAllocations, corePortfolios } from '../../src/builder.js';
import { randomUUID } from 'node:crypto';
import { adminCard, adminModal, adminWorkspaceHead } from './admin-workspace.mjs';
import { renderAdminNavigation } from '../../src/admin-shell.js';
import { amountString, balanceMarkup, day, escape, money, moneyDisplayHead, pageLoaderHead, pageLoader } from './investor-dashboard-view.mjs';
import reference from './investor-catalog-data.mjs';

export const adminOrdersPath = '/admin/offerings';
export const ordersPath = '/dashboard/build';
const uuid = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
const slug = /^[a-z0-9][a-z0-9-]{0,79}$/;
const dollars = cents => money(cents == null ? null : BigInt(cents));
const formatted = (value, units) => amountString(BigInt(value), units);
const offeringGroups = [
  ['renewable','Energy','bolt'], ['private','Private markets','layers']
];
const iraPortfolios = new Set(corePortfolios.map(item => item.id));
const iraOrderUrl = ordersPath + '?funding=ira';

export function offeringListPath(view, preview) {
  if (!preview) return ordersPath + '?view=' + view;
  return view === 'renewable' ? '/dashboard-choose.html' : '/dashboard-build-' + view + '.html';
}

function units(value, scale, max) {
  const match = /^(0|[1-9][0-9]{0,15})(?:\.([0-9]{1,6}))?$/.exec(value);
  if (!match || match[2]?.length > scale) return null;
  const result = BigInt(match[1] + (match[2] ?? '').padEnd(scale, '0'));
  return result <= max ? String(result) : null;
}

function termsLink(input) {
  try {
    const url = new URL(input);
    return url.protocol === 'https:' && !url.username && !url.password && url.href.length <= 2048 ? url.href : '';
  } catch {
    return '';
  }
}

async function formData(request) {
  if (!request.headers.get('content-type')?.startsWith('application/x-www-form-urlencoded')) return new URLSearchParams();
  const text = await request.text();
  return text.length < 16000 ? new URLSearchParams(text) : new URLSearchParams();
}

function mergedOffers(entries) {
  return [...reference.portfolios.map(item => ({ ...item, offer:entries.find(row => row.id === item.id) })),
    ...entries.filter(row => !reference.portfolios.some(item => item.id === row.id)).map(offer => ({
      id:offer.id, title:offer.title, image:'brazil', group:offer.private_access ? 'private' : 'renewable', offer
    }))];
}

const fundingLabel = source => source === 'ira' ? 'Traditional IRA' : 'Gridacre Wallet';
const exactShares = value => formatted(value, 6).replace(/\.?0+$/, '');

function choices(items, amounts, cash, preview, funding, canSwitchFunding) {
  return items.map(item => {
    const offer = item.offer;
    const title = escape(offer?.title || item.title);
    const image = '/assets/index-' + item.image + '.webp';
    const available = Boolean(offer?.can_buy);
    const unavailable = item.group === 'archive' ? 'This portfolio is closed.' : !offer ? 'This portfolio is not accepting orders.' :
      offer.private_access ? 'This offering requires investor eligibility and enough shares to meet the purchase minimum.' : 'There are too few shares available to meet the purchase minimum.';
    const amount = amounts?.[item.id] || '';
    const key = 'investment-' + item.id;
    const balance = `${accountEmblem()} <span>${fundingLabel(funding)} · <strong>${balanceMarkup(cash == null ? null : BigInt(cash))}</strong> available</span>`;
    return `<article class="order-card" id="offer-${escape(item.id)}">
    <button class="portfolio-choice" type="button" aria-haspopup="dialog" aria-controls="${key}" data-light-dialog="${key}"><img loading="lazy" src="${image}" alt="">
      <span><strong>${title}</strong>${!available ? `<small>${item.group === 'archive' ? 'Past portfolio' : 'Currently unavailable'}</small>` : ''}</span>
      <span data-portfolio-amount>${amount && Number(amount) > 0 ? '$' + escape(amount) : ''}</span>
      <span class="portfolio-choice-icon">${icon('chevron')}</span></button>
    <dialog class="light-sheet portfolio-invest-sheet" id="${key}" data-checkout-portfolio="${escape(item.id)}" aria-labelledby="${key}-title">
      <header class="investment-sheet-controls">
        <button class="light-icon" type="button" data-investor-close aria-label="Back to portfolios">${icon('chevron')}</button>
        <div><h2 id="${key}-title">${available ? 'Enter amount' : 'Portfolio details'}</h2><p>${title}</p></div>
      </header>
      ${available ? `<div class="checkout-fields">
      <label class="transaction-amount checkout-amount">Enter an amount (USD)<span><b aria-hidden="true">$</b><input name="amount:${item.id}" type="text" inputmode="decimal" maxlength="16" placeholder="0.00" value="${escape(amount)}" aria-label="Amount for ${title}"><span class="checkout-amount-display" aria-hidden="true" hidden></span></span></label>
      <input type="hidden" name="revision:${item.id}" value="${escape(offer.revision)}">
      ${canSwitchFunding ? `<button class="account-balance-pill checkout-funding-trigger" type="button" data-light-dialog="checkout-funding" aria-haspopup="dialog" aria-controls="checkout-funding" aria-label="Choose funding source · ${fundingLabel(funding)}">${balance}${icon('chevron')}</button>` :
        `<div class="account-balance-pill checkout-funding-trigger">${balance}</div>`}
      </div>` : `<p class="investment-unavailable">${unavailable}</p>`}
      <details class="offering-information"><summary><span class="dashboard-panel-icon">${icon('document')}</span>Portfolio details <span class="dashboard-panel-chevron">${icon('chevron')}</span></summary>
      <div class="offering-information-body">
      ${item.summary ? `<p>${escape(item.summary)}</p>` : ''}
      ${item.megawatts ? `<p>${item.megawatts} MW capacity · ${item.assets.length} assets</p>` : ''}
      ${offer ? `<dl><div><dt>Minimum investment</dt><dd>${dollars(offer.minimum)}</dd></div><div><dt>Price per share</dt><dd>${dollarsFromMicros(offer.price)}</dd></div>${offer.annual_bps == null ? '' : `<div><dt>Annual rate</dt><dd>${formatted(offer.annual_bps,2)}%</dd></div>`}</dl>` : ''}
      </div></details>
      ${available ? `<div class="checkout-panel-actions"><button name="stage" value="review" class="light-cta" type="submit" data-page-loader>Review investment</button><button type="button" class="light-muted" data-investor-close>Back to portfolios</button></div>
      ${funding === 'cash' ? `<a class="investment-recurring" data-recurring-offer href="${preview ? '/dashboard-recurring-'+item.id+'.html' : '/dashboard/recurring?portfolio='+item.id}"><span class="dashboard-panel-icon">${icon('calendar')}</span><span>Schedule recurring monthly investments</span><span class="dashboard-panel-chevron">${icon('chevron')}</span></a>` : ''}` : ''}
    </dialog></article>`;
  }).join('');
}

function dollarsFromMicros(value) {
  return '$' + formatted(value,6).replace(/(\.\d{2}\d*?)0+$/, '$1');
}

function fundingDialog(catalog, funding) {
  return `<dialog id="checkout-funding" class="light-sheet checkout-funding-dialog" aria-labelledby="checkout-funding-title">
    <div class="light-sheet-head">${dashboardEmblem(icon('cash'))}<h2 id="checkout-funding-title">Choose funding source</h2>
    <button type="button" class="light-icon" data-investor-close aria-label="Close funding source">${icon('close')}</button></div>
    <fieldset aria-labelledby="checkout-funding-title">
    ${['cash','ira'].map(source => `<label><input type="radio" name="funding-choice" value="${source}"${source === funding ? ' checked' : ''}>
    <span>${fundingLabel(source)}<small>${catalog.wallet?.[source] == null ? 'Balance unavailable' : dollars(catalog.wallet[source]) + ' available'}</small></span></label>`).join('')}
    </fieldset><button class="light-cta" name="stage" value="funding" type="submit" data-no-page-loader>Use funding source</button></dialog>`;
}

function orderPage(catalog, { view = 'renewable', selected, amounts, review, receipt, notice, preview = false, key = randomUUID(), funding = 'cash', canSwitchFunding = false } = {}) {
  const account = receipt?.funding_account ?? funding;
  const ira = account === 'ira';
  const offers = mergedOffers(catalog.offerings).filter(item => !ira || iraPortfolios.has(item.id));
  const url = preview ? '/dashboard-choose.html' : ira ? iraOrderUrl : ordersPath;
  const cash = catalog.wallet?.[account];
  const accountLabel = fundingLabel(account);
  const wallet = `<a class="order-wallet" href="${preview ? '/dashboard-wallet.html' : '/dashboard/wallet' + (ira ? '?account=ira' : '')}">${accountEmblem()}
  <span>${accountLabel} · <strong>${balanceMarkup(cash == null ? null : BigInt(cash))}</strong></span>${icon('chevron')}</a>`;
  const formStart = `<form method="post" action="${url}" data-order-form><input type="hidden" name="order" value="${key}">
      <input type="hidden" name="view" value="${view}"><input type="hidden" name="selected-portfolio" value="${escape(selected ?? '')}">`;
  const picker = !review && !receipt;
  return `<main class="order-screen${picker ? ' checkout-picker' : ''}" id="main">
  <header class="order-heading${receipt ? ' sr-only' : ''}">${dashboardHeading(receipt ? 'Purchase completed' : review ? 'Review investment' : 'Choose a portfolio', icon('arrowOut'))}</header>
  ${notice ? `<p class="cash-message" role="alert">${escape(notice)}</p>` : ''}
  ${receipt ? `<dialog class="light-sheet transfer-confirm checkout-receipt" aria-labelledby="checkout-receipt-title" data-open-on-load>
  ${pairedEmblem(checkIcon)}<h2 id="checkout-receipt-title">Purchase completed</h2>
  <dl>${receipt.lines.map(line => `<div><dt>${escape(line.title)}</dt><dd>${exactShares(line.units)} shares</dd></div>`).join('')}</dl>
  <p><strong>${balanceMarkup(BigInt(receipt.total))}</strong> invested · ${accountLabel}</p>
  <a class="light-cta" href="${preview ? '/dashboard-portfolio.html' : ira ? '/dashboard?account=ira#portfolio-title' : '/dashboard/portfolio'}">View portfolio</a></dialog>` :
  review ? `<section class="order-review checkout-review">${formStart.replace('data-order-form', 'data-order-form data-form-feedback="action"')}
  ${review.lines.map(line => `<input type="hidden" name="amount:${line.id}" value="${formatted(line.cents,2)}"><input type="hidden" name="revision:${line.id}" value="${escape(line.revision)}">`).join('')}
  <dl class="checkout-review-allocations">
  ${review.lines.map(line => `<div class="checkout-review-line"><dt>${escape(line.title)}</dt><dd><strong class="checkout-review-amount">${balanceMarkup(BigInt(line.cents))}</strong><span class="checkout-review-shares">${exactShares(line.shares)} shares</span></dd></div>`).join('')}</dl>
  <dl class="checkout-review-details">
  ${review.lines.length > 1 ? `<div><dt>Total</dt><dd class="checkout-review-amount">${balanceMarkup(review.total)}</dd></div>` : ''}
  <div><dt>Funding source</dt><dd>${accountLabel}</dd></div>
  <div><dt>Available after purchase</dt><dd class="checkout-review-amount">${balanceMarkup(BigInt(cash)-review.total)}</dd></div></dl>
  <label class="order-agreement"><input name="agreed" type="checkbox" value="yes" required> <span>I agree to the ${review.lines.length === 1 ? `<a href="${escape(termsLink(review.lines[0].terms))}" rel="noopener noreferrer" target="_blank">offering terms</a>.` : 'offering terms for each portfolio.'}</span></label>
  ${review.lines.length > 1 ? `<ul class="checkout-terms">${review.lines.map(line => `<li><a href="${escape(termsLink(line.terms))}" rel="noopener noreferrer" target="_blank">${escape(line.title)} terms</a></li>`).join('')}</ul>` : ''}
  <div class="checkout-review-actions"><button type="submit" class="light-cta" name="stage" value="confirm" data-confirm-submit="Confirming purchase"><span>Confirm purchase</span></button><button type="submit" formnovalidate class="light-muted" name="stage" value="edit" data-no-page-loader>Edit amounts</button></div></form></section>` :
  `<div class="order-picker">${wallet}
  ${ira ? '' : `<nav class="order-tabs" aria-label="Offering type"${preview ? '' : ' data-offering-tabs'}>${offeringGroups.map(([kind,label]) =>
    `<a href="${offeringListPath(kind,preview)}" data-offering-tab="${kind}"${view === kind ? ' aria-current="page"' : ''}>${label}</a>`).join('')}</nav>`}
  ${formStart}
  <div class="checkout-grid"><div class="checkout-offerings">${offeringGroups.filter(([group]) => (!ira && !preview) || group === view).map(([group,label]) =>
    `<fieldset class="order-list" aria-label="${label}" data-offering-list="${group}"${group !== view ? ' hidden disabled' : selected ? ` data-open-offering="investment-${escape(selected)}"` : ''}>${choices(offers.filter(item => item.group === group),amounts,cash,preview,account,canSwitchFunding)}</fieldset>`).join('')}</div><div class="checkout-panel-slot" hidden></div></div>
  ${offers.some(item => item.offer?.can_buy) ? `<div class="order-footer" hidden><div>Total to invest <output data-order-total>$0.00</output></div><button name="stage" value="review" class="light-cta" type="submit" data-page-loader>Review investment</button></div>` : ''}
  ${canSwitchFunding ? fundingDialog(catalog, account) : ''}</form></div>`}
  </main>`;
}

function loadAllocations(form,catalog,funding) {
  const allocations = {};
  const lines = [];
  let total = 0n;
  for (const [key,input] of form) {
    if (!key.startsWith('amount:') || !input.trim()) continue;
    const id = key.slice(7);
    const offer = catalog.offerings.find(row => row.id === id);
    const cents = units(input.trim(),2,1000000000000n);
    if (cents === '0') continue;
    if (!offer?.can_buy || allocations[id] || !cents || BigInt(cents) < BigInt(offer.minimum)) {
      return { error:'Enter a valid amount at or above the minimum for each portfolio.' };
    }
    if (form.get('revision:' + id) !== offer.revision) return { error:'An offering changed. Review the updated terms and amounts.' };
    const shares = BigInt(cents)*10000000000n/BigInt(offer.price);
    if (shares <= 0n || shares > 1000000000000n) return { error:'This amount is outside the portfolio’s supported share range.' };
    allocations[id] = { cents, revision:offer.revision };
    lines.push({ ...offer, cents, shares });
    total += BigInt(cents);
  }
  if (!lines.length || lines.length > 20) return { error:'Enter an amount for at least one portfolio.' };
  const cash = catalog.wallet?.[funding];
  if (cash == null || total > BigInt(cash)) {
    return { error:`Your ${funding === 'ira' ? 'Traditional IRA' : 'Gridacre Wallet'} does not have enough available cash for this order.` };
  }
  return { allocations, lines, total };
}

export async function handleOrders(request, client, service, userId, enabled, iraEnabled = false) {
  const params = new URL(request.url).searchParams;
  const funding = params.get('funding') === 'ira' ? 'ira' : 'cash';
  const ira = funding === 'ira';
  if (ira && !iraEnabled) {
    return { status:503, body:orderPage({ wallet:{}, offerings:[] }, { funding, notice:'IRA investing is unavailable.' }) };
  }
  const {data, error} = enabled ? await client.rpc('gridacre_wallet_order_catalog') : {data:{wallet:{cash:null},offerings:[]}};
  if (error) throw error;
  const canSwitchFunding = enabled && iraEnabled && data.wallet?.ira !== undefined;
  const page = options => orderPage(data, { funding, canSwitchFunding, ...options });
  if (request.method !== 'POST') {
    let receipt;
    if (enabled && uuid.test(params.get('receipt') || '')) {
      const result = await client.rpc('gridacre_wallet_order_receipt', {p_order:params.get('receipt')});
      if (result.error) throw result.error;
      receipt = result.data;
    }
    const group = ['private','archive'].includes(params.get('view')) ? params.get('view') : 'renewable';
    const selected = mergedOffers(data.offerings).find(item => item.id === params.get('portfolio') && (!ira || iraPortfolios.has(item.id)));
    const view = ira ? 'renewable' : selected?.group ?? group;
    const split = view === 'renewable' && !receipt ? coreDollarAllocations(params) : null;
    let notice = params.has('receipt') && !receipt ? 'That receipt is unavailable.' : '';
    if (split?.ids.some((id,i) => split.weights[i] > 0 && !data.offerings.some(offer => offer.id === id && offer.can_buy))) {
      notice = 'Part of this allocation is unavailable. Choose how much to invest in the available portfolios.';
    } else if (params.has('total') && !split && !receipt) {
      notice = 'Enter a valid investment amount and allocation.';
    }
    return { body:page({receipt,view,selected:selected?.id,amounts:split?.amounts,notice}) };
  }
  if (!enabled) return {status:503,body:page({notice:'Orders are currently unavailable.'})};
  const form = await formData(request);
  const view = !ira && form.get('view') === 'private' ? 'private' : 'renewable';
  const key = form.get('order');
  const selected = data.offerings.find(offer => offer.id === form.get('selected-portfolio'))?.id;
  const amounts = Object.fromEntries([...form].filter(([k]) => k.startsWith('amount:')).map(([k,v]) => [k.slice(7),v.slice(0,20)]));
  const reject = notice => ({status:400,body:page({view,selected,amounts,notice,key:uuid.test(key || '') ? key : undefined})});
  if (!uuid.test(key || '')) return reject('Reload this page and try again.');
  const stage = form.get('stage');
  if (stage === 'edit') return {body:page({view,selected,amounts,key})};
  if (stage === 'funding') {
    const source = form.get('funding-choice');
    if (!canSwitchFunding || !['cash','ira'].includes(source)) return reject('Choose an available funding account.');
    if (source === 'ira' && Object.entries(amounts).some(([id, amount]) => !iraPortfolios.has(id) && Number(amount) !== 0 && amount.trim())) {
      return reject('One of the selected portfolios cannot be funded from a Traditional IRA.');
    }
    return {body:page({funding:source,view:source === 'ira' ? 'renewable' : view,selected:source === 'ira' && !iraPortfolios.has(selected) ? null : selected,amounts,key})};
  }
  const receiptUrl = (ira ? iraOrderUrl + '&receipt=' : ordersPath + '?receipt=') + key;
  if (stage === 'confirm') {
    const previous = await client.rpc('gridacre_wallet_order_receipt',{p_order:key});
    if (previous.error) throw previous.error;
    if (previous.data) {
      if ((previous.data.funding_account ?? 'cash') !== funding) return reject('This order was already placed using a different funding account.');
      return {location:receiptUrl};
    }
  }
  const review = loadAllocations(form,ira ? { ...data, offerings:data.offerings.filter(offer => iraPortfolios.has(offer.id)) } : data,funding);
  if (review.error) return reject(review.error);
  if (stage === 'review') return {body:page({view,review,selected,key})};
  if (stage !== 'confirm' || form.get('agreed') !== 'yes') return reject('Confirm the offering terms before placing your order.');
  const result = await service.rpc('gridacre_buy_portfolios',{
    p_user:userId,p_order:key,p_allocations:review.allocations,...(ira ? {p_funding_account:'ira'} : {})
  });
  if (result.error?.code === '22023') return reject(result.error.message);
  if (result.error) throw result.error;
  return {location:receiptUrl};
}

const headers = {
  'content-type':'text/html; charset=utf-8', 'cache-control':'private, no-store',
  'content-security-policy':"default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self'; font-src 'self'; connect-src 'self'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'",
  'x-content-type-options':'nosniff', 'referrer-policy':'same-origin', 'x-robots-tag':'noindex'
};

export async function adminOrders(request, client, enabled) {
  const response = (body,status=200) => new Response(request.method === 'HEAD' ? null : `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Offerings | Gridacre</title><link rel="stylesheet" href="/style.css"><link rel="stylesheet" href="/theme.css">${moneyDisplayHead}${pageLoaderHead}${adminWorkspaceHead}</head>
  <body class="editor theme-editor crm-shell admin-workspace">${pageLoader}${renderAdminNavigation('offerings')}<div class="crm-workspace"><main class="operations cash-operations"><h1>Offerings</h1>${body}</main></div></body></html>`, {status,headers});
  if (!enabled) return response('<p>Enable wallet orders in Netlify after applying the wallet-orders migration.</p>',503);
  if (!['GET','POST','HEAD'].includes(request.method)) return response('Method not allowed.',405);
  const params = new URL(request.url).searchParams;
  let id = params.get('portfolio') || '';
  let notice = '';
  if (request.method === 'POST') {
    const form = await formData(request);
    id = form.get('portfolio') || '';
    const selected = reference.portfolios.find(p => p.id === id);
    let result;
    if (!slug.test(id)) notice = 'Choose a valid portfolio.';
    else if (form.get('operation') === 'access') {
      const user = form.get('investor') || '';
      if (!uuid.test(user)) notice = 'Enter the confirmed investor’s user ID.';
      else result = await client.rpc('gridacre_set_wallet_offering_access',{
        p_portfolio:id,p_user:user,p_allowed:form.get('allowed') === 'true'
      });
    } else {
      const minimum = units(form.get('minimum') || '',2,1000000000000n);
      const price = units(form.get('price') || '',6,1000000000000n);
      const stock = units(form.get('stock') || '',6,1000000000000000n);
      const previous = form.get('previous') || null;
      const revision = form.get('revision') || null;
      const terms = termsLink(form.get('terms') || '');
      const privateAccess = selected?.group === 'private' || form.get('private') === 'yes';
      if (!(Number(minimum)>0 && Number(price)>0) || stock == null || !terms ||
        (revision && (!uuid.test(revision) || !/^\d{1,16}$/.test(previous || '')))) {
        notice = 'Enter the minimum, share price, verified inventory and an HTTPS offering document.';
      } else if (form.get('ready') !== 'yes') {
        notice = 'Confirm that the offering terms and share inventory are authorized for sale.';
      } else {
        const current = await client.from('gridacre_investment_portfolios').select('name').eq('id',id).maybeSingle();
        if (current.error) throw current.error;
        if (!selected && !current.data) notice = 'Select a catalog portfolio or an existing portfolio.';
        else result = await client.rpc('gridacre_save_wallet_offering',{
          p_portfolio:id,p_name:current.data?.name || selected.title,p_private:privateAccess,
          p_enabled:form.get('enabled')==='yes',p_minimum:minimum,p_price:price,p_inventory:stock,
          p_terms:terms,p_revision:revision,p_previous_stock:previous
        });
      }
    }
    if (result?.error) {
      if (result.error.code === '22023') notice = result.error.message;
      else if (result.error.code === '23503') notice = 'The selected offering or investor profile does not exist.';
      else throw result.error;
    }
    if (!notice) return new Response(null,{status:303,headers:{...headers,location:adminOrdersPath+'?portfolio='+encodeURIComponent(id)+'&saved=1'}});
  }
  const [portfolios, offerings, orders] = await Promise.all([
    client.from('gridacre_investment_portfolios').select('id,name'),
    client.from('gridacre_wallet_offerings').select('*'),
    client.from('gridacre_wallet_orders').select('id,user_id,total_cents,purchased_at').order('purchased_at',{ascending:false}).limit(25)
  ]);
  for (const item of [portfolios,offerings,orders]) if (item.error) throw item.error;
  const known = mergedOffers(portfolios.data.map(p=>({id:p.id,title:p.name})));
  const selection = known.find(p => p.id === id);
  const byPortfolio = new Map(offerings.data.map(offering => [offering.portfolio_id, offering]));
  const row = byPortfolio.get(id);
  const cards = known.map(item => {
    const offering = byPortfolio.get(item.id);
    return adminCard({
      href: adminOrdersPath + '?portfolio=' + encodeURIComponent(item.id), icon: 'layers', title: item.offer?.title || item.title,
      detail: (item.group === 'private' || offering?.private_access) ? 'Individual eligibility' : 'Wallet investment',
      value: offering ? dollars(offering.minimum_cents) + ' minimum' : '',
      status: offering?.enabled ? 'Accepting purchases' : offering ? 'Purchases paused' : 'Not configured',
      tone: offering?.enabled ? 'good' : offering ? 'pending' : 'neutral'
    });
  }).join('');
  const modal = selection ? adminModal({ title: selection.offer?.title || selection.title, back: adminOrdersPath, content: `
  ${notice ? `<p role="alert">${escape(notice)}</p>` : params.has('saved') ? '<p role="status">Saved.</p>' : ''}
  <form class="operations-form" action="${adminOrdersPath}" method="post">
  <input type="hidden" name="portfolio" value="${escape(id)}"><input type="hidden" name="revision" value="${row?.revision || ''}"><input type="hidden" name="previous" value="${row?.inventory_micros ?? ''}">
  <label>Minimum investment (USD)<input name="minimum" inputmode="decimal" value="${row ? formatted(row.minimum_cents,2) : '100.00'}" required></label>
  <label>Share price (USD)<input name="price" inputmode="decimal" value="${row ? formatted(row.price_micros,6) : ''}" required></label>
  <label>Shares available<input name="stock" inputmode="decimal" value="${row ? formatted(row.inventory_micros,6) : ''}" required></label>
  <label>Offering terms URL<input name="terms" type="url" value="${escape(row?.terms_url || '')}" required></label>
  ${selection.group === 'private' ? '<p>Purchases require investor eligibility.</p>' : `<label class="cash-confirm"><input type="checkbox" name="private" value="yes"${row?.private_access?' checked':''}> Require individual eligibility</label>`}
  <label class="cash-confirm"><input type="checkbox" name="enabled" value="yes"${row?.enabled?' checked':''}> Accept wallet purchases</label>
  <label class="cash-confirm"><input type="checkbox" name="ready" value="yes" required> I verified the offering terms, share price and inventory available to sell.</label>
  <button type="submit" class="cta green">Save offering</button></form>
  ${row?.private_access ? `<section><h2>Investor eligibility</h2><form class="operations-form" action="${adminOrdersPath}" method="post">
  <input type="hidden" name="operation" value="access"><input type="hidden" name="portfolio" value="${escape(id)}">
  <label>Investor user ID<input name="investor" maxlength="36" required></label>
  <fieldset><legend>Investor access</legend><label class="admin-choice"><input name="allowed" type="radio" value="true" required> Approve eligible investor</label><label class="admin-choice"><input name="allowed" type="radio" value="false" required> Remove access</label></fieldset>
  <button class="cta green">Save access</button></form></section>` : ''}` }) : '';
  return response(`${notice && !modal ? `<p role="alert">${escape(notice)}</p>` : ''}
  <p class="admin-section-note">Select an offering to manage the purchase minimum, share price, inventory, and eligibility.</p>
  ${cards ? `<div class="admin-grid">${cards}</div>` : '<p>No offerings are available.</p>'}
  <section><h2>Recent wallet purchases</h2>${orders.data.length ? `<ul class="operations-list">${orders.data.map(row=>`<li><a href="/admin/investors?view=accounts&amp;investor=${row.user_id}"><strong>${dollars(row.total_cents)}</strong><span>${day(row.purchased_at.slice(0,10))} · View investor</span></a></li>`).join('')}</ul>` : '<p>No wallet orders yet.</p>'}</section>${modal}`,notice?400:200);
}

export function walletOrderPreview(view = 'renewable') {
  const offerings = reference.portfolios.filter(item => item.group !== 'archive').map(item => ({
    id:item.id, title:item.title, price:'1000000', minimum:'10000',
    revision:randomUUID(), can_buy:item.group !== 'private' || item.id==='victory-hill'
  }));
  const content = orderPage({wallet:{cash:'100000'},offerings},{view,preview:true});
  return content
    .replace('id="main"', 'id="main" data-order-preview')
    .replace('</main>',`<dialog id="preview-order" class="light-sheet"><div class="light-sheet-head"><h2>Review investment</h2><button type="button" class="light-icon" data-preview-close aria-label="Close">×</button></div><div class="preview-order-emblem" hidden>${pairedEmblem(checkIcon)}</div><div data-preview-summary></div>
      <button type="button" class="light-cta" data-preview-confirm>Confirm purchase</button></dialog>
      <p class="light-footnote">Mobile preview using a sample wallet and share price.</p></main>`);
}
