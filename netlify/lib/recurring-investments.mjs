import { icon } from './investor-navigation.mjs';
import { accountEmblem, dashboardEmblem, dashboardHeading } from './investor-brand.mjs';
import { amountString, balanceMarkup, day, escape, money } from './investor-dashboard-view.mjs';

export const recurringPath = '/dashboard/recurring';
export const recurringPreviewPath = '/dashboard-recurring.html';
const uuid = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
const slug = /^[a-z0-9][a-z0-9-]{0,79}$/;
const dollars = value => money(value == null ? null : BigInt(value));
const plain = (value, scale) => amountString(BigInt(value),scale);
const tomorrow = () => new Date(Date.now()+86400000).toISOString().slice(0,10);

function cents(value) {
  if (!/^(?:0|[1-9]\d{0,10})(?:\.\d{1,2})?$/.test(value)) return null;
  const [whole,fraction=''] = value.split('.');
  const number = BigInt(whole)*100n + BigInt(fraction.padEnd(2,'0'));
  return number > 0n && number<=1000000000000n ? String(number) : null;
}

function scheduleView(catalog,plans,{selected='',notice='',error=false,saved=false,preview=false,fields={},enabled=true}={}) {
  const available = catalog.offerings.filter(item=>item.can_buy);
  const offer = available.find(item=>item.id===selected);
  const current = plans.find(item=>item.portfolio===selected);
  const url = preview ? recurringPreviewPath : recurringPath;
  const proposed = cents(fields.amount || '');
  const picked = proposed && BigInt(proposed) >= BigInt(offer?.minimum || 1) ? plain(proposed,2) : '';
  const earliest = tomorrow();
  const first = fields.first || (current?.next >= earliest ? current.next : earliest);
  const options = available.map(item => {
    const href = preview ? '/dashboard-recurring-' + encodeURIComponent(item.id) + '.html' : url + '?portfolio=' + encodeURIComponent(item.id);
    return `<a href="${href}"${selected === item.id ? ' aria-current="page"' : ''}><span class="dashboard-panel-icon">${icon('chart')}</span><span>${escape(item.title)}<small>Minimum ${dollars(item.minimum)}</small></span><span>${icon('chevron')}</span></a>`;
  }).join('');
  return `<main class="recurring-screen" id="main"${preview?' data-recurring-preview':''}>
    ${dashboardHeading('Schedule recurring monthly investments', icon('repeat'))}
    ${notice ? `<p class="cash-message" role="${error?'alert':'status'}">${escape(notice)}</p>` : saved ? '<p class="cash-message" role="status">Schedule updated.</p>':''}
    ${!enabled ? '<p class="recurring-note">Monthly investing is currently unavailable.</p>' : available.length ? `<button class="schedule-trigger recurring-portfolio-picker" type="button" data-light-dialog="schedule-portfolios" aria-haspopup="dialog" aria-controls="schedule-portfolios" hidden>
      <span class="dashboard-panel-icon">${icon('layers')}</span><span><small>Portfolio</small>${offer ? escape(offer.title) : 'Choose a portfolio'}</span><span>${icon('chevron')}</span>
    </button>
    <dialog id="schedule-portfolios" class="light-sheet schedule-sheet" aria-labelledby="schedule-portfolios-title">
      <div class="light-sheet-head">${dashboardEmblem(icon('layers'))}<h2 id="schedule-portfolios-title">Choose a portfolio</h2><button class="light-icon" type="button" data-investor-close aria-label="Close portfolio picker" autofocus>${icon('close')}</button></div>
      <nav class="schedule-options" aria-label="Portfolios for monthly investing">${options}</nav>
    </dialog><noscript><nav class="schedule-options" aria-label="Portfolios for monthly investing">${options}</nav></noscript>` : '<p class="recurring-note">No portfolios currently accept new monthly investments.</p>'}
    ${offer ? `<form method="post" action="${url}" class="recurring-form transaction-card" ${preview?'data-preview-schedule':'data-form-feedback="action"'}>
      <input type="hidden" name="portfolio" value="${escape(offer.id)}">
      <input type="hidden" name="revision" value="${escape(offer.revision || '')}">
      <h2>${escape(offer.title)}</h2>
      <label class="transaction-amount">Monthly amount (USD)<span><b aria-hidden="true">$</b><input name="amount" type="number" step="0.01" inputmode="decimal"
        min="${plain(offer.minimum,2)}" max="10000000000" placeholder="0.00" value="${escape(picked || (current ? plain(current.amount,2) : ''))}" required></span></label>
      <label class="transfer-field" data-native-date>First investment date (UTC)<input name="first" type="date" min="${earliest}" value="${escape(first)}" required></label>
      <button class="schedule-trigger" type="button" data-date-trigger aria-haspopup="dialog" aria-controls="schedule-calendar" hidden>
        <span class="dashboard-panel-icon">${icon('calendar')}</span><span><small>First investment date (UTC)</small><span data-date-label>Choose a date</span></span><span>${icon('chevron')}</span>
      </button>
      <dialog id="schedule-calendar" class="light-sheet schedule-sheet schedule-calendar" aria-labelledby="schedule-calendar-title">
        <div class="light-sheet-head">${dashboardEmblem(icon('calendar'))}<h2 id="schedule-calendar-title">Choose a date</h2><button class="light-icon" type="button" data-investor-close aria-label="Close calendar" autofocus>${icon('close')}</button></div>
        <div class="schedule-month"><button type="button" class="light-icon" data-month-back aria-label="Previous month">${icon('chevron')}</button><strong data-calendar-month aria-live="polite"></strong><button type="button" class="light-icon" data-month-forward aria-label="Next month">${icon('chevron')}</button></div>
        <div class="schedule-week" aria-hidden="true">${['Sun','Mon','Tue','Wed','Thu','Fri','Sat'].map(name => `<span>${name}</span>`).join('')}</div>
        <div class="schedule-days" data-calendar-days role="group" aria-label="Available dates"></div>
      </dialog>
      <div class="recurring-funding">${accountEmblem()}<span>Wallet <small>Available balance ${dollars(catalog.wallet?.cash)}</small></span><b>Monthly</b></div>
      <p class="recurring-note">Minimum ${dollars(offer.minimum)} · Share price $${plain(offer.price,6).replace(/(\.\d\d)0+$/,'$1')}</p>
      <label class="recurring-consent"><input type="checkbox" name="consent" value="yes" required> <span>I authorize this monthly purchase from my wallet.</span></label>
      <p class="recurring-note">The last day is used in shorter months. A month is skipped if your wallet balance is too low.</p>
      <button name="operation" value="save" class="light-cta" type="submit" data-confirm-submit="Saving monthly schedule"><span>Save monthly schedule</span></button></form>` : ''}
    <section class="recurring-list"><h2>Your schedules</h2>
      <p data-preview-schedule-status hidden role="status"></p>
      ${plans.length ? plans.map(row=>`<article class="recurring-plan"><div class="recurring-plan-title">${dashboardEmblem(icon('repeat'))}<h3>${escape(row.name)}</h3></div>
      <strong class="recurring-plan-amount">${balanceMarkup(BigInt(row.amount))} <small>/ month</small></strong>
      <p>${row.status==='active' ? 'Next investment ' + day(row.next) : 'Paused'}</p>
      ${row.last_result ? `<p>${escape(row.last_result)}${row.last_order ? ` · <a href="/dashboard/build?receipt=${row.last_order}">View purchase</a>`:''}</p>`:''}
      <div class="recurring-plan-actions">
      ${enabled && available.some(item=>item.id===row.portfolio) ? `<a href="${url}?portfolio=${escape(row.portfolio)}">${row.status==='paused' ? 'Edit and restart' : 'Edit schedule'}</a>`:''}
      <form method="post" action="${url}" data-form-feedback="action">
      <input type="hidden" name="id" value="${row.id}">
      ${row.status==='active'?'<button name="operation" value="pause" data-confirm-submit="Pausing schedule"><span>Pause</span></button>':''}
      <button name="operation" value="cancel" data-confirm-submit="Cancelling schedule"><span>Cancel</span></button></form></div></article>`).join(''):'<p class="recurring-note">No monthly schedules yet.</p>'}
    </section>${preview ? '<p class="light-footnote">Preview schedules use sample funds and stay in this browser.</p>' : ''}</main>`;
}

