import { indexAllocation, renderOpenPortfolios } from './open-portfolios.mjs';
import { formFeedbackHead } from './form-feedback.mjs';
import { defaultMonthlyRate } from './calculator-settings.mjs';
import { corePortfolios as core } from '../../src/builder.js';
import { dashboardBrandBar, dashboardMenuAssets, dashboardMenuStyles, renderDashboardMenu } from './dashboard-menu.mjs';
import { dividendReinvestmentPanel, dividendReinvestmentPath } from './dividend-reinvestment.mjs';
import { accountEmblem, dashboardEmblem, dashboardHeading, wordmark } from './investor-brand.mjs';
import { measuredProduction, renderAssets, renderProject } from './investor-catalog.mjs';
import { measureSolarImpact } from './solar-model.mjs';
import { measureAccount } from './investor-metrics.mjs';
import { amountString, balanceMarkup, day, dividendHeadline, escape, investorPerformanceSections, investorFooter, money, moneyDisplayHead, pageLoader, pageLoaderHead, formatShares, rate, recentAccountActivity, renderAccountActivity, renderHoldingCards, walletStep } from './investor-dashboard-view.mjs';
import referenceCatalog from './investor-catalog-data.mjs';
import { icon, investorOverlays } from './investor-navigation.mjs';

const routeSlugs = {
  home: '', offerings:'/offerings', portfolio: '/portfolio', build: '/build', recurring: '/recurring', assets: '/assets', project: '/project',
  wallet: '/wallet', deposits: '/deposits', dividends: '/dividends', historical: '/historical', calculator: '/calculator', impact: '/impact',
  activity: '/activity', iraTransfer: '/ira-transfer', dark: '/performance'
};

export const lightInvestorRoutes = Object.fromEntries(Object.entries(routeSlugs).map(([name, slug]) => ['/dashboard' + slug, name]));

const previewPaths = {
  home: '/dashboard-phone.html', portfolio: '/dashboard-portfolio.html', build: '/dashboard-build.html', recurring: '/dashboard-recurring.html',
  assets: '/dashboard-assets.html', project: '/dashboard-project.html', wallet: '/dashboard-wallet.html', deposits: '/dashboard-deposits.html',
  dividends: '/dashboard-dividends.html', historical: '/dashboard-historical.html', calculator: '/dashboard-calculator.html', impact: '/dashboard-impact.html', dark: '/dashboard-dark.html'
};

export function dashboardPaths(preview = false, phone = true) {
  return preview ? { ...previewPaths, home: phone ? previewPaths.home : '/dashboard-preview.html', dark: phone ? previewPaths.dark : '/dashboard-dark-desktop.html' } :
    Object.fromEntries(Object.entries(routeSlugs).map(([name, slug]) => [name, '/dashboard' + slug]));
}

const metricIcons = {
  bolt:'M13 2 4 14h7l-1 8 10-12h-7l1-8',
  chart:'M5 19V9m7 10V4m7 15v-6',
  bank:'M3 9h18L12 4 3 9Zm2 2v7m5-7v7m4-7v7m5-7v7M3 20h18',
  stack:'M4 6c0-2 16-2 16 0s-16 2-16 0Zm0 0v12c0 2 16 2 16 0V6M4 12c0 2 16 2 16 0',
  lock:'M7 10V7a5 5 0 0 1 10 0v3M5 10h14v11H5z',
  invest:'m3 17 6-6 4 3 7-8m-5 0h5v5',
  add:'M12 5v14M5 12h14'
};
function glyph(name) {
  return '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"><path d="' + metricIcons[name] + '"/></svg>';
}
function control(label, name, attrs) {
  return `<button type="button" class="light-icon" aria-label="${label}" ${attrs}>${icon(name)}</button>`;
}
const menuButton = control('Open investor menu', 'menu', 'data-investor-menu aria-haspopup="dialog" aria-controls="investor-menu"');
const bellButton = control('Notifications','bell','data-investor-panel="notifications" aria-haspopup="dialog" aria-controls="investor-panel"');
const closeButton = control('Close', 'close', 'data-investor-close');

