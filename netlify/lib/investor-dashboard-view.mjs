import { formFeedbackHead } from './form-feedback.mjs';
import { dashboardBrandBar, dashboardMenuAssets, renderDashboardMenu } from './dashboard-menu.mjs';
import { accountEmblem, dashboardEmblem, wordmark, pairedEmblem } from './investor-brand.mjs';
import { accountTimeline } from './investor-timeline.mjs';
import { measureAccount } from './investor-metrics.mjs';
import { icon, investorOverlays } from './investor-navigation.mjs';
import { signInButton, signInEmail, signInFrame, signInPassword } from './sign-in-view.mjs';

const digits = new Intl.NumberFormat('en-US');
const dayFormat = new Intl.DateTimeFormat('en-US', { dateStyle: 'medium', timeZone: 'UTC' });
const types = { investment: 'Investment', sale: 'Share sale', dividend: 'Cash dividend', reinvestment: 'Reinvested dividend' };
export const day = value => value ? dayFormat.format(new Date(value + 'T00:00:00Z')) : '—';
export const escape = value => String(value ?? '').replace(/[&<>"']/g, char => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
})[char]);

export function amountString(units, precision) {
  const divisor = 10n ** BigInt(precision);
  const absolute = units < 0n ? -units : units;
  return (units < 0n ? '-' : '') + String(absolute / divisor) + '.' + String(absolute % divisor).padStart(precision, '0');
}

export function formatShares(units) {
  const [whole, fraction] = amountString(units, 6).split('.');
  const remainder = fraction.replace(/0+$/, '');
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return remainder ? grouped + '.' + remainder : grouped;
}

export function money(cents) {
  if (cents === null) return '—';
  const absolute = cents < 0n ? -cents : cents;
  const fractional = String(absolute % 100n).padStart(2, '0');
  return (cents < 0n ? '−' : '') + '$' + digits.format(absolute / 100n) + '.' + fractional;
}

export function balanceMarkup(cents) {
  if (cents == null) return '—';
  const negative = cents < 0n;
  const value = money(negative ? -cents : cents);
  return `<span class="wallet-dollar">${negative ? '−' : ''}$</span><span class="wallet-whole${value.length>16 ? ' wallet-whole-long' : ''}">${value.slice(1,-3)}</span><span class="wallet-decimals">${value.slice(-3)}</span>`;
}
export function dividendHeadline(snapshot, dividends) {
  const count = snapshot.activity.filter(event => event.kind === 'dividend' || event.kind === 'reinvestment').length;
  return `You have received <strong class="dividend-count">${count} ${count === 1 ? 'dividend' : 'dividends'}</strong> totalling <strong class="dividend-total">${balanceMarkup(dividends)}</strong>`;
}

export const pageLoaderHead = '<link rel="icon" href="/assets/gridacre-mark.png"><link rel="stylesheet" href="/page-loader.css?v=admin-dark"><script src="/transitions.js?v=dialog-feedback" defer></script>';
export const pageLoader = '<div class="page-loader" popover="manual" aria-hidden="true"><img src="/assets/gridacre-mark.png" alt="" width="54" height="54"></div>';

export const moneyDisplayHead = '<link rel="stylesheet" href="/money-display.css"><script src="/money-display.js" defer></script>';

export const walletStep = '<div class="wallet-card-step" aria-hidden="true"><span class="wallet-card-step-corner"></span></div>';

export const rate = new Intl.NumberFormat('en-US', { style: 'percent', maximumFractionDigits: 1, minimumFractionDigits: 1 });
export const periods = [['1D', 1], ['7D', 7], ['1M', 30], ['1Y', 365]];
const portfolioArt = {
  'community-solar-brazil': 'brazil', 'solar-usa': 'us', 'solarize-africa': 'africa', 'latam-energy': 'latam'
};
const compact = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', notation: 'compact', maximumFractionDigits: 1 });
const rangeDay = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });

export function investorFooter({ preview = false, home = preview ? '/dashboard-preview.html' : '/dashboard' } = {}) {
  const link = section => preview ? `/dashboard-${section}.html` : `/dashboard/${section}`;
  const website = preview ? 'https://gridacre.xyz' : '';
  return `<footer class="investor-footer">
    <div class="investor-footer-surface">
      <div class="investor-footer-inner">
        <a class="investor-footer-brand" href="/" aria-label="Gridacre homepage">${wordmark(true)}</a>
        <nav aria-label="Dashboard footer"><a href="${home}">Dashboard home</a><a href="${link('wallet')}">Wallet</a><a href="${link('assets')}">Portfolio assets</a><a href="/support/live.html?open=1" data-gridacre-chat>Contact support</a></nav>
        <nav class="investor-footer-legal" aria-label="Legal"><a href="${website}/privacy-policy">Privacy policy</a><a href="${website}/terms-of-service">Terms of service</a></nav>
      </div>
    </div>
  </footer>`;
}

export function investorAccountFrame(title, body, { preview = false, signedIn = false, lightLink = '', activityRows, desktopNav = '', footer = signedIn, dashboardNavigation, feedback = false } = {}) {
  const css = preview ? '/dashboard-preview.css' : '/investor-dashboard.css';
  const header = dashboardNavigation ? `<header class="account-shared-header">${dashboardBrandBar({ brandReturnsToDashboard: true })}</header>`
    : signedIn ? '' : '<header class="login-header"><a href="/"><img src="/assets/gridacre-wordmark-dark.webp" width="112" alt="Gridacre"></a></header>';
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex,nofollow"><title>${escape(title)} | Gridacre</title>
<link rel="stylesheet" href="${css}">${desktopNav ? '<link rel="stylesheet" href="/investor-light-dashboard.css">' : ''}<link rel="stylesheet" href="/investor-navigation.css"><script src="/investor-navigation.js" defer></script>${signedIn ? '<script src="/investor-dashboard.js" defer></script>' : ''}${moneyDisplayHead}${pageLoaderHead}${feedback ? '<link rel="stylesheet" href="/support/sign-in.css">' + formFeedbackHead : ''}${dashboardNavigation ? dashboardMenuAssets : ''}</head>
<body${signedIn ? ' class="dashboard-page"' : dashboardNavigation ? ' class="investor-settings-page investor-security-page"' : footer ? ' class="investor-settings-page"' : ''}>${pageLoader}<a class="skip" href="#main">Skip to content</a>${header}${desktopNav ? `<div class="desktop-subpage-header">${desktopNav}</div>` : ''}
<main id="main" ${signedIn ? 'class="dashboard-shell"' : ''}>${body}</main>${footer ? investorFooter({ preview, home: lightLink || undefined }) : ''}${dashboardNavigation ? renderDashboardMenu(dashboardNavigation) : ''}${signedIn ? investorOverlays({ preview, dashboard: lightLink || undefined, activityRows, dashboardLinks: [
  ['Portfolio Performance', preview ? '/dashboard-portfolio.html' : '/dashboard/portfolio'],
  ['Build Portfolio', preview ? '/dashboard-build.html' : '/dashboard/build'],
  ['Portfolio Assets', preview ? '/dashboard-assets.html' : '/dashboard/assets'],
  ['Historical Performance', preview ? '/dashboard-historical.html' : '/dashboard/historical'],
  ['Returns Calculator', preview ? '/dashboard-calculator.html' : '/dashboard/calculator'],
  ['Dividends', preview ? '/dashboard-dividends.html' : '/dashboard/dividends'],
  ['My Impact', preview ? '/dashboard-impact.html' : '/dashboard/impact']
] }) : ''}</body></html>`;
}

function datum(label, value, title) {
  return `<div><dt>${label}</dt><dd${title ? ' title="' + escape(title) + '"' : ''}>${value}</dd></div>`;
}

function dialog(id, title, content, type = '') {
  return `<dialog class="dashboard-dialog ${type}" id="${id}" aria-labelledby="${id}-title"><button type="button" class="app-icon sheet-close" aria-label="Close" data-investor-close>${icon('close')}</button>
  ${type === 'irr-dialog' ? pairedEmblem(icon('chart')) : ''}<h2 id="${id}-title">${title}</h2>${content}</dialog>`;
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
    const rows = showDividends ? `<div><span>Dividends Paid</span><b>${balanceMarkup(dividends)}</b></div>` : entries.map(event => `<div><span>${escape(types[event.kind])} · ${escape(names.get(event.portfolio_id))}</span><b>${balanceMarkup(BigInt(event.usd_cents))}</b></div>`).join('');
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
      <div><span>Market value</span><b>${balanceMarkup(point.value)}</b></div>${point.rows}</div>`).join('')}</template>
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