export async function recurringRequest(request,client,service,userId,enabled) {
  const params = new URL(request.url).searchParams;
  let selected = params.get('portfolio') || '';
  let fields = {amount:params.get('amount') || ''};
  let notice = '';
  const [result, list] = await Promise.all([
    client.rpc('gridacre_wallet_order_catalog'),
    client.rpc('gridacre_monthly_plans_for_investor')
  ]);
  // Earlier installations can still render the link while setup is pending.
  if ([result.error,list.error].some(error=>['PGRST202','PGRST205','42883','42P01'].includes(error?.code))) {
    return {status:503,body:scheduleView({offerings:[]},[],{enabled:false})};
  }
  if (result.error) throw result.error;
  if (list.error) throw list.error;
  const catalog = result.data;
  const plans = list.data;
  if (request.method === 'POST') {
    const text = request.headers.get('content-type')?.startsWith('application/x-www-form-urlencoded') ? await request.text() : '';
    const data = new URLSearchParams(text.length>4096 ? '' : text);
    selected = data.get('portfolio') || '';
    const operation = data.get('operation');
    let change;
    if (operation==='save' && enabled) {
      fields = {amount:data.get('amount')||'',first:data.get('first')||''};
      const value = cents(fields.amount.trim());
      const revision = data.get('revision') || '';
      if (!value || !slug.test(selected) || !uuid.test(revision) || !/^\d{4}-\d{2}-\d{2}$/.test(fields.first) || data.get('consent')!=='yes') {
        notice = 'Review the amount, first date and authorization.';
      } else {
        change = await service.rpc('gridacre_schedule_monthly',{p_user:userId,p_portfolio:selected,p_amount:value,p_first:fields.first,p_revision:revision});
      }
    } else if (['pause','cancel'].includes(operation) && uuid.test(data.get('id') || '')) {
      change = await service.rpc('gridacre_pause_monthly',{p_user:userId,p_id:data.get('id'),p_cancel:operation==='cancel'});
    } else {
      notice = 'This schedule could not be updated.';
    }
    if (change?.error && ['22023','22007','22008'].includes(change.error.code)) notice = change.error.code === '22023' ? change.error.message : 'Enter a valid first investment date.';
    else if (change?.error) throw change.error;
    if (!notice) return {location:recurringPath+'?saved=1'};
  }
  return {status:notice?400:200,body:scheduleView(catalog,plans,{selected,notice,error:Boolean(notice),saved:params.has('saved'),fields,enabled})};
}

export const recurringExamples = ['solar-usa','solarize-africa','community-solar-brazil','latam-energy','victory-hill'];
export function recurringPreview(selected='solar-usa') {
  const names = ['Solar in the USA','Solarize Africa','Community Solar in Brazil','LATAM Energy','Victory Hill Portfolio'];
  return scheduleView({wallet:{cash:'100000'},offerings:recurringExamples.map((id,index)=>({
    id,title:names[index],minimum:'10000',price:'1000000',can_buy:true
  }))},[],{selected,preview:true});
}