function accountMark(ira = false) {
  return ira ? '<span class="light-account-mark ira" aria-hidden="true">IRA</span>' : accountEmblem();
}
function logoBar(paths, back = false) {
  return `<header class="light-logo-bar">${back ? `<a class="light-back" href="${paths.home}" aria-label="Dashboard home">‹</a>` : ''}<a class="light-brand" href="/" aria-label="Gridacre homepage">${wordmark()}</a><div class="light-logo-actions">${bellButton}${menuButton}</div></header>`;
}
function sheet(title, id, body) {
  return `<dialog id="${id}" class="light-sheet"${id === 'core-confirm' ? '' : ' data-account-sheet'} aria-labelledby="${id}-title"><div class="light-sheet-head"><h2 id="${id}-title">${title}</h2>${closeButton}</div>${body}</dialog>`;
}
function screenLinks(paths) {
  return [
    ['Portfolio Performance', paths.portfolio, 'chart'], ['Build Portfolio', paths.build, 'layers'],
    ['Portfolio Assets', paths.assets, 'globe'], ['Historical Performance', paths.historical, 'calendar'],
    ['Returns Calculator', paths.calculator, 'settings'], ['Dividends', paths.dividends, 'cash'],
    ...(paths.activity ? [['Account activity', paths.activity, 'clock']] : [['Performance Dashboard', paths.dark, 'chart']]),
    ['My Impact', paths.impact, 'leaf']
  ];
}
const impactLabels = ['U.S. homes powered for 1 year', 'Smartphones charged', 'Tons of CO₂ avoided', 'Trees planted'];
const sampleImpact = {
  actual: { energy: '420', values: ['0.04','36k','0.30','5'] },
  lifetime: { energy: '3,092', values: ['0.28','267k','2.19','36'] }
};
const impactIllustrations = [
  '<path d="M30 5h81l17 92H11zM25 26h90M21 48h98M17 71h106M49 5l-8 92M69 5v92M90 5l8 92"/>',
  Array.from({length:36},(_,index) => `<path transform="rotate(${index*10} 77 34)" d="M77 13V-17 M77 56v41"/>`).join(''),
  '<path d="M8 94c9-33 25-27 36-49 8-15 12-29 32-34s39 13 47 35m-100 50c9-22 28-24 36-44s20-27 34-24 25 13 31 28M36 98c4-13 22-19 33-42s21-22 32-13 15 21 19 34m-71 20c2-10 18-18 25-35s13-16 21-10 15 23 16 45M65 98c0-9 12-15 18-30s16 6 17 30"/>',
  '<path d="M80 98c-2-25-5-43-10-66m7 40 26-24M73 55 50 39m25 42L49 64m33 13 24-13M60 27c-25-1-22 18-9 20-24-4-30 14-12 20-18 0-15 16 8 16h70c17 0 16-13 5-17 16-8 9-20-10-22 14-13 0-22-15-17-7-17-30-16-37 0Z"/>'
];

function impactCard(preview, desktop = false, impact = null) {
  const symbols = ['home','phone','leaf','globe'];
  const desktopSymbols = ['home','bolt','leaf','globe'];
  const prefix = desktop ? 'desktop-' : '';
  return `<section class="impact-card" id="${prefix}my-impact" aria-labelledby="${prefix}impact-title">
    <header class="impact-heading"><span class="dashboard-panel-icon">${icon(desktop ? 'pie' : 'leaf')}</span><div>${desktop ? '<small>Account setup</small>' : ''}<h2 id="${prefix}impact-title">My Impact</h2></div></header>
    <div class="light-segmented" role="group" aria-label="Impact period"><button type="button" data-impact-tab="actual" aria-pressed="${!preview}">Actual</button><button type="button" data-impact-tab="lifetime" aria-pressed="${preview}">Lifetime</button></div>
    ${Object.entries(sampleImpact).map(([period, { energy, values }]) => `<div data-impact-panel="${period}"${(preview ? period === 'actual' : period === 'lifetime') ? ' hidden' : ''}>
      ${preview ? (desktop ? `<p class="desktop-impact-description">${period==='actual' ? 'Your investments have generated' : 'Over their lifetime, your projects are projected to generate'} <strong>${energy} MWh</strong> of clean energy. For perspective, that’s equal to:</p>` :
        `<div class="impact-intro"><strong>${energy}<small> MWh</small></strong><span>${period==='actual' ? 'Clean energy generated' : 'Projected lifetime generation'}</span></div>`) + `
      <div class="impact-metrics">${impactLabels.map((label,index) => `<article class="impact-tile">
        ${desktop ? `<svg class="desktop-impact-art" aria-hidden="true" viewBox="0 0 130 100" fill="none" stroke="currentColor" stroke-width=".75">${impactIllustrations[index]}</svg>` : ''}
        <div class="impact-glyph">${icon((desktop ? desktopSymbols : symbols)[index])}</div><strong>${values[index]}</strong><p>${label}</p></article>`).join('')}</div>` :
        impactPanel(impact?.[period], period)}
    </div>`).join('')}
    ${desktop && preview ? '<div class="desktop-impact-source"><small>Equivalencies source</small><a href="https://www.epa.gov/energy/greenhouse-gas-equivalencies-calculator">United States Environmental Protection Agency</a></div>' : ''}
  </section>`;
}

function impactPanel(data, period) {
  if (data?.energy == null) return '<p class="impact-intro">' +
    (period === 'actual' ? 'Attributed generation is unavailable until project readings and ownership records are available.' :
      'Lifetime projections are unavailable until project forecasts and ownership records are available.') + '</p>';
  const format = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 });
  const tiles = [['home', 'U.S. household-years of electricity', data.homes], ['leaf', 'Estimated metric tons of CO₂ avoided', data.carbon]];
  return `<div class="impact-intro"><strong>${format.format(data.energy)}<small> MWh</small></strong>
    <span>${period === 'actual' ? 'Measured generation attributed to you through ' + day(data.through) : 'Remaining lifetime estimate at current ownership'}</span></div>
    <div class="impact-metrics">${tiles.map(([symbol,label,value]) => `<article class="impact-tile"><div class="impact-glyph">${icon(symbol)}</div><strong>${value == null ? '—' : format.format(value)}</strong><p>${label}</p></article>`).join('')}</div>
    <p class="light-footnote">${data.projects} contributing ${data.projects === 1 ? 'project' : 'projects'}${data.gaps ? ' · ' + data.gaps + ' with missing data' : ''}.</p>`;
}

