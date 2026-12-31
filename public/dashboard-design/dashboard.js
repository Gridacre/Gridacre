import { portfolios } from './portfolio-projects.js';
import { createProjectGlobe } from './project-globe.js?v=2';

const $ = selector => document.querySelector(selector);
const currency = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
const axisCurrency = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', notation: 'compact', maximumFractionDigits: 2 });
const dateLabel = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
const dollars = value => value == null ? '—' : currency.format(value);
const wholeDollars = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });
function money(value, split = false) {
  if (value == null) return '—';
  const cents = BigInt(value);
  const sign = cents < 0n ? '−' : '';
  const absolute = cents < 0n ? -cents : cents;
  const whole = wholeDollars.format(absolute / 100n);
  const fraction = '.' + String(absolute % 100n).padStart(2, '0');
  return split ? `${sign}<small>$</small>${whole}<small>${fraction}</small>` : `${sign}$${whole}${fraction}`;
}
const rate = value => value == null ? '—' : value.toFixed(2) + '%';
const icon = name => `<span class="icon" aria-hidden="true">${name}</span>`;
const model = JSON.parse($('#gridacre-account-data').textContent);
const { cash, features, schedules } = model;
const day = 864e5;
const periods = { '1D': 1, '7D': 7, '1M': 30, '1Y': 365, All: Infinity };
const state = { account: model.account === 'ira' && model.iraPortfolio && !model.wallet ? 'ira' : 'all', range: '7D', point: null, impact: 'actual', region: 'us' };

const canvas = $('#performance');
const gauge = $('#allocation');
const dialog = $('#dialog');
const projectCards = $('#project-cards');
const globe = createProjectGlobe($('.globe-stage'), openProjectDetails);
const capacityNumber = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 });
const timelineDate = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
const escapeHtml = value => String(value).replace(/[&<>"']/g, character => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
})[character]);

function projectCapacity(project) {
  if (!(project.capacityMW > 0)) return '';
  const megawatts = project.capacityMW >= 1;
  return `${capacityNumber.format(project.capacityMW * (megawatts ? 1 : 1000))} ${megawatts ? 'MW' : 'kW'}`;
}
let geometry;
let priorFocus;

const currentPortfolio = () => ({ all:model, individual:model.individualPortfolio, ira:model.iraPortfolio })[state.account];

function samples() {
  const history = currentPortfolio()?.history ?? [];
  const cutoff = history.at(-1)?.date - periods[state.range] * day;
  const points = (state.range === 'All' ? history : history.filter(point => point.date >= cutoff));
  return points.slice(points.findLastIndex(point => point.value === null) + 1);
}

function canvasSurface(element) {
  const { width, height } = element.getBoundingClientRect();
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  element.width = Math.round(width * dpr);
  element.height = Math.round(height * dpr);
  const ctx = element.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return { ctx, width, height };
}