function dock(preview) {
  return `<nav class="app-dock" aria-label="Dashboard shortcuts"><div>
    <a id="cash-balances" class="app-dock-link" href="${preview ? '/dashboard-wallet.html' : '/dashboard/wallet'}">Wallet</a>
    <a class="app-dock-link" href="${preview ? '/dashboard-recurring.html' : '/dashboard/recurring'}">Auto-Invest</a>
  </div></nav>`;
}

function walletSheet(balances, preview) {
  return dialog('wallet-sheet','Gridacre Wallet',`<div class="wallet-tabs" role="group" aria-label="Wallet account">
    <button type="button" data-wallet-option="cash" aria-pressed="true">Gridacre Wallet</button>
    <button type="button" data-wallet-option="ira_cash" aria-pressed="false">IRA</button></div>
    ${[['Cash Balance','cash'],['IRA Cash Balance','ira_cash']].map(([label, key]) => `
    <div data-wallet-panel="${key}"${key === 'cash' ? '' : ' hidden'}>
      <section class="wallet-card ${key}">${walletStep}<p>${wordmark(key === 'ira_cash')} <span>Virtual card</span></p><span class="dark-wallet-watermark" aria-hidden="true"><img src="/assets/gridacre-mark.png" width="20" height="20" alt=""></span><dl>${datum(label, balanceMarkup(balances[key] == null ? null : BigInt(balances[key])))}</dl></section>
      ${key === 'cash' ? `<div class="wallet-actions"><a class="action primary" href="${preview ? '/dashboard-wallet.html' : '/dashboard/wallet'}">Open wallet</a><a class="action" href="${preview ? '/dashboard-deposits.html' : '/dashboard/deposits'}">Deposit crypto</a></div>`
      : '<p class="wallet-help">Crypto deposits are available for the regular wallet.</p>'}
    </div>`).join('')}`,'light-sheet');
}

function holdingDetail(holding, id, summaryOnly) {
  const image = portfolioArt[holding.id];
  const name = escape(holding.name);
  return dialog(id, name, `<div class="holding-sheet-content">
     ${image ? `<img class="holding-art" src="/assets/index-${image}.webp" alt="">` : '<span class="holding-art placeholder"></span>'}
     <p class="holding-value">${balanceMarkup(holding.value)}</p>
     <dl class="breakdown-items">
      ${datum('Shares owned', formatShares(holding.shares))}
      ${datum('Current share price', holding.usd_micros == null ? 'No price recorded' : '$' + amountString(BigInt(holding.usd_micros), 6).replace(/(\.\d{2}\d*?)0+$/, '$1'))}
      ${summaryOnly ? '' : `${datum('Dividends', balanceMarkup(holding.dividends))}
      ${datum('Adjusted principal', balanceMarkup(holding.adjusted_principal_cents == null ? null : BigInt(holding.adjusted_principal_cents)))}
      ${datum('Personal return (IRR)', holding.irr === null ? '—' : rate.format(holding.irr))}`}
     </dl>
     ${summaryOnly ? '' : `<div class="holding-actions"><button class="action primary" type="button" data-investor-panel="add" data-portfolio="${name}">Add funds</button><button class="action" type="button" data-investor-panel="sell" data-portfolio="${name}">Sell</button></div>`}
    </div>`,'light-sheet');
}

export function investorLoginPage({ error = '', email = '', forbidden = false, signup = false } = {}) {
  return signInFrame({
    title: 'Investor sign-in',
    description: 'Sign in with the email on your Gridacre investor account.',
    error,
    form: forbidden ? '' : `<form class="signin-form" action="/investor/login" method="post" data-form-feedback="signin">
      <div class="signin-field">${signInEmail(email)}</div><div class="signin-field">${signInPassword()}</div>
      ${signInButton('Sign in', 'Signing in…')}</form>`,
    links: forbidden ? '<a href="/investor/login">Try signing in again</a>' :
      signup ? 'New to Gridacre? <a href="/investor/signup">Create an account</a> <a href="/investor/verify-email">Verify email</a>' : ''
  });
}