function portfolioGauge(holdings) {
  const values = holdings.map(holding => Math.max(0, Number(holding.value ?? 0n)));
  const total = values.reduce((sum, value) => sum + value, 0);
  const colors = ['#d3efbd','#c0dfc5','#a9bfb0','#084638'];
  let offset = 0;
  const arcs = values.map((value, index) => {
    const length = total ? value / total * 100 : 0;
    const start = offset;
    offset += length;
    return length > 5 ? `<path d="M20 98a80 80 0 0 1 160 0" pathLength="100" stroke="${colors[index % colors.length]}" stroke-dasharray="${length-5} 100" stroke-dashoffset="${-start-2.5}"/>` : '';
  }).join('');
  const track = '<path d="M20 98a80 80 0 0 1 160 0" class="desktop-gauge-track"/>';
  return `<svg viewBox="0 0 200 116" aria-hidden="true" fill="none" stroke-width="27" stroke-linecap="round">${track}${arcs}</svg>`;
}

function desktopWorkspace(paths, snapshot, preview, assetPortfolio, model, change) {
  const download = preview ? '/sample-account-activity.csv' : '/dashboard/activity.csv';
  const holdingRows = model.holdings.map((holding, index) => {
    const name = escape(holding.name);
    const group = referenceCatalog.portfolios.find(portfolio => portfolio.id === holding.id)?.group;
    const purchaseView = group === 'private' ? 'private' : 'renewable';
    const purchasePage = preview ? (purchaseView === 'private' ? '/dashboard-build-private.html' : '/dashboard-choose.html') : paths.build+'?view='+purchaseView;
    return `<article class="desktop-holding">
      <h3>${name}<button type="button" class="desktop-holding-details" data-dashboard-dialog="holding-${index}" aria-label="Details for ${name}">${icon('info')}</button></h3>
      <dl>${details('IRR', holding.irr == null ? '—' : rate.format(holding.irr))}
        ${details('Dividends', balanceMarkup(holding.dividends))}
        ${details('Market value', balanceMarkup(holding.value))}
        ${details('Adjusted principal', balanceMarkup(holding.adjusted_principal_cents == null ? null : BigInt(holding.adjusted_principal_cents)))}</dl>
      <button type="button" data-investor-panel="sell" data-portfolio="${name}">Sell</button>
      <a class="desktop-invest" href="${purchasePage}${group === 'archive' ? '' : '#offer-'+escape(holding.id)}">Add funds</a>
    </article>`;
  }).join('');
  const balances = snapshot.cash_balances || {};
  const scheduleRows = (snapshot.upcoming_investments || [])
    .filter(row => row.status === 'active' || preview && row.kind === 'dividend').slice(0,8);
  const upcoming = scheduleRows.map(row => {
    const title = escape(row.name || row.portfolio);
    const portfolio = referenceCatalog.portfolios.find(item => item.id === row.portfolio);
    const asset = portfolio?.image || 'brazil';
    const dividend = row.kind === 'dividend';
    const amount = balanceMarkup(row.amount == null ? null : BigInt(row.amount));
    const description = dividend ? `${title} is expected to pay out dividends.` :
      `Your monthly investment of ${amount} in ${title} will be placed.`;
    return `<li><div><time datetime="${escape(row.next)}">${day(row.next)}</time>
      <p>${description}</p></div>
      <div class="upcoming-emblems${dividend ? ' upcoming-dividend' : ''}" aria-hidden="true"><img src="/assets/index-${asset}.webp" alt=""><span>${icon(dividend ? 'cash' : 'bolt')}</span></div></li>`;
  }).join('');
  return `<div class="desktop-workspace">
    <section class="desktop-holdings" aria-labelledby="desktop-breakdown-title">
      <div class="desktop-breakdown">
        <h2 id="desktop-breakdown-title"><span>${icon('pie')}</span><div><small>Account setup</small>Portfolio Breakdown</div></h2>
        <div class="desktop-gauge">${portfolioGauge(model.holdings)}<div><small>Market value</small><strong>${balanceMarkup(model.value)}</strong>${change === null ? '' : `<span class="desktop-change${change < 0n ? ' negative' : ''}" aria-label="Market value change over 30 days">${change >= 0n ? '+' : ''}${balanceMarkup(change)}</span>`}</div></div>
        <div class="desktop-breakdown-actions"><a href="${download}" download>${icon('download')} Download account activity</a>${control('Portfolio settings','settings','data-investor-panel="settings"')}</div>
      </div>
      <div class="desktop-positions">
        ${holdingRows || '<p class="desktop-no-holdings">Your holdings will appear here after your first investment.</p>'}
        <div class="desktop-cash-balances">${[['Cash Balance','cash'],['Traditional IRA Cash Balance','ira_cash']].map(([name,key]) =>
          `<a href="${paths.wallet}${key==='ira_cash' ? '?account=ira' : ''}"><span>${name}</span><strong>${balanceMarkup(balances[key] == null ? null : BigInt(balances[key]))}</strong><i>${icon('cash')}</i></a>`).join('')}</div>
      </div>
    </section>
    <div class="desktop-impact-row">${impactCard(preview,true,measureSolarImpact(snapshot,snapshot.solarCatalog))}${renderAssets(paths,assetPortfolio,preview,true,snapshot.solarCatalog)}</div>
    <section class="desktop-upcoming"><h2><span>${icon('clock')}</span><div><small>Account setup</small>What’s next</div></h2>
      ${upcoming ? `<p class="desktop-upcoming-note">Dates are estimates and are subject to change.</p><ul>${upcoming}</ul>` :
        `<p>${snapshot.upcoming_investments == null ? 'Upcoming investments are unavailable.' : 'No monthly investments scheduled.'}</p>`}
      ${preview ? '' : `<a class="desktop-schedule-manage" href="${paths.recurring}">Manage monthly investments</a>`}
    </section>
  </div>`;
}