function chart() {
  const { ctx, width, height } = canvasSurface(canvas);
  if (width < 100 || height < 80) return;
  const points = samples();
  const empty = $('#chart-empty');
  empty.hidden = points.length >= 2;
  if (!empty.hidden) {
    geometry = null;
    $('#chart-tip').hidden = true;
    empty.textContent = currentPortfolio() ? 'No market value history for this period.' : 'Select All accounts to see combined performance history.';
    return;
  }
  const unit = width > 800 ? 1.85 : width > 500 ? 1.45 : 1.15;
  const left = 8 * unit;
  const compact = width < 500;
  const right = width - (compact ? 52 : 26 * unit);
  const top = 22 * unit;
  const bottom = height - 8 * unit;
  const values = points.map(point => point.value);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const extent = Math.max(max - min, Math.abs(max) * .01, 1);
  const low = Math.max(0, min - extent * .43);
  const high = max + extent * .12;
  const x = index => left + (right - left) * index / (points.length - 1);
  const y = value => bottom - (bottom - top) * (value - low) / (high - low);
  geometry = { x, y, left, right, top, bottom, width, points };

  ctx.font = `${compact ? 10 : 6.7 * unit}px Geist, Arial, sans-serif`;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#b8c0b2';
  const ticks = compact ? 4 : 8;
  for (let row = 0; row <= ticks; row++) {
    const value = high - (high - low) * row / ticks;
    const line = y(value);
    if (row === 0 || row === ticks || row === 2) {
      ctx.strokeStyle = '#b4c4ae19';
      ctx.beginPath(); ctx.moveTo(left, line); ctx.lineTo(right, line); ctx.stroke();
    }
    ctx.fillText(axisCurrency.format(value), right + 4 * unit, line, compact ? 46 : 21 * unit);
  }

  const stroke = ctx.createLinearGradient(left, 0, right, 0);
  stroke.addColorStop(0, '#66817725'); stroke.addColorStop(.42, '#85a466'); stroke.addColorStop(1, '#c4eda9');
  const area = ctx.createLinearGradient(0, top, 0, bottom);
  area.addColorStop(0, '#91be5b4a'); area.addColorStop(1, '#6e954904');
  function trace() {
    ctx.beginPath();
    points.forEach((point, index) => {
      if (index === 0) ctx.moveTo(x(index), y(point.value));
      else ctx.lineTo(x(index), y(point.value));
    });
  }
  trace();
  ctx.lineTo(right, bottom); ctx.lineTo(left, bottom); ctx.closePath();
  ctx.fillStyle = area; ctx.fill();
  trace();
  ctx.strokeStyle = stroke; ctx.lineWidth = Math.max(1.25, unit * 1.5); ctx.lineJoin = 'round'; ctx.stroke();

  const ending = points.length - 1;
  const index = state.point ?? (compact ? ending : Math.round(ending * .84));
  const point = points[index];
  ctx.strokeStyle = '#c6dcbc51'; ctx.lineWidth = 1; ctx.setLineDash([3, 3]);
  ctx.beginPath(); ctx.moveTo(x(index), y(point.value)); ctx.lineTo(x(index), bottom); ctx.stroke(); ctx.setLineDash([]);
  for (const [mark, size] of index === ending ? [[ending, 3.1]] : [[ending, 3.1], [index, 2.5]]) {
    ctx.beginPath(); ctx.arc(x(mark), y(points[mark].value), size * unit, 0, Math.PI * 2);
    ctx.fillStyle = '#1b2820'; ctx.fill(); ctx.lineWidth = 1.2 * unit; ctx.strokeStyle = '#b9dda5'; ctx.stroke();
  }

  const tip = $('#chart-tip');
  tip.hidden = compact && state.point === null;
  if (tip.hidden) return;
  tip.innerHTML = `<time>${dateLabel.format(point.date)}</time><div><span>Market value</span><strong>${dollars(point.value)}</strong></div><div><span>Dividends paid</span><strong>${dollars(point.dividends)}</strong></div>`;
  tip.style.left = `${Math.max(4, Math.min(x(index) - tip.offsetWidth / 2, (compact ? right : width) - tip.offsetWidth - 6))}px`;
  tip.style.top = `${state.point === null ? bottom - tip.offsetHeight - 12 : Math.max(2, Math.min(bottom - tip.offsetHeight, y(point.value) - tip.offsetHeight - 11))}px`;
}


function drawAllocation() {
  const { ctx, width, height } = canvasSurface(gauge);
  if (width < 100 || height < 70) return;
  const radius = Math.min(width * .435, height * .61);
  const cx = width / 2;
  const cy = height * .79;
  const angle = Math.PI;
  const colors = ['#c9edaf', '#c8ebd4', '#89bd9e', '#045046'];
  const portfolio = currentPortfolio();
  const priced = portfolio?.performance.value != null
    ? portfolio.holdings.filter(holding => Number(holding.value) > 0) : [];
  const segments = priced.length
    ? priced.map((holding, index) => ({ portion: Number(holding.value) / Number(portfolio.performance.value), color: colors[index % colors.length] }))
    : [{ portion: 1, color: '#d3e0d4' }];
  let cursor = angle;
  ctx.lineCap = 'round'; ctx.lineWidth = radius * .22;
  for (const { portion, color } of segments) {
    const end = cursor + Math.PI * portion;
    const gap = Math.min(.065, (end - cursor) / 4);
    ctx.beginPath(); ctx.arc(cx, cy, radius, cursor + gap, end - gap);
    ctx.strokeStyle = color; ctx.shadowColor = color + '66'; ctx.shadowBlur = 4; ctx.stroke();
    cursor = end;
  }
}