export function investorSignupPage({ error = '', email = '', name = '' } = {}) {
  return investorAccountFrame('Create an account', `<div class="login">
<h1>Create an account</h1><p>Sign up to access your Gridacre investor dashboard.</p>
${error ? '<p class="notice" role="alert">' + escape(error) + '</p>' : ''}
<form action="/investor/signup" method="post" data-form-feedback="signin">
<label>Full name <input name="name" autocomplete="name" required maxlength="120" value="${escape(name)}"></label>
<label>Email <input name="email" type="email" autocomplete="email" required maxlength="254" value="${escape(email)}"></label>
<label>Password <input name="password" type="password" required autocomplete="new-password" minlength="12" maxlength="72"></label>
<p>Use at least 12 characters.</p>
<button class="action" type="submit" data-confirm-submit="Creating your account"><span>Create account</span></button>
</form><p>Already have an account? <a href="/investor/login">Sign in</a></p></div>`, { feedback:true });
}

export function investorVerifyPage({ email = '', message = '', error = '' } = {}) {
  return investorAccountFrame('Verify your email', `<div class="login">
<h1>Verify your email</h1><p>Enter the confirmation code sent to your email.</p>
${message ? '<p role="status">' + escape(message) + '</p>' : ''}
${error ? '<p class="notice" role="alert">' + escape(error) + '</p>' : ''}
<form action="/investor/verify-email" method="post" data-form-feedback="signin">
<label>Email <input name="email" type="email" autocomplete="email" required maxlength="254" value="${escape(email)}"></label>
<label>Confirmation code <input name="code" inputmode="numeric" autocomplete="one-time-code" maxlength="10" pattern="[0-9]{6,10}"></label>
<button class="action" type="submit" name="action" value="verify" data-confirm-submit="Verifying your code"><span>Verify and open dashboard</span></button>
<button class="text-link" type="submit" name="action" value="resend" formnovalidate>Resend code</button>
</form><p><a href="/investor/signup">Back to signup</a> · <a href="/investor/login">Sign in</a></p></div>`, { feedback:true });
}

function cashLabel(event) {
  const suffix = event.asset ? ' · ' + event.asset.toUpperCase() : '';
  return { crypto_deposit: 'Crypto deposit' + suffix, crypto_withdrawal: 'Crypto withdrawal' + suffix,
    earnings_payout: 'Earnings payout', ira_transfer: 'Gridacre Wallet to Traditional IRA' }[event.kind];
}

function accountActivity(snapshot) {
  return [...snapshot.activity, ...(snapshot.cash_activity || [])]
    .sort((first, second) => first.executed_on.localeCompare(second.executed_on));
}

export function recentAccountActivity(snapshot, { page = 1, limit = 25, numbered = false } = {}) {
  const events = accountActivity(snapshot);
  const pages = Math.max(1, Math.ceil(events.length / limit));
  const current = Math.min(page, pages);
  const index = new Map(snapshot.portfolios.map(portfolio => [portfolio.id, portfolio.name]));
  const entries = events.slice().reverse().slice((current - 1) * limit, current * limit).map((event, entryIndex) => {
    const cash = cashLabel(event);
    const label = cash || index.get(event.portfolio_id);
    const detail = cash ? ({crypto_withdrawal:'Sent', ira_transfer:'Transferred'}[event.kind] || 'Credited') :
      types[event.kind] + (event.funding_account === 'ira' ? ' · Traditional IRA' : '');
    const outgoing = event.kind === 'investment' || event.kind === 'crypto_withdrawal';
    const symbol = event.kind === 'dividend' || event.kind === 'earnings_payout' ? 'cash' :
      event.kind === 'reinvestment' || event.kind === 'ira_transfer' ? 'repeat' : outgoing ? 'arrowOut' : 'arrowIn';
    return `<li${outgoing ? ' data-activity-outgoing' : ''}${numbered ? ` data-entry-number="${(current - 1) * limit + entryIndex + 1}"` : ''}><span class="activity-event-icon">${icon(symbol)}</span>
      <div><span>${escape(label || detail || 'Account activity')}</span><small>${detail} · ${day(event.executed_on)}</small></div>
      <strong>${balanceMarkup(BigInt(event.usd_cents))}</strong></li>`;
  });
  return { rows:entries.join(''), entries, pages, current };
}