function desktopDashboardContact(preview) {
  const contact = preview ? 'https://gridacre.xyz/#contact' : '/#contact';
  return `<section class="desktop-dashboard-contact">
    <h2>Questions about Gridacre?<br>We would love to hear from you</h2>
    <a class="desktop-invest" href="${contact}">Contact us</a>
    <img src="/assets/gridacre-app-preview.webp" width="940" height="865" alt="" loading="lazy">
  </section>`;
}

export function desktopNavigation(paths, preview, screen) {
  const currentPage = name => screen === name ? ' aria-current="page"' : '';
  return `<nav class="desktop-dashboard-nav" aria-label="Investor navigation">
        <a class="desktop-nav-brand" aria-label="Gridacre home" href="/">${wordmark(true)}</a>
        <div class="desktop-nav-links">
          ${screen === 'home' ? '' : `<a href="${paths.home}">Dashboard home</a>`}
          <a href="${preview ? 'https://gridacre.xyz' : ''}/investments">Investments</a>
          <details><summary>Resources ${icon('chevron')}</summary><div>
            <a href="${paths.assets}"${currentPage('assets')}>Portfolio assets</a><a href="${paths.historical}"${currentPage('historical')}>Historical performance</a>
            <a href="${paths.calculator}"${currentPage('calculator')}>Returns calculator</a><a href="${preview ? 'https://gridacre.xyz' : ''}/faq">FAQ</a>
          </div></details>
          <a href="${preview ? 'https://gridacre.xyz' : ''}/ira">IRA</a>
          <a href="${preview ? 'https://gridacre.xyz' : ''}/about-us">About us</a>
        </div>
        <div class="desktop-dashboard-actions">
          <button type="button" class="desktop-feedback" data-investor-panel="feedback">Feedback</button>
          <button type="button" class="desktop-invest" data-investor-menu aria-haspopup="dialog" aria-controls="investor-menu">Dashboard ${icon('chevron')}</button>
          ${bellButton}${control('Settings','settings','data-investor-panel="settings"')}
        </div>
      </nav>`;
}

function home(paths, snapshot, preview, assetPortfolio, desktopAllowed, cryptoEnabled) {
  const { overview, dialogs, model, change } = investorPerformanceSections(snapshot, { preview, includeHoldings:false, desktopHome:desktopAllowed, cryptoEnabled });
  const desktopDialogs = desktopAllowed ? renderHoldingCards(model.holdings).dialogs : '';
  return `<main id="main" class="impact-main">
    <div class="performance-intro">
      ${desktopAllowed ? desktopNavigation(paths, preview, 'home') : ''}
      ${overview}
    </div>
    ${desktopAllowed ? desktopWorkspace(paths,snapshot,preview,assetPortfolio,model,change) : ''}
    <nav class="dashboard-quick-links" aria-label="Account shortcuts">
      <a href="${paths.wallet}">${icon('cash')} Wallet</a>
      <a href="${paths.portfolio}">${icon('chart')} Portfolio</a>
      <a href="${paths.recurring}">${icon('repeat')} Auto-Invest</a>
    </nav>
    ${renderAccountActivity(snapshot, { preview, historyHref:paths.activity ?? paths.dark + '#activity-history' })}
    <div class="dashboard-impact-link" id="my-impact">
      <a id="measured-production" href="${paths.impact}">${icon('leaf')} <span>My Impact and production</span> ${icon('chevron')}</a>
    </div>
  ${desktopAllowed ? desktopDashboardContact(preview) : ''}</main><div class="performance-sheets">${dialogs}${desktopDialogs}</div>`;
}

function impact(paths, preview, snapshot) {
  return logoBar(paths,true) + `<main id="main" class="impact-main">
    ${dashboardHeading('Impact and production', icon('leaf'))}
    <div class="impact-sections">${impactCard(preview, false, measureSolarImpact(snapshot, snapshot.solarCatalog))}${measuredProduction()}</div>
  </main>`;
}