function renderMoney() {
  const { performance = {} } = currentPortfolio() ?? {};
  const message = $('#account-message');
  message.hidden = Boolean(currentPortfolio());
  message.textContent = 'Select All accounts for holdings and returns. Wallet balances are shown by account below.';
  for (const [id, amount] of [
    ['market-value', performance.value], ['summary-value', performance.value], ['metric-dividends', performance.dividends],
    ['metric-accrued', performance.accrued], ['metric-reinvested', performance.reinvested], ['metric-paid', performance.paid],
    ['gauge-value', performance.value]
  ]) $('#' + id).innerHTML = money(amount, true);
  $('#metric-irr').textContent = rate(performance.irr);
  const withdrawnTile = $('[data-withdrawn-tile]');
  if (withdrawnTile) withdrawnTile.hidden = state.account === 'ira';
  $('#cash-value').innerHTML = money(cash.individual, true);
  $('#ira-cash-value').innerHTML = money(cash.ira, true);
}

function renderHoldings() {
  const list = $('#holding-list');
  const holdings = currentPortfolio()?.holdings ?? [];
  if (holdings.length === 0) {
    list.innerHTML = `<li class="holding-empty">${currentPortfolio() ? 'You don’t have any holdings in this view yet.' : 'Holdings are available under All accounts.'}</li>`;
    return;
  }
  list.innerHTML = holdings.map((holding, index) => `<li class="holding-row swatch-${index % 4}">
    <span class="holding-name">${escapeHtml(holding.name)}</span>
    <span class="holding-number">${rate(holding.irr)}<small>IRR</small></span>
    <span class="holding-number">${money(holding.dividends)}<small>Dividends</small></span>
    <span class="holding-number">${money(holding.value)}<small>Market value</small></span>
    <span class="holding-number">${money(holding.principal)}<small>Adjusted principal</small></span>
    <div class="holding-actions"><button type="button" class="button light" data-action="Sell">Sell</button><button type="button" class="button primary" data-action="Add funds" data-holding="${index}">Add funds</button></div>
  </li>`).join('');
}

function renderImpact() {
  const group = portfolios[state.region];
  const projects = model.solarProjects?.[state.region] ?? group.projects;
  const period = state.impact;
  const result = model.impact?.[state.account]?.[period];
  const ready = result?.energy != null;
  const format = value => value == null ? '—' : capacityNumber.format(value);
  const coverage = result?.gaps ? ` · ${result.gaps} projects with coverage gaps` : '';
  $('#impact-note').textContent = ready
    ? (period === 'actual' ? `Measured through ${dateLabel.format(new Date(result.through))}` : 'Remaining lifetime estimate at current ownership')
      + ` · ${result.projects} contributing ${result.projects === 1 ? 'project' : 'projects'}${coverage}.`
    : period === 'actual' ? 'Attributed generation is unavailable until project readings and ownership records are available.'
      : 'Lifetime projections are unavailable until project forecasts and ownership records are available.';
  const metrics = [
    [period === 'actual' ? 'Measured clean energy' : 'Projected clean energy', ready ? format(result.energy) + ' MWh' : '—', 'solar_power'],
    ['U.S. household-years of electricity', format(result?.homes), 'home'],
    ['Estimated metric tons of CO₂ avoided', format(result?.carbon), 'eco']
  ];
  const homeIcon = '<span class="icon" aria-hidden="true"><svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"><path d="m3 10 9-7 9 7v10h-6v-6H9v6H3Z"/></svg></span>';
  $('#impact-metrics').innerHTML = metrics.map(([label,value,symbol]) =>
    `<div><dt>${label}</dt><dd>${value}</dd>${symbol === 'home' ? homeIcon : icon(symbol)}</div>`).join('');
  if (projectCards.dataset.region === state.region) return;
  const initial = !projectCards.dataset.region;
  projectCards.dataset.region = state.region;
  projectCards.innerHTML = projects.map((project, index) => {
    const capacity = projectCapacity(project);
    return `<li><button type="button" data-project-card="${index}">
      <span class="project-icon icon" aria-hidden="true">solar_power</span><small>${escapeHtml(group.label)}</small>
      <strong>${escapeHtml(project.name)}</strong>${project.status ? `<em>${escapeHtml(project.status)}</em>` : ''}
      ${capacity ? `<span class="capacity">${capacity}</span>` : ''}
    </button></li>`;
  }).join('');
  projectCards.scrollTo({ left: 0, behavior: 'instant' });
  globe.setProjects(projects);
  if (!initial) globe.focus(projects[0]);
}