export function renderAccountActivity(snapshot, { preview = false, page = 1, historyHref, expanded = false } = {}) {
  const limit = expanded ? 5 : historyHref ? 3 : preview ? Number.MAX_SAFE_INTEGER : 12;
  const { entries, pages, current } = recentAccountActivity(snapshot, { page, limit, numbered:expanded });
  const exportUrl = preview ? '/sample-account-activity.csv' : '/dashboard/activity.csv';
  const pager = historyHref || pages <= 1 ? '' : `<nav class="pagination" aria-label="Account activity pages">
    ${current > 1 ? `<a href="?page=${current - 1}#activity">Newer</a>` : ''}
    <span>Page ${current} of ${pages}</span>
    ${current < pages ? `<a href="?page=${current + 1}#activity">Older</a>` : ''}</nav>`;
  const visible = expanded ? entries : entries.slice(0,3);
  const additional = expanded ? [] : entries.slice(3);
  const more = historyHref ? (pages > 1 ? `<a class="activity-history-link" href="${historyHref}">See more activity ${icon('chevron')}</a>` : '') :
    additional.length ? `<details class="activity-more" id="activity-history">
    <summary><span class="activity-see-more">See more activity</span><span class="activity-see-less">See less activity</span>${icon('chevron')}</summary>
    <ul class="activity-list">${additional.join('')}</ul>${pager}</details>` : pager;
  return `<section class="activity-card" id="activity" aria-labelledby="activity-title">
    <header><${expanded ? 'h1' : 'h2'} id="activity-title">${expanded ? dashboardEmblem(icon('document')) : icon('document')} Account activity</${expanded ? 'h1' : 'h2'}><a class="activity-download" href="${exportUrl}" aria-label="Download account activity" download>${icon('download')} <span>CSV</span></a></header>
    ${visible.length ? `<${expanded ? 'ol' : 'ul'} class="activity-list"${expanded ? ` start="${(current - 1) * limit + 1}" role="list"` : ''}>${visible.join('')}</${expanded ? 'ol' : 'ul'}>${more}` : '<p>Recorded deposits, investments, sales and dividends will appear here.</p>'}
  </section>`;
}

export function renderHoldingCards(holdings, { summaryOnly = false } = {}) {
  const positions = holdings.map((holding, index) => {
    const image = portfolioArt[holding.id];
    return `<button class="position-card" type="button" data-dashboard-dialog="holding-${index}">
      ${image ? `<img class="holding-art" src="/assets/index-${image}.webp" alt="">` : '<span class="holding-art placeholder"></span>'}
      <span>${escape(holding.name)}</span><strong>${balanceMarkup(holding.value)}</strong></button>`;
  }).join('');
  return {
    positions,
    dialogs:holdings.map((holding, index) => holdingDetail(holding, 'holding-' + index, summaryOnly)).join('')
  };
}