function details(label, value) {
  return `<div><dt>${label}</dt><dd>${value}</dd></div>`;
}
function portfolio(paths, snapshot) {
  const model = measureAccount(snapshot);
  const holdings = renderHoldingCards(model.holdings, { summaryOnly: true });
  const shares = model.holdings.reduce((sum, holding) => sum + holding.shares, 0n);
  return `${logoBar(paths, true)}<main class="portfolio-overview" id="main">
    <section aria-labelledby="breakdown-title">
      ${dashboardHeading('Portfolio Breakdown', icon('pie'), 'breakdown-title')}
      <dl class="portfolio-overview-figures">
        ${details('Shares owned', formatShares(shares))}
        ${details('Market value', balanceMarkup(model.value))}
      </dl>
      ${holdings.positions ? `<div class="position-cards" role="group" aria-label="Holdings">${holdings.positions}</div>` : '<p class="portfolio-overview-empty">You have no current holdings.</p>'}
    </section>
  </main><div class="performance-sheets">${holdings.dialogs}</div>`;
}

function build(paths, preview, cash, index = false) {
  const allocations = index ? indexAllocation(core) : core;
  const estimates = preview || (index && allocations.every(item => item.range));
  const available = preview ? '100000' : cash;
  const max = available != null && BigInt(available) > 0n && BigInt(available) <= 1000000000000n
    ? amountString(BigInt(available),2) : '';
  return `${logoBar(paths)}<main id="main" class="core-screen${index ? ' index-builder' : ''}" data-core${index ? ' data-index-builder' : ''}${estimates ? ' data-core-estimates' : ''}>
    ${index ? `<header><p>Gridacre Index</p><h1>Diversify across<br><strong>four portfolios.</strong></h1></header>` : `<header>${dashboardHeading('Gridacre Core', icon('layers'))}<p>Diversify your portfolio across four core portfolios in a single investment.</p></header>`}
    <div class="core-dial" aria-label="Portfolio allocation">
      <svg viewBox="0 0 360 186" aria-hidden="true"><defs><pattern id="core-hatch" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(26)"><path d="M0 0v6" stroke="#d9ded8" stroke-width="2"/></pattern></defs>
        ${allocations.map(({ color }, index) => `<path class="arc-${color}" data-core-arc="${index}" d="M0 0"/><text class="arc-${color}" data-core-arc-label="${index}" text-anchor="middle"></text>`).join('')}
      </svg>
      <div class="core-estimate"><output data-core-estimate>${preview ? '10–12%' : '100%'}</output><span data-core-name>${preview ? 'Gridacre Core' : 'Allocated'}</span></div>
    </div>
    <section class="core-weights" aria-label="Portfolio allocations">${allocations.map(({ label,color,percent,range },index) => `<article class="core-weight ${color}" data-core-weight${estimates ? ` data-min="${range[0]}" data-max="${range[1]}"` : ''}>
      <img src="/assets/index-${color}.webp" alt="">
      <label for="core-weight-${index}"><output data-core-percent>${percent}%</output><span>${label}</span></label>
      <button type="button" class="core-lock" aria-label="Lock ${label} allocation" aria-pressed="false" data-core-lock>${glyph('lock')}</button>
      <input id="core-weight-${index}" type="range" min="0" max="100" step="0.1" value="${percent}" data-core-slider>
    </article>`).join('')}</section>
    <button class="light-cta" type="button" data-light-dialog="core-confirm">Build portfolio</button>
    ${preview ? '<p class="light-footnote">Sample allocation and estimated returns</p>' : ''}
  </main>${sheet('Your portfolio','core-confirm',`<dl class="core-review">${allocations.map(({label,percent},index) => `<div><dt>${label}</dt><dd data-core-review="${index}">${percent}%</dd></div>`).join('')}</dl>
  <form method="get" action="${preview ? '/dashboard-choose.html' : paths.build}" class="core-checkout">
    <input type="hidden" name="view" value="renewable">
    ${allocations.map(({percent},index) => `<input type="hidden" name="weight${index}" value="${percent}" data-core-checkout-weight>`).join('')}
    <label class="transaction-amount">Total to invest (USD)<span><b aria-hidden="true">$</b><input name="total" inputmode="decimal" type="number" min="0.01" max="${max || '10000000000'}" step="0.01" placeholder="0.00" required></span></label>
    ${max ? `<button type="button" class="account-balance-pill" data-core-use-balance="${max}">${accountEmblem()} Use available balance · ${money(BigInt(available))}</button>` : ''}
    <button type="submit" class="light-cta">Continue</button>
  </form>`)}
  ${index ? '' : `<nav class="core-other" aria-label="Other ways to invest">
    <a href="${preview ? '/dashboard-choose.html' : paths.build+'?view=renewable'}">Choose portfolios individually</a>
    <a href="${preview ? '/dashboard-build-private.html' : paths.build+'?view=private'}">Private markets</a>
  </nav>`}`;
}

