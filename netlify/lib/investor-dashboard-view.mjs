import { accountTimeline } from './investor-timeline.mjs';
import { measureAccount } from './investor-metrics.mjs';
import { icon, investorOverlays } from './investor-navigation.mjs';

const usd = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
const digits = new Intl.NumberFormat('en-US');
const dayFormat = new Intl.DateTimeFormat('en-US', { dateStyle: 'medium', timeZone: 'UTC' });
const types = { investment: 'Investment', sale: 'Share sale', dividend: 'Cash dividend', reinvestment: 'Reinvested dividend' };
export const day = value => value ? dayFormat.format(new Date(value + 'T00:00:00Z')) : '—';
export const escape = value => String(value ?? '').replace(/[&<>"']/g, char => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
})[char]);

export function amountString(units, precision) {
  const divisor = 10n ** BigInt(precision);
  return String(units / divisor) + '.' + String(units % divisor).padStart(precision, '0');
}

export function money(cents) {
  if (cents === null) return '—';
  const absolute = cents < 0n ? -cents : cents;
  const fractional = String(absolute % 100n).padStart(2, '0');
  return (cents < 0n ? '−' : '') + '$' + digits.format(absolute / 100n) + '.' + fractional;
}

export const rate = new Intl.NumberFormat('en-US', { style: 'percent', maximumFractionDigits: 1, minimumFractionDigits: 1 });
export const periods = [['1D', 1], ['7D', 7], ['1M', 30], ['1Y', 365]];
const portfolioArt = {
  'community-solar-brazil': 'brazil', 'solar-usa': 'us', 'solarize-africa': 'africa'
};
const compact = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', notation: 'compact', maximumFractionDigits: 1 });
const rangeDay = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });

export function investorAccountFrame(title, body, { preview = false, signedIn = false, lightLink = '' } = {}) {
  const css = preview ? '/dashboard-preview.css' : '/investor-dashboard.css';
  const header = signedIn ? '' : '<header class="login-header"><a href="/"><img src="/assets/gridacre-wordmark-dark.webp" width="112" alt="Gridacre"></a></header>';
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex,nofollow"><title>${escape(title)} | Gridacre</title>
<link rel="stylesheet" href="${css}"><link rel="stylesheet" href="/investor-navigation.css"><script src="/investor-navigation.js" defer></script>${signedIn ? '<script src="/investor-dashboard.js" defer></script>' : ''}</head>
<body${signedIn ? ' class="dashboard-page"' : ''}><a class="skip" href="#main">Skip to content</a>${header}
<main id="main" ${signedIn ? 'class="dashboard-shell"' : ''}>${body}</main>${signedIn ? investorOverlays({ preview, dashboard: lightLink || undefined }) : ''}</body></html>`;
}

function datum(label, value, title) {
  return `<div><dt>${label}</dt><dd${title ? ' title="' + escape(title) + '"' : ''}>${value}</dd></div>`;
}

function dialog(id, title, content, type = '') {
  return `<dialog class="dashboard-dialog ${type}" id="${id}" aria-labelledby="${id}-title"><button type="button" class="app-icon sheet-close" aria-label="Close" data-investor-close>${icon('close')}</button>
  <h2 id="${id}-title">${title}</h2>${content}</dialog>`;
}

export function sparkline(data, id, names, inspectOnLoad, showDividends = false) {
  const width = 560;
  const top = 18;
  const bottom = 294;
  const max = Math.max(100, ...data.map(point => Math.max(Number(point.value ?? 0n), showDividends ? Number(point.dividends) : 0)));
  const step = 10 ** Math.floor(Math.log10(max / 4));
  const lastTick = Math.ceil(max / (step * 4)) * step * 4;
  const from = Date.parse(data[0].date);
  const duration = Math.max(1, Date.parse(data.at(-1).date) - from);
  const x = index => 9 + (width - 57) * (Date.parse(data[index].date) - from) / duration;
  const y = value => bottom - Number(value) * (bottom - top) / lastTick;
  const lines = [];
  let line = '';
  data.forEach(({ value }, index) => {
    if (value === null) {
      if (line) lines.push(line);
      line = '';
    } else {
      line += (line ? 'L' : 'M') + x(index).toFixed(2) + ' ' + y(value).toFixed(2);
    }
  });
  if (line) lines.push(line);
  if (!lines.length) return '<p class="chart-empty">Market value history will appear when share prices are available.</p>';
  const grid = Array.from({ length: 5 }, (_, index) => {
    const value = lastTick * index / 4;
    const yy = y(value);
    return `<path class="plot-grid" d="M9 ${yy}H511"/><text x="520" y="${yy + 4}">${compact.format(value / 100)}</text>`;
  }).join('');
  const points = data.flatMap(({ date, value, entries, dividends }, index) => {
    if (value === null) return [];
    const rows = showDividends ? `<div><span>Dividends Paid</span><b>${money(dividends)}</b></div>` : entries.map(event => `<div><span>${escape(types[event.kind])} · ${escape(names.get(event.portfolio_id))}</span><b>${money(BigInt(event.usd_cents))}</b></div>`).join('');
    return [{ x: x(index), y: y(value), date, value, rows }];
  });
  const latest = points.at(-1);
  return `<div class="performance-plot" data-performance-plot>
    <svg viewBox="0 0 ${width} 312" preserveAspectRatio="none" role="img" aria-label="Market value from ${day(data[0].date)} to ${day(data.at(-1).date)}">
      <defs><linearGradient id="plot-fill-${id}" x2="0" y2="1"><stop stop-color="#81e65b" stop-opacity=".24"/><stop offset="1" stop-color="#81e65b" stop-opacity="0"/></linearGradient></defs>
      ${grid}
      ${showDividends ? `<path class="plot-dividends" d="${data.map((point, index) => (index ? 'L' : 'M') + x(index).toFixed(2) + ' ' + y(point.dividends).toFixed(2)).join('')}"/>` : ''}
      ${lines.map(path => {
        const start = path.split(' ')[0].slice(1);
        return `<path d="${path}V${bottom}H${start}Z" class="plot-fill" fill="url(#plot-fill-${id})"/><path class="plot-line" d="${path}" pathLength="100"/>`;
      }).join('')}
      <path class="plot-last" d="M${latest.x - .01} ${latest.y}h.02"/>
      <path class="plot-crosshair" data-crosshair hidden d="M0 0"/><path class="plot-last" data-point hidden d="M0 0"/>
    </svg>
    <label class="sr-only" for="inspect-${id}">Inspect market value by date</label>
    <input class="plot-inspect" id="inspect-${id}" type="range" min="0" max="${points.length - 1}" value="${inspectOnLoad ? Math.floor(points.length * .63) : points.length - 1}" data-plot-inspect${inspectOnLoad ? " data-plot-preview" : ""}>
    <output class="plot-detail" for="inspect-${id}" hidden data-plot-detail></output>
    <template data-plot-data>${points.map(point => `<div data-x="${point.x.toFixed(2)}" data-y="${point.y.toFixed(2)}" data-label="${day(point.date)} · ${money(point.value)}"><time datetime="${point.date}">${day(point.date)}</time>
      <div><span>Market value</span><b>${money(point.value)}</b></div>${point.rows}</div>`).join('')}</template>
  </div><div class="plot-dates"><span>${rangeDay.format(new Date(data[0].date + 'T00:00:00Z'))}</span><span>${rangeDay.format(new Date(data.at(-1).date + 'T00:00:00Z'))}</span></div>`;
}

function chartMarkup(timeline, names, preview) {
  const available = timeline.some(point => point.value !== null && point.value > 0n);
  return `<section class="app-chart" aria-label="Portfolio performance">
  <div class="mode-tabs" role="group" aria-label="Performance mode"><button type="button" data-chart-mode="actual" aria-pressed="true">Actual</button><button type="button" data-chart-mode="projected" aria-pressed="false">Projected</button></div>
  <div data-mode-panel="actual">
  ${available ? periods.map(([id, days]) => {
    const range = timeline.slice(-days - 1);
    const every = Math.max(1, Math.floor(days / 90));
    const points = range.filter((_, index) => index % every === 0 || index === range.length - 1);
    return `<div id="period-${id}" data-period-panel="${id}"${id === '1M' ? '' : ' hidden'}>${sparkline(points, id, names, preview && id === '1M')}</div>`;
  }).join('') : '<p class="chart-empty">Market value history will appear when share prices are available.</p>'}
  ${available ? `<div class="period-tabs" role="group" aria-label="Market value period">${periods.map(([id]) => `<button type="button" data-chart-period="${id}" aria-controls="period-${id}" aria-pressed="${id === '1M'}">${id}</button>`).join('')}</div>` : ''}
  </div><div data-mode-panel="projected" hidden><p class="chart-empty">Projected returns are unavailable for this account.</p></div>
  </section>`;
}

function coreButton(label, iconName, attributes) {
  return `<button type="button" class="app-icon" aria-label="${label}" ${attributes}>${icon(iconName)}</button>`;
}

function dock() {
  return `<nav class="app-dock" aria-label="Dashboard shortcuts"><div>
    <button type="button" id="cash-balances" data-dashboard-dialog="wallet-sheet" data-wallet-target="cash">Wallet</button>
    <button type="button" data-investor-panel="auto">Auto-Invest</button>
    ${coreButton('Notifications', 'bell', 'data-investor-panel="notifications"')}
    ${coreButton('Open investor menu', 'menu', 'data-investor-menu aria-controls="investor-menu"')}
  </div></nav>`;
}

function walletSheet(balances, preview) {
  return dialog('wallet-sheet','Gridacre Wallet',`<div class="wallet-tabs" role="group" aria-label="Wallet account">
    <button type="button" data-wallet-option="cash" aria-pressed="true">Gridacre Wallet</button>
    <button type="button" data-wallet-option="ira_cash" aria-pressed="false">IRA</button></div>
    ${[['Cash Balance','cash'],['IRA Cash Balance','ira_cash']].map(([label, key]) => `
    <div data-wallet-panel="${key}"${key === 'cash' ? '' : ' hidden'}>
      <section class="wallet-card ${key}"><p>Gridacre <span>Virtual card</span></p><dl>${datum(label, money(balances[key] == null ? null : BigInt(balances[key])))}</dl></section>
      ${key === 'cash' ? `<div class="wallet-actions"><a class="action primary" href="${preview ? '/dashboard-deposits.html' : '/dashboard/deposits'}">Deposit crypto</a></div>`
      : '<p class="wallet-help">Crypto deposits are available for the regular wallet.</p>'}
    </div>`).join('')}`,'light-sheet');
}

function holdingDetail(holding, id) {
  const image = portfolioArt[holding.id];
  const name = escape(holding.name);
  return dialog(id, name, `<div class="holding-sheet-content">
     ${image ? `<img class="holding-art" src="/assets/index-${image}.webp" alt="">` : '<span class="holding-art placeholder"></span>'}
     <p class="holding-value">${money(holding.value)}</p>
     <dl class="breakdown-items">
      ${datum('Shares owned', amountString(holding.shares, 6))}
      ${datum('Current share price', holding.usd_micros == null ? '—' : '$' + amountString(BigInt(holding.usd_micros), 6))}
      ${datum('Dividends', money(holding.dividends))}
      ${datum('Adjusted principal', money(holding.adjusted_principal_cents == null ? null : BigInt(holding.adjusted_principal_cents)))}
      ${datum('Personal return (IRR)', holding.irr === null ? '—' : rate.format(holding.irr))}
     </dl>
     <div class="holding-actions"><button class="action primary" type="button" data-investor-panel="add" data-portfolio="${name}">Add funds</button><button class="action" type="button" data-investor-panel="sell" data-portfolio="${name}">Sell</button></div>
    </div>`,'light-sheet');
}

export function investorLoginPage({ error = '', forbidden = false, signup = false } = {}) {
  return investorAccountFrame('Investor sign-in', `<div class="login"><h1>Investor sign-in</h1>
<p>Sign in with the email on your Gridacre investor account.</p>
${error ? '<p class="notice" role="alert">' + escape(error) + '</p>' : ''}
${forbidden ? '<p><a href="/investor/login">Try signing in again</a></p>' : `<form action="/investor/login" method="post">
<label>Email <input name="email" type="email" required autocomplete="username" maxlength="254"></label>
<label>Password <input name="password" type="password" required autocomplete="current-password" maxlength="512"></label>
<button class="action" type="submit">Sign in</button>
</form>`}
${signup ? '<p><a href="/investor/signup">Create an account</a> · <a href="/investor/verify-email">Verify email</a></p>' : ''}</div>`);
}

export function investorSignupPage({ error = '', email = '', name = '' } = {}) {
  return investorAccountFrame('Create an account', `<div class="login">
<h1>Create an account</h1><p>Sign up to access your Gridacre investor dashboard.</p>
${error ? '<p class="notice" role="alert">' + escape(error) + '</p>' : ''}
<form action="/investor/signup" method="post">
<label>Full name <input name="name" autocomplete="name" required maxlength="120" value="${escape(name)}"></label>
<label>Email <input name="email" type="email" autocomplete="email" required maxlength="254" value="${escape(email)}"></label>
<label>Password <input name="password" type="password" required autocomplete="new-password" minlength="12" maxlength="72"></label>
<p>Use at least 12 characters.</p>
<button class="action" type="submit">Create account</button>
</form><p>Already have an account? <a href="/investor/login">Sign in</a></p></div>`);
}

export function investorVerifyPage({ email = '', message = '', error = '' } = {}) {
  return investorAccountFrame('Verify your email', `<div class="login">
<h1>Verify your email</h1><p>Enter the confirmation code sent to your email.</p>
${message ? '<p role="status">' + escape(message) + '</p>' : ''}
${error ? '<p class="notice" role="alert">' + escape(error) + '</p>' : ''}
<form action="/investor/verify-email" method="post">
<label>Email <input name="email" type="email" autocomplete="email" required maxlength="254" value="${escape(email)}"></label>
<label>Confirmation code <input name="code" inputmode="numeric" autocomplete="one-time-code" maxlength="10" pattern="[0-9]{6,10}"></label>
<button class="action" type="submit" name="action" value="verify">Verify and open dashboard</button>
<button class="text-link" type="submit" name="action" value="resend" formnovalidate>Resend code</button>
</form><p><a href="/investor/signup">Back to signup</a> · <a href="/investor/login">Sign in</a></p></div>`);
}

export function investorDashboardPage(snapshot, { preview = false, page = 1, lightLink = '' } = {}) {
  const model = measureAccount(snapshot);
  const index = new Map(snapshot.portfolios.map(portfolio => [portfolio.id, portfolio.name]));
  const maxPage = Math.max(1, Math.ceil(snapshot.activity.length / 25));
  const currentPage = Math.min(page, maxPage);
  const events = snapshot.activity.slice().reverse().slice((currentPage - 1) * 25, currentPage * 25);
  const exportUrl = preview ? '/sample-account-activity.csv' : '/dashboard/activity.csv';
  const timeline = accountTimeline(snapshot);
  const previous = timeline.at(-31).value;
  const change = model.value === null || previous === null ? null : model.value - previous;
  const positions = model.holdings.map((holding, index) => {
    const image = portfolioArt[holding.id];
    return `<button class="position-card" type="button" data-dashboard-dialog="holding-${index}">
      ${image ? `<img class="holding-art" src="/assets/index-${image}.webp" alt="">` : '<span class="holding-art placeholder"></span>'}
      <span>${escape(holding.name)}</span><strong>${money(holding.value)}</strong></button>`;
  }).join('');
  const shares = model.holdings.reduce((total, holding) => total + holding.shares, 0n);
  const principal = model.holdings.every(holding => holding.adjusted_principal_cents != null)
    ? model.holdings.reduce((total, holding) => total + BigInt(holding.adjusted_principal_cents), 0n) : null;
  const balances = snapshot.cash_balances || {};
  const activity = events.map(event => `<li><div><span>${escape(index.get(event.portfolio_id))}</span><small>${types[event.kind]} · ${day(event.executed_on)}</small></div><strong>${usd.format(event.usd_cents / 100)}</strong></li>`).join('');
  const pager = maxPage <= 1 ? '' : `<nav class="pagination" aria-label="Account activity pages">
    ${currentPage > 1 ? `<a href="?page=${currentPage - 1}#activity">Previous</a>` : ''}
    <span>Page ${currentPage} of ${maxPage}</span>
    ${currentPage < maxPage ? `<a href="?page=${currentPage + 1}#activity">Next</a>` : ''}</nav>`;
  const accountSheet = dialog('account-sheet','Choose an account', `<div class="account-options">
    <button type="button" data-investor-close><span class="account-badge">G</span>All accounts <b>✓</b></button>
    <button type="button" data-dashboard-dialog="wallet-sheet" data-wallet-target="cash"><span class="account-badge">G</span>Gridacre Wallet</button>
    <button type="button" data-dashboard-dialog="wallet-sheet" data-wallet-target="ira_cash"><span class="account-badge ira-badge">I</span>IRA Cash Balance</button></div>`);
  const irrSheet = dialog('irr-sheet','Internal rate of return', `<div class="return-summary"><p>${model.irr === null ? '—' : rate.format(model.irr)}</p>
    <p>The internal rate of return (IRR) measures investment performance using the dates of investments, sales and cash dividends and the current market value of your holdings.</p>
    <dl class="return-totals">${datum('Total invested', money(model.invested))}${datum('Total gain or loss', money(model.gain))}</dl>
    <a class="action primary" href="${exportUrl}" download>Download account activity ${icon('download')}</a></div>`);
  const dividendSheet = dialog('dividend-sheet','Dividend payments', `<div class="dividend-breakdown"><p>You have received <strong>${snapshot.activity.filter(event => event.kind === 'dividend' || event.kind === 'reinvestment').length} dividends</strong> totalling <strong>${money(model.dividends)}</strong></p>
    <dl>${datum('Automatically reinvested', money(model.reinvested))}${datum('Paid in cash', money(model.cashDividends))}</dl>
    <p>Reinvested dividends purchase additional shares. Cash dividends are recorded separately in your account activity.</p></div>`,'light-sheet');
  const greeting = preview ? 'Welcome, Richard' : 'Welcome back';
  return investorAccountFrame('My Dashboard', `<div class="dashboard-main"><section class="account-home" aria-label="Dashboard home">
    <header class="app-header">
      <button class="account-switch" type="button" data-dashboard-dialog="account-sheet" aria-haspopup="dialog"><span class="account-avatar">G</span><span class="account-avatar ira-badge">I</span> All accounts <span aria-hidden="true">▾</span></button>
      <div class="welcome-row"><span class="welcome-avatar" aria-hidden="true">${preview ? 'R' : 'G'}</span><div><h1>${greeting}</h1><p>${preview ? 'Preview · Sample account' : 'Account summary as of ' + day(snapshot.as_of)}</p></div>
        <div class="welcome-actions">${coreButton('Notifications','bell','data-investor-panel="notifications"')}${coreButton('Open investor menu','menu','data-investor-menu aria-controls="investor-menu"')}</div></div>
      <div class="dashboard-view-links"><button class="more-info" type="button" data-dashboard-dialog="irr-sheet">More information <span aria-hidden="true">▾</span></button>${lightLink ? `<a class="more-info" href="${lightLink}">Dashboard home</a>` : ''}</div>
    </header>
    <div class="app-metrics" aria-label="Account balances" tabindex="0">
      <div class="app-metric market"><span>Market value</span><strong>${money(model.value)}</strong>${change === null ? '' : `<div class="market-change"><small>Last 30 days</small><b class="${change < 0n ? 'negative' : ''}">${change >= 0n ? '+' : ''}${money(change)}</b></div>`}</div>
      <button class="app-metric" type="button" data-dashboard-dialog="dividend-sheet"><span>Total dividends</span><strong>${money(model.dividends)}</strong></button>
      <button class="app-metric" type="button" data-dashboard-dialog="irr-sheet"><span>IRR</span><strong>${model.irr === null ? '—' : rate.format(model.irr)}</strong></button>
    </div>
    ${model.value === null ? '<p class="chart-notice" role="status">A share price is missing. Market value will appear when shares are priced.</p>' : ''}
    ${chartMarkup(timeline, index, preview)}
    </section>
    <div class="dashboard-details"><section class="app-breakdown" aria-labelledby="breakdown-title">
      <div class="breakdown-title"><div><h2 id="breakdown-title">Portfolio Breakdown</h2><p>Total overview</p></div>${coreButton('Portfolio settings','settings','data-investor-panel="settings"')}</div>
      <dl class="breakdown-items">${datum('Shares owned', amountString(shares, 6))}${datum('Adjusted principal', money(principal))}${datum('Market value', money(model.value))}</dl>
      ${positions ? `<div class="position-cards">${positions}</div>` : '<p class="empty-holdings">You have no current holdings.</p>'}
    </section>
    <section class="activity-card" id="activity"><header><h2>Account activity</h2><a class="app-icon" href="${exportUrl}" aria-label="Download account activity" download>${icon('download')}</a></header>
    ${activity ? `<ul class="activity-list">${activity}</ul>` : '<p>Recorded investments, sales and dividends will appear here.</p>'}${pager}</section></div>
  </div>${dock()}${accountSheet}${irrSheet}${dividendSheet}${walletSheet(balances, preview)}${model.holdings.map((holding, index) => holdingDetail(holding, 'holding-' + index)).join('')}`, { preview, signedIn: true, lightLink });
}


export function investorActivityCsv(snapshot) {
  const index = new Map(snapshot.portfolios.map(portfolio => [portfolio.id, portfolio.name]));
  const csvCell = value => {
    let text = String(value);
    if (/^[\u0000-\u0020]*[=+@-]|^[\t\r\n]/.test(text)) text = "'" + text;
    return '"' + text.replace(/"/g, '""') + '"';
  };
  const header = ['Date', 'Portfolio', 'Activity', 'Amount (USD)', 'Shares'];
  const rows = snapshot.activity.map(event => [
    event.executed_on, index.get(event.portfolio_id), types[event.kind],
    amountString(BigInt(event.usd_cents), 2), amountString(BigInt(event.shares_micros), 6)
  ]);
  return [header, ...rows].map(row => row.map(csvCell).join(',')).join('\r\n') + '\r\n';
}