export function investorPerformanceSections(snapshot, { preview = false, lightLink = '', includeHoldings = true, desktopHome = false, cryptoEnabled = preview } = {}) {
  const model = measureAccount(snapshot);
  const index = new Map(snapshot.portfolios.map(portfolio => [portfolio.id, portfolio.name]));
  const exportUrl = preview ? '/sample-account-activity.csv' : '/dashboard/activity.csv';
  const timeline = accountTimeline(snapshot);
  const previous = timeline.at(-31).value;
  const change = model.value === null || previous === null ? null : model.value - previous;
  const holdings = includeHoldings ? renderHoldingCards(model.holdings) : null;
  const shares = model.holdings.reduce((total, holding) => total + holding.shares, 0n);
  const principal = model.holdings.length && model.holdings.every(holding => holding.adjusted_principal_cents != null)
    ? model.holdings.reduce((total, holding) => total + BigInt(holding.adjusted_principal_cents), 0n) : null;
  const balances = snapshot.cash_balances || {};
  const accountSheet = dialog('account-sheet','Choose an account', `<div class="account-options">
    <button type="button" data-investor-close>${accountEmblem('account-badge')}All accounts <b>✓</b></button>
    <button type="button" data-dashboard-dialog="wallet-sheet" data-wallet-target="cash">${accountEmblem('account-badge')}Gridacre Wallet</button>
    <button type="button" data-dashboard-dialog="wallet-sheet" data-wallet-target="ira_cash"><span class="account-badge ira-badge">I</span>IRA Cash Balance</button></div>`);
  const irrSheet = dialog('irr-sheet','Internal rate of return', `<div class="return-summary"><p>${model.irr === null ? '—' : rate.format(model.irr)}</p>
    <p>The internal rate of return (IRR) measures investment performance using the dates of investments, sales and cash dividends and the current market value of your holdings.</p>
    <dl class="return-totals">${datum(`<span class="return-icon">${icon('cash')}</span> Total invested`, balanceMarkup(model.invested))}
    ${datum(`<span class="return-icon">${icon('chart')}</span> Total gain or loss`, balanceMarkup(model.gain))}</dl>
    <a class="action primary" href="${exportUrl}" download>Download account activity ${icon('download')}</a></div>`,'irr-dialog');
  const dividendSheet = dialog('dividend-sheet','Dividend payments', `<div class="dividend-breakdown"><p class="dividend-received">${dividendHeadline(snapshot, model.dividends)}</p>
    <dl>${datum('Automatically reinvested', balanceMarkup(model.reinvested))}${datum('Paid in cash', balanceMarkup(model.cashDividends))}</dl>
    <p>Reinvested dividends purchase additional shares. Cash dividends are recorded separately in your account activity.</p></div>`,'light-sheet');
  const greeting = preview ? 'Welcome, Richard' : 'Welcome back';
  const switcher = `<button class="account-switch" type="button" data-dashboard-dialog="account-sheet" aria-haspopup="dialog">${accountEmblem('account-avatar')}<span class="account-avatar ira-badge" aria-hidden="true">IRA</span> All accounts <span aria-hidden="true">▾</span></button>`;
  const overview = `<section class="account-home" aria-label="Dashboard home">
    <header class="app-header">
      ${switcher}
      <div class="welcome-row"><span class="welcome-avatar" aria-hidden="true">${preview ? 'R' : 'G'}</span><div><h1>${greeting}</h1><p>${preview ? 'Preview · Sample account' : 'Account summary as of ' + day(snapshot.as_of)}</p></div>
        <div class="welcome-actions">${coreButton('Notifications','bell','data-investor-panel="notifications"')}${coreButton('Open investor menu','menu','data-investor-menu aria-controls="investor-menu"')}</div></div>
      <div class="dashboard-view-links"><button class="more-info" type="button" data-dashboard-dialog="irr-sheet">${icon('chart')} More information ${icon('chevron')}</button>${lightLink ? `<a class="more-info" href="${lightLink}">${icon('home')} Dashboard overview</a>` : ''}</div>
      ${cryptoEnabled ? `<a class="dashboard-deposit" href="${preview ? '/dashboard-deposits.html' : '/dashboard/deposits'}">${icon('cash')} Crypto Deposit</a>` : ''}
    </header>
    <div class="app-metrics" aria-label="Account balances" tabindex="0">
      <div class="app-metric market"><span>Market value</span><strong>${balanceMarkup(model.value)}</strong>${change === null ? '' : `<div class="market-change"><small>in last 30 days</small><b class="${change < 0n ? 'negative' : ''}">${change >= 0n ? '+' : ''}${balanceMarkup(change)}</b></div>`}</div>
      <button class="app-metric" type="button" data-dashboard-dialog="dividend-sheet"><span>Total dividends</span><strong>${balanceMarkup(model.dividends)}</strong></button>
      <button class="app-metric" type="button" data-dashboard-dialog="irr-sheet"><span>IRR</span><strong>${model.irr === null ? '—' : rate.format(model.irr)}</strong></button>
    </div>
    <a class="invest-now" href="${preview ? '/dashboard-build.html' : '/dashboard/build'}">Invest now <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="m3 17 6-6 4 3 7-8m-5 0h5v5"/></svg></a>
    ${model.value === null ? '<p class="chart-notice" role="status">A share price is missing. Market value will appear when shares are priced.</p>' : ''}
    ${chartMarkup(timeline, index, preview)}
    ${desktopHome ? `<aside class="desktop-dashboard-summary" aria-label="Account summary">
      ${switcher}
      <dl class="desktop-summary-main">
        <div><dt>Market value</dt><dd><strong>${balanceMarkup(model.value)}</strong> ${change === null ? '' : `<span class="desktop-change${change < 0n ? ' negative' : ''}">${change >= 0n ? '+' : ''}${balanceMarkup(change)}</span><small>Last 30 days</small>`}</dd></div>
        <div><dt><button type="button" data-dashboard-dialog="dividend-sheet">Total dividends ${icon('cash')}</button></dt><dd>${balanceMarkup(model.dividends)}</dd></div>
        <div><dt><button type="button" data-dashboard-dialog="irr-sheet">Internal rate of return ${icon('chart')}</button></dt><dd>${model.irr === null ? '—' : rate.format(model.irr)}</dd></div>
      </dl>
      <dl class="desktop-summary-tiles">
        ${datum('Market value', balanceMarkup(model.value))}${datum('Adjusted principal', balanceMarkup(principal))}
        ${datum('Dividends reinvested', balanceMarkup(model.reinvested))}${datum('Dividends paid', balanceMarkup(model.cashDividends))}
      </dl>
    </aside>` : ''}
    </section>`;
  const breakdown = includeHoldings ? `<section class="app-breakdown" aria-labelledby="breakdown-title">
      <div class="breakdown-title"><div><h2 id="breakdown-title">Portfolio Breakdown</h2><p>Total overview</p></div>${coreButton('Portfolio settings','settings','data-investor-panel="settings"')}</div>
      <dl class="breakdown-items">${datum('Shares owned', amountString(shares, 6))}${datum('Adjusted principal', balanceMarkup(principal))}${datum('Market value', balanceMarkup(model.value))}</dl>
      ${holdings.positions ? `<div class="position-cards">${holdings.positions}</div>` : '<p class="empty-holdings">You have no current holdings.</p>'}
    </section>` : '';
  const dialogs = accountSheet + irrSheet + dividendSheet + walletSheet(balances, preview)
    + (holdings?.dialogs || '');
  return { overview, breakdown, dialogs, model, change };
}