function wallet(paths, balances, selected, preview, reconciliationNeeded, earningsEnabled) {
  const ira = selected === 'ira';
  const balance = balances.cash == null ? null : BigInt(balances.cash);
  return `${logoBar(paths, true)}<main class="light-wallet" id="main">
    <div class="wallet-switch" role="group" aria-label="Wallet account">
      <button type="button" data-wallet-picker>${ira ? accountMark(true) + ' Gridacre Traditional IRA' : accountMark() + ' Wallet'} <span aria-hidden="true">⌄</span></button>
    </div>
    ${[['cash','Available balance',balance],['ira','Traditional IRA',balances.ira_cash == null ? null : BigInt(balances.ira_cash)]].map(([id,label,value]) => `<section data-light-wallet-panel="${id}"${(id==='ira') !== ira ? ' hidden' : ''}>
      <div class="light-wallet-card ${id}">
        ${walletStep}<div class="wallet-card-heading">${wordmark(id === 'ira')}<span>Virtual card</span></div>
        <div class="wallet-card-owner">${accountMark(id === 'ira')} <span>${id === 'ira' ? 'Traditional IRA' : 'Individual Account'}</span></div>
        <dl><dt>${label}${id === 'cash' ? ' <span class="wallet-balance-info" aria-hidden="true">ⓘ</span>' : ''}</dt><dd>${balanceMarkup(value)}</dd></dl>
        <span class="wallet-card-watermark" aria-hidden="true"><img src="/assets/gridacre-mark.png" width="24" height="24" alt=""></span>
      </div>
      ${id === 'cash' ? `<div class="light-wallet-actions">
      ${earningsEnabled || preview ? `<a class="light-muted" href="${preview ? '/dashboard-withdraw.html' : '/dashboard/earnings?view=withdraw'}">Withdraw funds ${icon('cash')}</a>` : ''}
      <a class="light-cta" href="${paths.build}">Invest balance ${glyph('invest')}</a></div>
      <div class="wallet-deposit"><a href="${paths.deposits}">${glyph('add')} Deposit crypto</a></div>
      ${reconciliationNeeded ? '<p class="light-footnote" role="status">Your cash balance is being reconciled.</p>' : ''}
`
      : '<p class="light-footnote">IRA contributions and distributions are handled by the IRA custodian.</p>'}
    </section>`).join('')}
  </main>
  ${sheet('Choose an account','wallet-account-picker',`<div class="light-account-options"><button type="button" data-light-wallet="cash" aria-pressed="${!ira}">${accountMark()} <span>Wallet</span></button><button type="button" data-light-wallet="ira" aria-pressed="${ira}">${accountMark(true)} <span>Gridacre Traditional IRA</span></button></div>`)}`;
}

function dividends(paths, snapshot) {
  if (snapshot.dividendReinvestment) return `${logoBar(paths)}<main class="dividends-view dividend-settings-main" id="main">
    ${dividendReinvestmentPanel(snapshot.dividendReinvestment)}
  </main>`;
  const model = measureAccount(snapshot);
  return `${logoBar(paths,true)}<main class="dividends-view" id="main">
    <div class="dividend-icons">${accountMark()}<span>${glyph('stack')}</span></div>
    <h1 class="dividend-received">${dividendHeadline(snapshot, model.dividends)}</h1>
    <div class="dividend-tiles">${[['Automatically reinvested',model.reinvested],['Paid in cash',model.cashDividends]].map(([label,value]) => `<article><div class="impact-glyph">${glyph('bolt')}</div><strong>${balanceMarkup(value)}</strong><span>${label}</span></article>`).join('')}</div>
    ${snapshot.dividendReinvestmentAvailable ? `<a class="dividend-settings-entry" href="${dividendReinvestmentPath}"><span class="impact-glyph">${icon('repeat')}</span><strong class="dividend-count">Auto reinvest dividends</strong>${icon('chevron')}</a>` : ''}
    ${snapshot.manual_earnings ? `<p>Earnings payouts credited separately to your wallet: <strong>${balanceMarkup(model.earningsPaid)}</strong>. <a href="/dashboard/earnings">View earnings and withdrawals</a></p>` : ''}
    <p>Dividends are calculated from your portfolio’s project revenue after operating expenses and management fees. The dividend amount is shared among shareholders based on the number of shares held.</p>
    <p>If you reinvest dividends, the amount is used to purchase additional shares. Cash dividends are paid into your account.</p>
  </main>`;
}