function openProjectDetails(project) {
  const group = portfolios[state.region];
  const capacity = projectCapacity(project);
  globe.focus(project);
  openDialog(project.name, `<p class="dialog-note">${escapeHtml(group.label)}${project.country ? ` · ${escapeHtml(project.country)}` : ''}</p>
    ${capacity ? `<div class="doc"><strong>Capacity</strong><span>${capacity}</span></div>` : ''}
    ${project.status ? `<div class="doc"><strong>Project status</strong><span>${escapeHtml(project.status)}</span></div>` : ''}
    <div class="doc"><a href="${project.id ? '/dashboard/project?asset=' + encodeURIComponent(project.id) : group.path}">${project.id ? 'View project' : 'View portfolio'}</a></div>`);
}

function timelineMarkup(list) {
  return list.map(event => `<li>
    <div class="timeline-copy"><time datetime="${escapeHtml(event.date)}">${timelineDate.format(new Date(event.date))}</time><p>${money(event.amount)} monthly investment in ${escapeHtml(event.name)}</p><small>Individual wallet</small></div>
    <span class="timeline-marks" aria-hidden="true"><span class="timeline-type"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M4 10V8a3 3 0 0 1 3-3h11m-3-3 3 3-3 3m5 6v2a3 3 0 0 1-3 3H6m3-3-3 3 3 3"/></svg></span></span>
  </li>`).join('');
}

function exportActivity() {
  location.assign('/dashboard/activity.csv');
}

function openDialog(title, content, style = '') {
  if (!dialog.open) priorFocus = document.activeElement;
  dialog.dataset.style = style;
  $('#dialog-title').textContent = title;
  $('#dialog-content').innerHTML = content;
  if (dialog.open) $('#dialog-close').focus();
  else dialog.showModal();
}