export function investorDashboardPage(snapshot, { preview = false, page = 1, lightLink = '', desktopNav = '', cryptoEnabled = preview } = {}) {
  const { overview, breakdown, dialogs } = investorPerformanceSections(snapshot, { preview, lightLink, cryptoEnabled });
  return investorAccountFrame('My Dashboard', `<div class="dashboard-main">${overview}
    <div class="dashboard-details">${breakdown}${renderAccountActivity(snapshot, { preview, page })}</div>
  </div>${dock(preview)}${dialogs}`, { preview, signedIn:true, lightLink, desktopNav, activityRows:recentAccountActivity(snapshot, { limit:3 }).rows });
}


export function investorActivityCsv(snapshot) {
  const index = new Map(snapshot.portfolios.map(portfolio => [portfolio.id, portfolio.name]));
  const csvCell = value => {
    let text = String(value);
    if (/^[\u0000-\u0020]*[=+@-]|^[\t\r\n]/.test(text)) text = "'" + text;
    return '"' + text.replace(/"/g, '""') + '"';
  };
  const header = ['Date', 'Portfolio', 'Activity', 'Amount (USD)', 'Shares'];
  const rows = accountActivity(snapshot).map(event => {
    const cash = cashLabel(event);
    return [
      event.executed_on, cash ? '' : index.get(event.portfolio_id),
      cash || (types[event.kind] + (event.funding_account === 'ira' ? ' · Traditional IRA' : '')),
      amountString(BigInt(event.usd_cents), 2), cash ? '' : amountString(BigInt(event.shares_micros), 6)
    ];
  });
  return [header, ...rows].map(row => row.map(csvCell).join(',')).join('\r\n') + '\r\n';
}