const returnSample = [
  ['Nov 2023',2.6,5.6],['Dec 2023',3.9,5.9],['Jan 2024',3.4,6.8],
  ['Feb 2024',5.6,3.7],['Mar 2024',4.8,9],['Apr 2024',4.9,.2]
];
function historical(paths, snapshot, preview) {
  const irr = measureAccount(snapshot).irr;
  return `${logoBar(paths,true)}<main class="returns-screen" id="main">
    ${dashboardHeading('Historical Performance', icon('chart'))}
    <section class="return-history" aria-label="Overall statistics">
      <div class="return-label"><div class="impact-glyph">${glyph('chart')}</div><span>Overall statistics</span></div>
      <div class="return-head"><div><small>IRR</small><strong>${preview ? '9.4%' : irr === null ? '—' : rate.format(irr)}</strong></div>
        <div class="return-legend"><span>Dividend Yield</span><span>Appreciation</span></div></div>
      ${preview ? `<div class="return-averages"><span><b>3.2%</b> Avg. dividend yield</span><span><b>6.3%</b> Avg. appreciation</span></div>
      <div class="return-bars" aria-label="Sample historical returns">
        <svg viewBox="0 0 356 270" preserveAspectRatio="none" aria-hidden="true"><path d="M14 20H352M14 64H352M14 108H352M14 152H352M14 196H352M14 240H352"/></svg>
        ${returnSample.map(([month,yieldRate,appreciation]) => `<button type="button" data-return-bar data-month="${month}" data-yield="${yieldRate}%" data-appreciation="${appreciation}%" aria-label="${month}, dividend yield ${yieldRate} percent, appreciation ${appreciation} percent">
        <span class="return-bar-shape"><svg viewBox="0 0 42 230" role="presentation"><rect x="1" y="${230-(yieldRate+appreciation)*15}" width="40" height="${(yieldRate+appreciation)*15}" rx="9" fill="#9af35a"/><rect x="1" y="${230-yieldRate*15}" width="40" height="${yieldRate*15}" rx="9" fill="#07513d"/><text x="21" y="${223-yieldRate*15}" fill="#18301b">${appreciation}%</text><text x="21" y="219" fill="white">${yieldRate}%</text></svg></span><span>${month}</span></button>`).join('')}
        <output class="return-tooltip" data-return-tooltip aria-live="polite" hidden></output>
      </div><p class="light-footnote">Sample historical returns</p>` : '<p class="light-empty">Historical dividend yield and appreciation are unavailable for this account.</p>'}
    </section>
  </main>`;
}

function calculator(paths, monthlyRate = defaultMonthlyRate) {
  const annual = ((1 + monthlyRate) ** 12 - 1) * 100;
  return `<main class="returns-screen calculator-screen" id="main" data-return-calculator data-monthly-rate="${monthlyRate}">
    <header class="calculator-title"><a class="light-back" href="${paths.home}" aria-label="Dashboard home">‹</a><div class="light-logo-actions">${bellButton}${menuButton}</div>${dashboardHeading('Returns Calculator', icon('chart'))}<p>Investment profit estimation</p></header>
    <section class="return-calculator">
      <p>How much do you plan to invest?</p>
      <div class="light-segmented" role="group" aria-label="Contribution frequency"><button type="button" data-calculator-mode="once" aria-pressed="true">One-time</button><button type="button" data-calculator-mode="monthly" aria-pressed="false">Monthly</button></div>
      <label class="calculator-amount">Investment amount
        <span class="calculator-amount-field"><span class="calculator-amount-display" data-calculator-amount-display aria-hidden="true"><span class="money-symbol">$</span><span>10,000</span><span class="money-fraction">.00</span></span>
        <input type="text" value="10,000.00" data-calculator-amount inputmode="decimal" maxlength="13" autocomplete="off" spellcheck="false"></span></label>
      <div class="calculator-tiles"><article>${dashboardEmblem(icon('cash'))}<span>Principal</span><strong data-calculator-principal></strong></article><article>${dashboardEmblem(icon('chart'))}<span>Est. dividends</span><strong data-calculator-dividends></strong></article></div>
      <div class="calculator-graph"><svg class="calculator-chart" viewBox="0 0 340 224" tabindex="0" role="img" aria-label="Projected share value and dividend payout. Use arrow keys to inspect the chart.">
        <path d="M0 8H297M0 50H297M0 92H297M0 134H297M0 176H297M0 218H297" class="calculator-grid"/>
        <path data-calculator-share-fill/><path data-calculator-dividend-fill/>
        <path data-calculator-principal-line/><path data-calculator-dividend-line/>
        <line data-calculator-guide y1="7" y2="220"/><circle data-calculator-dot r="4"/>
        ${[8,50,92,134,176,218].map(y=>`<text x="305" y="${y+3}" data-calculator-axis></text>`).join('')}
      </svg><div class="calculator-plot-detail" aria-live="off"><small data-calculator-date></small><dl>
        ${[['Value of shares','value'],['Monthly dividend','monthly'],['Monthly dividend yield','yield'],['Total payout to date','paid'],['Total value','total']].map(([label,key])=>`<div><dt>${label}</dt><dd data-calculator-detail="${key}"></dd></div>`).join('')}
      </dl></div></div>
      <div class="return-legend calculator-legend"><span>Value of shares</span><span>Dividend payout</span></div>
      <label class="calculator-term"><span>Reinvestment period</span><output data-calculator-years-label>13 years</output><input type="range" min="1" max="30" value="13" data-calculator-years></label>
      <p class="light-footnote">Illustration based on ${(monthlyRate * 100).toFixed(2)}% monthly dividend yield (${annual.toFixed(2)}% annual equivalent with reinvestment).</p>
    </section>
  </main>`;
}