function openWallet(account) {
  const ira = account === 'ira';
  const label = ira ? 'Gridacre Traditional IRA' : 'Gridacre balance';
  const wordmark = ira ? 'light' : 'dark';
  const balance = money(cash[account], true);
  const otherAccount = ira ? 'individual' : 'ira';
  const actions = ira
    ? features.ira
      ? `<a class="button light" href="/dashboard/ira-transfer">Add funds</a>
         <a class="button primary" href="/dashboard/build?funding=ira">Invest balance</a>`
      : `<button type="button" class="button primary" data-wallet-action="deposit">IRA funding</button>`
    : `<button type="button" class="button light" data-wallet-action="withdraw">Withdraw funds ${icon('account_balance_wallet')}</button>
       <button type="button" class="button primary" data-wallet-action="invest">Invest balance ${icon('trending_up')}</button>`;
  openDialog(ira ? 'Traditional IRA Wallet' : 'Gridacre Wallet', `
    <div class="wallet" data-wallet-account="${account}">
      <label class="wallet-picker"><span class="sr-only">Wallet account</span>
        <img src="/assets/gridacre-mark.png" alt="">
        <select data-wallet-picker>
          <option value="individual"${ira ? '' : ' selected'}>Gridacre Wallet</option>
          <option value="ira"${ira ? ' selected' : ''}>Traditional IRA</option>
        </select>
      </label>
      <div class="wallet-card${ira ? ' wallet-card-ira' : ''}">
        <div class="wallet-card-head"><img src="/assets/gridacre-wordmark-${wordmark}.webp" alt="Gridacre"><span>Virtual card</span></div>
        <div class="wallet-holder"><img src="/assets/gridacre-mark.png" alt="" width="22" height="22"> ${ira ? 'Traditional IRA' : 'Individual account'}</div>
        <div class="wallet-balance">
          <div><span>${label}</span><strong>${balance}</strong></div>
          <button type="button" class="wallet-switch" data-wallet-switch="${otherAccount}" aria-label="Switch to ${ira ? 'Gridacre Wallet' : 'Traditional IRA Wallet'}">
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 8h14m-4-4 4 4-4 4M19 16H5m4 4-4-4 4-4"/></svg>
          </button>
        </div>
      </div>
      <div class="wallet-actions">${actions}</div>
      ${!ira && features.crypto ? '<p class="wallet-caption"><a class="dashboard-deposit" href="/dashboard/deposits">Deposit crypto</a></p>' : ''}
      ${!ira && features.ira ? '<p class="wallet-caption"><a href="/dashboard/ira-transfer">Move funds to your IRA</a></p>' : ''}
      <p class="wallet-caption">${ira ? features.ira ? 'Cash available to invest from your Traditional IRA.' : 'Cash balance reported for your Traditional IRA.' : model.reconciliationNeeded ? 'Your balance is being reconciled.' : 'Cash available to invest or withdraw.'}</p>
    </div>`, 'wallet');
}

function openWalletAction(account, action) {
  if (account === 'ira') {
    const message = features.iraNeedsSetup
      ? 'The IRA ledger requires a site setup update before funding can begin.'
      : 'IRA funding has not been enabled on this site.';
    openDialog('Traditional IRA funding', `<p class="dialog-note">${message}</p><div class="doc"><a href="/support/live.html?open=1" data-gridacre-chat>Contact support</a></div>`);
    return;
  }
  if (action === 'invest') return openTransaction('Invest');
  if (action === 'withdraw' && features.earnings) navigateTo('/dashboard/earnings?view=withdraw');
  else openDialog('Withdraw funds', '<p class="dialog-note">Crypto withdrawals are currently unavailable.</p>');
}

function navigateTo(path, { instant = false } = {}) {
  if (document.dispatchEvent(new CustomEvent('gridacre:navigating', {
    cancelable:true, detail:{ url:path, instant }
  }))) location.assign(path);
}

function openTransaction(action, holdingIndex) {
  if (action === 'Sell') {
    openDialog('Sell holdings', '<p class="dialog-note">Sell orders are currently unavailable.</p>');
    return;
  }
  if (!features.orders) {
    openDialog(action, '<p class="dialog-note">Purchases are currently unavailable.</p>');
    return;
  }
  const holding = currentPortfolio()?.holdings[holdingIndex];
  const params = new URLSearchParams();
  if (holding) params.set('portfolio', holding.id);
  if (state.account === 'ira') params.set('funding', 'ira');
  navigateTo('/dashboard/build' + (params.size ? '?' + params : ''));
}

function openInformation(name) {
  if (name === 'accrued') {
    openDialog('Accrued dividends', '<p class="dialog-note">Earnings your Individual holdings have built up, minus approved payouts. The All accounts view includes this amount. Accrued dividends are unavailable for Traditional IRA holdings.</p><div class="doc"><a href="/dashboard/earnings">View earnings and withdrawals</a></div>');
  } else if (name === 'irr') {
    const performance = currentPortfolio()?.performance;
    const missing = performance?.irr == null
      ? performance?.value == null
        ? '<p class="dialog-note">This view needs a current price for each holding before it can show IRR.</p>'
        : '<p class="dialog-note">The available dated activity and market value don’t produce a single annualized return for this view.</p>'
      : '';
    openDialog('Internal rate of return', '<p class="dialog-note">IRR is an annualized return based on when you invested, what you received from sales, cash dividends and credited earnings, and the current market value of your holdings.</p>' + missing);
  } else if (name === 'cash' || name === 'cash-ira') {
    openWallet(name === 'cash-ira' ? 'ira' : 'individual');
  } else if (name === 'account') {
    openDialog('Account details', profileEditor() + '<div class="doc"><a href="/dashboard/wallet">Individual wallet</a></div><div class="doc"><a href="/dashboard/wallet?account=ira">Traditional IRA wallet</a></div>');
    setupProfile();
  }
}

function markSelected(selector, selected) {
  for (const button of document.querySelectorAll(selector)) button.setAttribute('aria-pressed', String(button === selected));
}

document.addEventListener('click', event => {
  const button = event.target.closest('button');
  if (!button) return;
  const { range, impact, project, projectCard, modal, action, holding, walletAction, walletSwitch } = button.dataset;
  if (range) {
    state.range = range; state.point = null; markSelected('[data-range]', button); renderMoney(); chart();
  } else if (impact) {
    state.impact = impact; markSelected('[data-impact]', button); renderImpact();
  } else if (project) {
    state.region = project;
    markSelected('[data-project]', button);
    renderImpact();
  } else if (projectCard !== undefined) {
    openProjectDetails((model.solarProjects?.[state.region] ?? portfolios[state.region].projects)[Number(projectCard)]);
  } else if (action) {
    openTransaction(action, holding);
  } else if (modal) {
    openInformation(modal);
  } else if (walletAction) {
    openWalletAction(button.closest('.wallet').dataset.walletAccount, walletAction);
  } else if (walletSwitch) {
    openWallet(walletSwitch);
    $('.wallet-switch').focus();
  } else if ('export' in button.dataset) {
    exportActivity();
  } else if (button.id === 'dialog-close') {
    dialog.close();
  }
});

dialog.addEventListener('click', event => { if (event.target === dialog) dialog.close(); });
dialog.addEventListener('close', () => {
  if (location.pathname === '/dashboard/wallet') window.history.replaceState(null, '', '/dashboard');
  priorFocus?.focus();
});
dialog.addEventListener('change', event => {
  if (event.target.matches('[data-wallet-picker]')) {
    openWallet(event.target.value);
    $('[data-wallet-picker]').focus();
  }
});

$('#account-filter').addEventListener('change', event => {
  state.account = event.target.value; state.point = null;
  renderMoney(); renderHoldings(); renderImpact(); chart(); drawAllocation();
});


function onPointer(event) {
  if (!geometry) return;
  const offset = event.clientX - canvas.getBoundingClientRect().left;
  const progress = Math.max(0, Math.min(1, (offset - geometry.left) / (geometry.right - geometry.left)));
  const index = Math.round(progress * (geometry.points.length - 1));
  if (state.point !== index) { state.point = index; chart(); }
}
canvas.addEventListener('pointermove', onPointer);
canvas.addEventListener('pointerdown', onPointer);
canvas.addEventListener('pointerleave', event => {
  if (event.pointerType === 'mouse') { state.point = null; chart(); }
});
canvas.addEventListener('keydown', event => {
  if (!geometry || !['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
  event.preventDefault();
  const last = geometry.points.length - 1;
  const current = state.point ?? last;
  state.point = event.key === 'Home' ? 0 : event.key === 'End' ? last :
    Math.max(0, Math.min(last, current + (event.key === 'ArrowLeft' ? -1 : 1)));
  chart();
  $('#chart-announcement').textContent = `${dateLabel.format(geometry.points[state.point].date)}, market value ${dollars(geometry.points[state.point].value)}`;
});
canvas.addEventListener('blur', () => { state.point = null; chart(); });

function revealDashboardOnScroll() {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches || !('IntersectionObserver' in window)) return;
  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (entry.isIntersecting) enter(entry.target);
    }
  }, { threshold: .16 });

  function enter(element) {
    element.dataset.motion = 'entered';
    observer.unobserve(element);
  }

  for (const element of document.querySelectorAll('[data-dashboard-reveal]')) {
    element.dataset.motion = 'pending';
    element.addEventListener('focusin', () => enter(element), { once: true });
    observer.observe(element);
  }
}