export function investorLightPage(snapshot, { screen = 'home', settings, page = 1, preview = false, phone = screen === 'home', selected, asset, depositBody = '', earningsBody = '', orderBody = '', recurringBody = '', iraBody = '', assetPortfolio, cryptoEnabled = preview } = {}) {
  const paths = dashboardPaths(preview, phone);
  const pages = {
    home: ['My Dashboard', () => home(paths,snapshot,preview,assetPortfolio,!preview || !phone,cryptoEnabled)],
    portfolio: ['Portfolio Performance', () => portfolio(paths,snapshot)],
    recurring: ['Recurring investments', () => logoBar(paths,true) + recurringBody],
    offerings: ['Investment offerings', () => build(paths,false,snapshot.cash_balances?.cash,true) + renderOpenPortfolios(settings,true)],
    build: ['Build Portfolio', () => orderBody ? logoBar(paths,true) + orderBody : build(paths,preview,snapshot.cash_balances?.cash)],
    assets: ['Portfolio Assets', () => logoBar(paths,true) + renderAssets(paths,assetPortfolio,preview,false,snapshot.solarCatalog)],
    project: ['Project Overview', () => renderProject(paths,asset,preview,bellButton + menuButton,snapshot.solarCatalog)],
    wallet: ['Gridacre Wallet', () => wallet(paths,snapshot.cash_balances ?? {},selected,preview,snapshot.cash_reconciliation_needed,snapshot.manual_earnings)],
    activity: ['Account activity', () => logoBar(paths,true) + `<main class="light-performance account-activity-page" id="main">
      ${snapshot.cash_reconciliation_needed ? '<p class="cash-message">Some wallet activity may be unavailable while your balance is being reconciled.</p>' : ''}
      ${renderAccountActivity(snapshot, { preview, page, expanded:true })}</main>`],
    earnings: ['Earnings and withdrawals', () => logoBar(paths,true) + earningsBody],
    iraTransfer: ['Move funds to your IRA', () => logoBar(paths,true) + iraBody],
    deposits: ['Crypto Deposit', () => logoBar(paths,true) + depositBody],
    dividends: [snapshot.dividendReinvestment ? 'Auto reinvest dividends' : 'Dividends', () => dividends(paths,snapshot)],
    impact: ['Impact and production', () => impact(paths,preview,snapshot)],
    historical: ['Historical Performance', () => historical(paths,snapshot,preview)],
    calculator: ['Returns Calculator', () => calculator(paths,snapshot.calculatorMonthlyRate)]
  };
  const [title, markup] = pages[screen];
  const activityRows = recentAccountActivity(snapshot, { limit: 3 }).rows;
  const sharedMenu = !preview && screen !== 'home';
  const dark = sharedMenu && (['offerings', 'portfolio', 'calculator', 'activity', 'earnings', 'recurring', 'deposits'].includes(screen) || screen === 'build' && Boolean(orderBody));
  const menuLinks = screenLinks(paths);
  if (preview || snapshot.manual_earnings) menuLinks.push(['Earnings and withdrawals', preview ? '/dashboard-earnings.html' : '/dashboard/earnings']);
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
  <meta name="robots" content="noindex,nofollow"><title>${title} | Gridacre</title>
  ${screen === 'dividends' && snapshot.dividendReinvestment ? '<script src="/dividend-preferences.js?v=1"></script>' : ''}
  <link rel="stylesheet" href="/support/chat.css"><script type="module" src="/support/chat.js?v=action-motion"></script><link rel="stylesheet" href="/investor-dashboard.css?v=checkout-scroll"><link rel="stylesheet" href="/investor-navigation.css"><link rel="stylesheet" href="/investor-light-dashboard.css?v=index">
  ${sharedMenu ? dashboardMenuAssets : dashboardMenuStyles}
  <script src="/investor-navigation.js" defer></script><script src="/investor-dashboard.js" defer></script><script type="module" src="/investor-light-dashboard.js?v=index"></script>
  ${screen === 'assets' || screen === 'home' && (!preview || !phone) ? '<script type="module" src="/globe.js"></script>' : ''}
  ${screen === 'deposits' ? '<script src="/investor-crypto.js?v=deposit-transfer" defer></script>' : ''}${!preview ? formFeedbackHead : ''}${moneyDisplayHead}${pageLoaderHead}</head>
  <body class="light-dashboard${preview && phone ? ' phone-light-preview' : ''}${screen === 'home' ? ' investor-home' : ' investor-subpage'}${sharedMenu ? ' shared-dashboard-menu' : ''}${dark ? ' dark-dashboard-subpage' : ''}">${pageLoader}<a class="skip" href="#main">Skip to content</a>
    <div class="light-page light-page-${screen}">${sharedMenu ? dashboardBrandBar() : screen !== 'home' && (!preview || !phone) ? `<div class="desktop-subpage-header">${desktopNavigation(paths, preview, screen)}</div>` : ''}${markup()}${investorFooter({ preview, home: paths.home })}</div>
    ${sharedMenu ? renderDashboardMenu({ features:snapshot.dashboardFeatures ?? { earnings:snapshot.manual_earnings }, activityRows, current:screen === 'earnings' ? '/dashboard/earnings' : paths[screen] }) : ''}
    ${investorOverlays({ preview, dashboard:paths.home, walletPage:paths.wallet, dashboardLinks:menuLinks, current:screen === 'earnings' ? '/dashboard/earnings' : paths[screen], activityRows, includeMenu:!sharedMenu })}
  </body></html>`;
}