projectCards.addEventListener('keydown', event => {
  if (event.target !== projectCards || !['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
  const firstCard = projectCards.firstElementChild;
  if (!firstCard) return;
  event.preventDefault();
  const step = firstCard.offsetWidth + parseFloat(getComputedStyle(projectCards).columnGap);
  if (event.key === 'Home' || event.key === 'End') {
    projectCards.scrollTo({ left: event.key === 'Home' ? 0 : projectCards.scrollWidth });
  } else {
    projectCards.scrollBy({ left: event.key === 'ArrowRight' ? step : -step });
  }
});

const resize = new ResizeObserver(entries => {
  if (entries.some(entry => entry.target === canvas)) chart();
  if (entries.some(entry => entry.target === gauge)) drawAllocation();
});
resize.observe(canvas); resize.observe(gauge);
renderMoney(); renderHoldings(); renderImpact();
$('#account-filter').value = state.account;
$('#timeline').innerHTML = schedules.length ? timelineMarkup(schedules) :
  `<li>${model.schedulesUnavailable ? 'Investment schedules are temporarily unavailable.' : 'No upcoming investments scheduled.'}</li>`;
if (model.wallet) openWallet(model.account === 'ira' ? 'ira' : 'individual');
revealDashboardOnScroll();

function profileEditor() {
  return `<form class="profile-editor" method="post" action="/dashboard/profile" data-form-feedback="action">
    <div class="profile-picture"><img alt="" hidden><label>Choose photo
      <input type="file" accept="image/png,image/jpeg,image/webp" aria-label="Choose profile photo"></label></div>
    <input type="hidden" name="photo">
    <label>First name<input type="text" name="name" maxlength="50" autocomplete="given-name" value="${escapeHtml(model.firstName || '')}"></label>
    <p role="alert" hidden></p>
    <button class="button primary" data-confirm-submit="Saving profile" type="submit"><span>Save profile</span></button>
  </form>`;
}

function setupProfile() {
  const form = $('.profile-editor');
  const input = form.querySelector('input[type=file]');
  const preview = form.querySelector('img');
  const submit = form.querySelector('button');
  const alert = form.querySelector('[role=alert]');
  const current = $('.avatar img');
  function display(photo) {
    form.elements.photo.value = photo;
    preview.hidden = !photo;
    if (photo) preview.src = photo;
  }
  display(current?.src || '');
  input.onchange = async () => {
    const file = input.files[0];
    if (!file) return;
    submit.disabled = input.disabled = true;
    alert.hidden = true;
    try {
      if (file.size > 12*1024*1024 || !['image/png','image/jpeg','image/webp'].includes(file.type)) throw Error();
      const image = new Image();
      image.src = await new Promise((resolve,reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = reject;
        reader.readAsDataURL(file);
      });
      await image.decode();
      const side = Math.min(image.naturalWidth,image.naturalHeight);
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = 240;
      canvas.getContext('2d').drawImage(image,(image.naturalWidth-side)/2,(image.naturalHeight-side)/2,side,side,0,0,240,240);
      display(canvas.toDataURL('image/jpeg', .86));
    } catch {
      alert.textContent = 'Choose a JPG, PNG or WebP photo up to 12 MB.';
      alert.hidden = false;
    } finally {
      submit.disabled = input.disabled = false;
    }
  };
}
