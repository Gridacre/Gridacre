import { measureAccount } from './investor-metrics.mjs';
import { accountTimeline } from './investor-timeline.mjs';
import { amountString, day, escape, money, periods, rate, sparkline } from './investor-dashboard-view.mjs';
import { icon, investorOverlays } from './investor-navigation.mjs';

const routeSlugs = {
  home: '', portfolio: '/portfolio', build: '/build', assets: '/assets', project: '/project',
  wallet: '/wallet', dividends: '/dividends', historical: '/historical', calculator: '/calculator', dark: '/performance'
};

export const lightInvestorRoutes = Object.fromEntries(Object.entries(routeSlugs).map(([name, slug]) => ['/dashboard' + slug, name]));

const previewPaths = {
  home: '/dashboard-phone.html', portfolio: '/dashboard-portfolio.html', build: '/dashboard-build.html',
  assets: '/dashboard-assets.html', project: '/dashboard-project.html', wallet: '/dashboard-wallet.html',
  dividends: '/dashboard-dividends.html', historical: '/dashboard-historical.html', calculator: '/dashboard-calculator.html', dark: '/dashboard-dark.html'
};

export function dashboardPaths(preview = false, phone = true) {
  return preview ? { ...previewPaths, home: phone ? previewPaths.home : '/dashboard-preview.html' } :
    Object.fromEntries(Object.entries(routeSlugs).map(([name, slug]) => [name, '/dashboard' + slug]));
}

const metricIcons = {
  bolt:'M13 2 4 14h7l-1 8 10-12h-7l1-8',
  chart:'M5 19V9m7 10V4m7 15v-6',
  bank:'M3 9h18L12 4 3 9Zm2 2v7m5-7v7m4-7v7m5-7v7M3 20h18',
  stack:'M4 6c0-2 16-2 16 0s-16 2-16 0Zm0 0v12c0 2 16 2 16 0V6M4 12c0 2 16 2 16 0',
  lock:'M7 10V7a5 5 0 0 1 10 0v3M5 10h14v11H5z'
};
function glyph(name) {
  return '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"><path d="' + metricIcons[name] + '"/></svg>';
}
function control(label, name, attrs) {
  return `<button type="button" class="light-icon" aria-label="${label}" ${attrs}>${icon(name)}</button>`;
}
const menuButton = control('Open investor menu', 'menu', 'data-investor-menu aria-controls="investor-menu"');
const closeButton = control('Close', 'close', 'data-investor-close');

function accountMark(ira = false) {
  return `<span class="light-account-mark${ira ? ' ira' : ''}" aria-hidden="true">${ira ? 'I' : 'G'}</span>`;
}
function logoBar(paths, back = false) {
  return `<header class="light-logo-bar">${back ? `<a class="light-back" href="${paths.home}" aria-label="Dashboard home">‹</a>` : ''}<a class="light-brand" href="${paths.home}"><img src="/assets/gridacre-wordmark-dark.webp" alt="Gridacre" width="112" height="32"></a>${menuButton}</header>`;
}
function sheet(title, id, body) {
  return `<dialog id="${id}" class="light-sheet" aria-labelledby="${id}-title"><div class="light-sheet-head"><h2 id="${id}-title">${title}</h2>${closeButton}</div>${body}</dialog>`;
}
function accountChoices(paths) {
  return sheet('Choose an account','light-account-sheet',`<div class="light-account-options">
    <button type="button" data-investor-close>${accountMark()}${accountMark(true)} <span>All accounts</span><b aria-hidden="true">✓</b></button>
    <a href="${paths.wallet}">${accountMark()} <span>Individual Account</span></a>
    <a href="${paths.wallet}?account=ira">${accountMark(true)} <span>Gridacre Traditional IRA</span></a>
  </div>`);
}
function screenLinks(paths) {
  return [['Portfolio Performance', paths.portfolio], ['Build Portfolio', paths.build], ['Portfolio Assets', paths.assets], ['Historical Performance', paths.historical], ['Returns Calculator', paths.calculator], ['Dark Performance Dashboard', paths.dark]];
}
function accountHeader(paths, snapshot, preview) {
  return `<header class="light-home-header">
    <button class="light-account-switch" type="button" data-light-dialog="light-account-sheet" aria-haspopup="dialog">${accountMark()}${accountMark(true)} All accounts <span aria-hidden="true">▾</span></button>
    <div class="light-welcome"><span class="light-profile" aria-hidden="true">${preview ? 'R' : 'G'}</span><div><h1>${preview ? 'Welcome, Richard' : 'Welcome back'}</h1><p>${preview ? 'Sample account' : 'Account summary as of ' + day(snapshot.as_of)}</p></div><div class="light-welcome-actions">${control('Notifications','bell','data-investor-panel="notifications"')}${menuButton}</div></div>
    <button class="light-more" type="button" data-light-dialog="light-more-sheet" aria-haspopup="dialog">More information <span aria-hidden="true">▾</span></button>
  </header>`;
}

const impactLabels = ['U.S. homes powered for 1 year', 'Smartphones charged', 'Tons of CO₂ avoided', 'Trees planted'];
const sampleImpact = {
  actual: { energy: '420', values: ['0.04','36k','0.30','5'] },
  lifetime: { energy: '3,092', values: ['0.28','267k','2.19','36'] }
};
function impactCard(preview) {
  return `<section class="impact-card" aria-labelledby="impact-title">
    <h2 id="impact-title">My Impact</h2>
    <div class="impact-intro" data-impact-copy="actual" hidden>${preview ? 'Your investments have generated ' + sampleImpact.actual.energy + ' MWh of clean energy. For perspective, that’s equal to:' : 'Actual impact is unavailable for this account.'}</div>
    <div class="impact-intro" data-impact-copy="lifetime">${preview ? 'Your investments with Gridacre will create ' + sampleImpact.lifetime.energy + ' MWh of clean energy over the course of your projects’ lifespans. For perspective, that’s equal to:' : 'Lifetime impact is unavailable for this account.'}</div>
    <div class="light-segmented" role="group" aria-label="Impact period"><button type="button" data-impact-tab="actual" aria-pressed="false">Actual</button><button type="button" data-impact-tab="lifetime" aria-pressed="true">Lifetime</button></div>
    ${Object.entries(sampleImpact).map(([period, { values }]) => `<div class="impact-metrics" data-impact-panel="${period}"${period === 'actual' ? ' hidden' : ''}>
      ${impactLabels.map((label,index) => `<article class="impact-tile"><div class="impact-glyph">${glyph('bolt')}</div><strong>${preview ? values[index] : '—'}</strong><p>${label}</p></article>`).join('')}
    </div>`).join('')}
  </section>`;
}
function home(paths, snapshot, preview) {
  const more = sheet('More information','light-more-sheet',`<div class="light-screen-links">${screenLinks(paths).map(([label, href]) => `<a href="${href}">${label}</a>`).join('')}<a href="${paths.dividends}">Dividends</a><a href="${paths.wallet}">Gridacre Wallet</a></div>`);
  return accountHeader(paths, snapshot, preview) + '<main id="main" class="impact-main">' + impactCard(preview) + '</main>' + accountChoices(paths) + more;
}

function details(label, value) {
  return `<div><dt>${label}</dt><dd>${value}</dd></div>`;
}
function portfolio(paths, snapshot, preview) {
  const model = measureAccount(snapshot);
  const names = new Map(snapshot.portfolios.map(portfolio => [portfolio.id, portfolio.name]));
  const timeline = accountTimeline(snapshot);
  const principal = model.holdings.length && model.holdings.every(holding => holding.adjusted_principal_cents != null)
    ? model.holdings.reduce((sum, holding) => sum + BigInt(holding.adjusted_principal_cents), 0n) : null;
  const shares = model.holdings.reduce((sum, holding) => sum + holding.shares, 0n);
  // A single share price is only meaningful for an individual holding.
  const price = model.holdings.length === 1 ? model.holdings[0].usd_micros : null;
  const chart = timeline.some(point => point.value !== null && point.value > 0n) ? `<div class="light-performance-plots">
    ${periods.map(([id, days]) => {
      const range = timeline.slice(-days - 1);
      const stride = Math.max(1, Math.floor(days / 90));
      const points = range.filter((_, i) => i % stride === 0 || i === range.length - 1);
      return `<div id="light-period-${id}" data-period-panel="${id}"${id === '7D' ? '' : ' hidden'}>${sparkline(points, 'light-' + id, names, preview && id === '7D', true)}</div>`;
    }).join('')}
    <div class="period-tabs" role="group" aria-label="Market value period">${periods.map(([id]) => `<button type="button" data-chart-period="${id}" aria-pressed="${id === '7D'}" aria-controls="light-period-${id}">${id}</button>`).join('')}</div>
    </div>` : '<p class="light-empty">Market value history will appear when share prices are available.</p>';
  return `${logoBar(paths, true)}<main class="light-performance" id="main">
    <section class="light-value-card" aria-labelledby="market-title">
      <h1 id="market-title">Market value</h1><strong class="light-value">${money(model.value)}</strong>
      <div class="light-chart-legend"><span>Market value</span><span>Dividends Paid</span></div>${chart}
    </section>
    <div class="light-metric-row">
      <article><span>Adjusted principal</span>${glyph('bank')}<strong>${money(principal)}</strong></article>
      <a href="${paths.dividends}"><span>Dividends</span>${glyph('stack')}<strong>${money(model.dividends)}</strong></a>
      <article><span>IRR</span>${glyph('chart')}<strong>${model.irr === null ? '—' : rate.format(model.irr)}</strong></article>
    </div>
    <section class="light-breakdown">
      <div class="light-breakdown-header"><div><h2>Portfolio Breakdown</h2><p>Total overview</p></div>${control('Account settings','settings','data-investor-panel="settings"')}</div>
      <dl>${details('Shares owned', amountString(shares, 6))}${details('Current share price', price == null ? '—' : '$' + amountString(BigInt(price), 6))}${details('Market value', money(model.value))}</dl>
    </section>
    <details class="light-activity" id="activity"><summary>Account activity</summary><a href="${preview ? '/sample-account-activity.csv' : '/dashboard/activity.csv'}" download>Download account activity</a></details>
  </main>`;
}

const core = [
  { label:'Solar in the USA', color:'us', percent:34, range:[7,9] },
  { label:'Solarize South Africa', color:'africa', percent:33, range:[9,11] },
  { label:'Community Solar in Brazil', color:'brazil', percent:33, range:[14,16] }
];
function build(paths, preview) {
  return `${logoBar(paths)}<main id="main" class="core-screen" data-core>
    <header><h1>Gridacre Core</h1><p>Diversify your portfolio across our three core markets to minimize risk and maximize return.</p></header>
    <div class="core-dial" aria-label="Portfolio allocation">
      <svg viewBox="0 0 360 186" aria-hidden="true"><defs><pattern id="core-hatch" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(26)"><path d="M0 0v6" stroke="#d9ded8" stroke-width="2"/></pattern></defs>
        ${core.map(({ color }, index) => `<path class="arc-${color}" data-core-arc="${index}" d="M0 0"/><text class="arc-${color}" data-core-arc-label="${index}" text-anchor="middle"></text>`).join('')}
      </svg>
      <div class="core-estimate"><output data-core-estimate>10–12%</output><span data-core-name>Gridacre Core</span></div>
    </div>
    <section class="core-weights" aria-label="Portfolio allocations">${core.map(({ label,color,percent,range },index) => `<article class="core-weight ${color}" data-core-weight data-min="${range[0]}" data-max="${range[1]}">
      <img src="/assets/index-${color}.webp" alt="">
      <label for="core-weight-${index}"><output data-core-percent>${percent}%</output><span>${label}</span></label>
      <button type="button" class="core-lock" aria-label="Lock ${label} allocation" aria-pressed="false" data-core-lock>${glyph('lock')}</button>
      <input id="core-weight-${index}" type="range" min="0" max="100" value="${percent}" data-core-slider>
    </article>`).join('')}</section>
    <button class="light-cta" type="button" data-light-dialog="core-confirm">Build portfolio</button>
    ${preview ? '<p class="light-footnote">Sample allocation and estimated returns</p>' : '<p class="light-footnote">Illustrative estimates from the original design</p>'}
  </main>${sheet('Your portfolio','core-confirm',`<dl class="core-review">${core.map(({label},index) => `<div><dt>${label}</dt><dd data-core-review="${index}"></dd></div>`).join('')}</dl><p>Investment orders require a connected investment provider.</p>`) }`;
}

const projects = [
  { id:'lulekani', name:'Spar Markets – Lulekani', region:'Solarize South Africa', image:'lulekani', latitude:-23.88, longitude:31.12, status:'Cash flowing', size:'25 kW' },
  { id:'bosmansdam', name:'Bosmansdam High School', region:'Solarize South Africa', image:'index-africa', latitude:-33.86, longitude:18.55, status:'Construction', size:'78 kW' },
  { id:'brazil', name:'Community Solar in Brazil', region:'Community solar', image:'index-brazil', latitude:-19.37, longitude:-44.18, status:'Portfolio', size:null },
  { id:'nhimbe', name:'Nhimbe Fresh', region:'Solarize Africa', image:'nhimbe', latitude:-18.52, longitude:32.10, status:'Cash flowing', size:'500 kW' },
  { id:'usa', name:'Solar in the USA', region:'Solar infrastructure', image:'index-us', latitude:37.87, longitude:-97.12, status:'Portfolio', size:null }
];

function assets(paths, preview) {
  return `${logoBar(paths, true)}<main class="asset-screen" id="main">
    <h1>Portfolio Assets</h1>
    <section class="asset-map">
      <div><canvas data-project-globe data-lime-pins data-center-longitude="-56" data-center-latitude="8" data-auto-rotate aria-label="Globe of portfolio projects"></canvas></div>
      <div class="asset-list">${projects.map(project => `<article class="asset-card">
        <button type="button" data-longitude="${project.longitude}" data-latitude="${project.latitude}" data-project="${project.name}" data-project-name="${project.name}" aria-label="Locate ${project.name} on globe"><img src="/assets/${project.image}.webp" alt=""></button>
        <span>${project.region}</span><a href="${preview ? '/dashboard-project-' + project.id + '.html' : paths.project + '?asset=' + project.id}">${project.name}</a><b class="${project.status === 'Construction' ? 'construction' : ''}">${project.status}</b>${project.size ? `<strong>${project.size}</strong>` : ''}
      </article>`).join('')}</div>
      <p class="sr-only" data-map-selection role="status"></p>
    </section>
  </main>`;
}
const generation = [470, 580, 537, 639, 775, 646, 510];
function projectPage(paths, key, preview) {
  const project = projects.find(item => item.id === key) ?? projects[2];
  const nhimbe = project.id === 'nhimbe';
  return `<main class="project-screen" id="main">
    <div class="project-photo"><img src="/assets/${project.image}.webp" alt=""><a href="${paths.assets}" aria-label="Back to portfolio assets">‹</a><header><h1>${project.name}</h1><p>${project.region}</p></header></div>
    <section class="project-sheet">
      <div class="light-segmented" role="group" aria-label="Project details">${[['photos','Photo gallery'],['stats','Project Stats'],['generation','Generation']].map(([id,label]) => `<button type="button" data-project-tab="${id}" aria-pressed="${id === 'stats'}">${label}</button>`).join('')}</div>
      <div data-project-panel="photos" hidden><img class="project-gallery" src="/assets/${project.image}.webp" alt="${project.name}"></div>
      <div data-project-panel="stats"><div class="project-heading"><h2>Project Overview</h2><span>${project.status}</span></div>
        ${nhimbe ? '<p>Nhimbe Fresh is a 500 kW rooftop solar installation in Marondera, Zimbabwe.</p>' : ''}
        <dl>${details('System size', project.size || '—')}${nhimbe ? details('Est. Year 1 Production','826 MWh') + details('Total Project Cost','$1.20m') + details('Operational Date','December 2021') : ''}</dl>
      </div>
      <div data-project-panel="generation" hidden><h2>Weekly Generation</h2>${preview && nhimbe ? `<svg class="generation-bars" role="img" aria-label="Sample weekly solar generation, Monday through Sunday" viewBox="0 0 350 220">
        ${generation.map((value, index) => `<rect x="${18+index*47}" y="${166-value/5.3}" width="18" height="${value/5.3}" rx="5"/><text x="${27+index*47}" y="190" text-anchor="middle">${['Mon','Tue','Wed','Thu','Fri','Sat','Sun'][index]}</text>`).join('')}</svg>` : '<p>Weekly generation data is unavailable.</p>'}</div>
    </section>
  </main>`;
}

const transferBanks = [['td','TD Personal Banking','2277'],['boa','Bank of America','4449']];
const bankMark = id => `<span class="bank-mark ${id}" aria-hidden="true">${id === 'td' ? 'TD' : '◆'}</span>`;
function cashAmount(cents) {
  const value = money(cents);
  return value === '—' ? value : `<span class="wallet-dollar">$</span>${value.slice(1,-3)}<span class="wallet-decimals">${value.slice(-3)}</span>`;
}
function transferDialogs(paths, balance, preview) {
  const source = preview ? transferBanks[0] : null;
  const year = new Date().getUTCFullYear();
  return `<dialog class="wallet-flow light-sheet" id="wallet-flow" aria-labelledby="wallet-flow-title" data-wallet-transfer data-preview="${preview}" data-balance="${balance ?? ''}">
    <div class="wallet-flow-bar">${logoBar(paths,true)}<button type="button" class="wallet-flow-close light-icon" aria-label="Close transfer" data-investor-close>${icon('close')}</button></div>
    <div class="wallet-flow-step" data-transfer-step="amount">
      <div class="transfer-layout"><h1 id="wallet-flow-title" data-transfer-title></h1>
      <div class="transfer-amount-card">
        <label class="transfer-amount-label" for="transfer-amount">Enter an amount</label>
        <div class="transfer-amount-input"><span aria-hidden="true">$</span><input id="transfer-amount" type="text" inputmode="decimal" data-transfer-amount autocomplete="off" placeholder="0.00"></div>
        <div class="transfer-balance" data-transfer-balance>${accountMark()} Balance: ${money(balance)}</div>
        <button class="transfer-bank" type="button" data-choose-bank>
          <span class="transfer-bank-content" data-bank-current>${source ? bankMark(source[0]) + '<span>' + source[1] + '<small>•••• ' + source[2] + '</small></span>' : 'Choose funding source'}</span><span aria-hidden="true">⌄</span>
        </button>
        <button class="transfer-year" type="button" data-choose-year hidden>Choose contribution year <span aria-hidden="true">+</span></button>
        <p class="transfer-error" aria-live="polite" data-transfer-error></p>
      </div>
      </div><div class="transfer-actions"><button class="light-muted" type="button" data-investor-close>Back</button><button class="light-cta" type="button" data-transfer-review>Next</button></div>
    </div>
    <div class="wallet-flow-step" data-transfer-step="review" hidden>
      <h2>Review transfer</h2>
      <dl class="transfer-summary"><div><dt>Amount</dt><dd data-review-amount></dd></div><div><dt>Bank</dt><dd data-review-bank></dd></div><div data-review-year-row hidden><dt>Contribution year</dt><dd data-review-year></dd></div></dl>
      <p class="transfer-error" aria-live="polite" data-review-error></p>
      <div class="transfer-actions"><button class="light-muted" type="button" data-transfer-back>Back</button><button class="light-cta" type="button" data-transfer-confirm>Confirm</button></div>
    </div>
  </dialog>
  <dialog class="light-sheet transfer-picker" id="transfer-bank-picker" aria-labelledby="transfer-bank-title">
    <h2 id="transfer-bank-title">Choose a bank</h2>
    ${preview ? `<div class="bank-list">${transferBanks.map(([id,label,last]) => `<button type="button" class="transfer-bank" data-bank-option="${id}" data-bank-name="${label}">
      <span class="transfer-bank-content">${bankMark(id)}<span>${label}<small>•••• ${last}</small></span></span><span class="bank-check" aria-hidden="true">✓</span>
    </button>`).join('')}</div>` : '<p>Link a bank account through your payment provider to continue.</p><button class="light-muted" type="button" data-investor-close>Back</button>'}
  </dialog>
  <dialog class="light-sheet transfer-picker" id="transfer-year-picker" aria-labelledby="transfer-year-title">
    <h2 id="transfer-year-title">Choose contribution year</h2>
    <div class="transfer-year-list">${[year,year-1].map(option => `<button type="button" data-year-option="${option}" aria-pressed="${option === year}">${option}</button>`).join('')}</div>
    <button class="light-cta" type="button" data-year-confirm>Selected ✓</button>
  </dialog>
  ${preview ? `<dialog class="light-sheet transfer-completed" data-transfer-completed aria-labelledby="transfer-completed-title">
    <div class="transfer-success-icons">${accountMark()}<span>✓</span></div>
    <h2 id="transfer-completed-title">Transfer completed!</h2>
    <p>Demo transfer of <strong data-completed-amount></strong> successfully initiated. The reference shows a processing time of 2–4 business days.</p>
    <button class="light-cta" type="button" data-investor-close>Thanks, I’ll be waiting</button>
  </dialog>` : ''}`;
}
function wallet(paths, balances, selected, preview) {
  const ira = selected === 'ira';
  const balance = balances.cash == null ? null : BigInt(balances.cash);
  return `${logoBar(paths, true)}<main class="light-wallet" id="main">
    <div class="wallet-switch" role="group" aria-label="Wallet account">
      <button type="button" data-wallet-picker>${ira ? accountMark(true) + ' Gridacre Traditional IRA' : accountMark() + ' Gridacre Wallet'} <span aria-hidden="true">⌄</span></button>
    </div>
    ${[['cash','Gridacre balance',balance],['ira','Gridacre Traditional IRA',balances.ira_cash == null ? null : BigInt(balances.ira_cash)]].map(([id,label,value]) => `<section data-light-wallet-panel="${id}"${(id==='ira') !== ira ? ' hidden' : ''}>
      <div class="light-wallet-card ${id}"><div class="wallet-card-heading"><b>Gridacre</b><span>Virtual card</span></div>
        <div class="wallet-card-owner">${accountMark(id === 'ira')} <span>${preview ? 'Tyler Hurlburt' : id === 'ira' ? 'Traditional IRA' : 'Individual Account'}</span></div>
        <dl><dt>${label}</dt><dd>${cashAmount(value)}</dd></dl><span class="wallet-card-symbol" aria-hidden="true">⇄</span>
      </div>
      <div class="light-wallet-actions">${id === 'cash'
        ? `<button class="light-muted" type="button" data-start-transfer="withdraw">Withdraw funds ${icon('cash')}</button><a class="light-cta" href="${paths.build}">Invest balance <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="m5 16 5-5 3 3 6-7M14 7h5v5"/></svg></a>`
        : '<button class="light-cta" type="button" data-start-transfer="deposit">Add Funds <span aria-hidden="true">+</span></button>'}</div>
      <p class="light-footnote">${id === 'cash' ? 'Cash available for new investments or withdrawal' : 'Estimated cash available for new investment'}</p>
    </section>`).join('')}
  </main>
  ${sheet('Choose an account','wallet-account-picker',`<div class="light-account-options"><button type="button" data-light-wallet="cash" aria-pressed="${!ira}">${accountMark()} <span>Gridacre Wallet</span></button><button type="button" data-light-wallet="ira" aria-pressed="${ira}">${accountMark(true)} <span>Gridacre Traditional IRA</span></button></div>`)}
  ${transferDialogs(paths,balance,preview)}`;
}

function dividends(paths, snapshot) {
  const model = measureAccount(snapshot);
  const count = snapshot.activity.filter(event => event.kind === 'dividend' || event.kind === 'reinvestment').length;
  return `<main class="dividends-view" id="main">
    <div class="dividend-close"><a href="${paths.portfolio}">Close ×</a></div>
    <div class="dividend-icons">${accountMark()}<span>${glyph('stack')}</span></div>
    <h1>You have received ${count} ${count === 1 ? 'dividend' : 'dividends'} totalling <em>${money(model.dividends)}</em></h1>
    <div class="dividend-tiles">${[['Automatically reinvested',model.reinvested],['Paid in cash',model.cashDividends]].map(([label,value]) => `<article><div class="impact-glyph">${glyph('bolt')}</div><strong>${money(value)}</strong><span>${label}</span></article>`).join('')}</div>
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
    <h1>Historical Performance</h1>
    <section class="return-history" aria-label="Overall statistics">
      <div class="return-label"><div class="impact-glyph">${glyph('chart')}</div><span>Overall statistics</span></div>
      <div class="return-head"><div><small>IRR</small><strong>${preview ? '9.4%' : irr === null ? '—' : rate.format(irr)}</strong></div>
        <div class="return-legend"><span>Dividend Yield</span><span>Appreciation</span></div></div>
      ${preview ? `<div class="return-averages"><span><b>3.2%</b> Avg. dividend yield</span><span><b>6.3%</b> Avg. appreciation</span></div>
      <div class="return-bars" aria-label="Sample historical returns">
        <svg viewBox="0 0 356 270" aria-hidden="true"><path d="M14 20H352M14 64H352M14 108H352M14 152H352M14 196H352M14 240H352"/></svg>
        ${returnSample.map(([month,yieldRate,appreciation]) => `<button type="button" data-return-bar data-month="${month}" data-yield="${yieldRate}%" data-appreciation="${appreciation}%" aria-label="${month}, dividend yield ${yieldRate} percent, appreciation ${appreciation} percent">
        <span class="return-bar-shape"><svg viewBox="0 0 42 230" role="presentation"><rect x="1" y="${230-(yieldRate+appreciation)*15}" width="40" height="${(yieldRate+appreciation)*15}" rx="9" fill="#9af35a"/><rect x="1" y="${230-yieldRate*15}" width="40" height="${yieldRate*15}" rx="9" fill="#07513d"/><text x="21" y="${223-yieldRate*15}" fill="#18301b">${appreciation}%</text><text x="21" y="219" fill="white">${yieldRate}%</text></svg></span><span>${month}</span></button>`).join('')}
        <output class="return-tooltip" data-return-tooltip hidden></output>
      </div><p class="light-footnote">Sample historical returns</p>` : '<p class="light-empty">Historical dividend yield and appreciation are unavailable for this account.</p>'}
    </section>
  </main>`;
}

function calculator(paths) {
  return `${logoBar(paths,true)}<main class="returns-screen" id="main" data-return-calculator>
    <h1>Returns Calculator</h1>
    <section class="return-calculator">
      <p>How much do you plan to invest?</p>
      <div class="light-segmented" role="group" aria-label="Contribution frequency"><button type="button" data-calculator-mode="once" aria-pressed="true">One-time</button><button type="button" data-calculator-mode="monthly" aria-pressed="false">Monthly</button></div>
      <label class="calculator-amount">Investment amount <span>$<input type="number" min="0" max="1000000" step="1" value="10000" data-calculator-amount inputmode="decimal"></span></label>
      <div class="calculator-tiles"><article><span>Principal</span><strong data-calculator-principal></strong></article><article><span>Est. dividends</span><strong data-calculator-dividends></strong></article></div>
      <svg class="calculator-chart" viewBox="0 0 350 140" role="img" aria-label="Illustrative principal and estimated dividend growth"><path d="M0 38H350M0 75H350M0 112H350"/><path data-calculator-principal-line d="M0 0"/><path data-calculator-dividend-line d="M0 0"/></svg>
      <label class="calculator-term"><span>Reinvestment period</span><output data-calculator-years-label>13 years</output><input type="range" min="1" max="30" value="13" data-calculator-years></label>
      <p class="light-footnote">Illustration based on 10.64% annual returns with reinvestment.</p>
    </section>
  </main>`;
}

export function investorLightPage(snapshot, { screen = 'home', preview = false, phone = true, selected, asset } = {}) {
  const paths = dashboardPaths(preview, phone);
  const pages = {
    home: ['My Dashboard', () => home(paths,snapshot,preview)],
    portfolio: ['Portfolio Performance', () => portfolio(paths,snapshot,preview)],
    build: ['Gridacre Core', () => build(paths,preview)],
    assets: ['Portfolio Assets', () => assets(paths,preview)],
    project: ['Project Overview', () => projectPage(paths,asset,preview)],
    wallet: ['Gridacre Wallet', () => wallet(paths,snapshot.cash_balances ?? {},selected,preview)],
    dividends: ['Dividends', () => dividends(paths,snapshot)],
    historical: ['Historical Performance', () => historical(paths,snapshot,preview)],
    calculator: ['Returns Calculator', () => calculator(paths)]
  };
  const [title, markup] = pages[screen];
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
  <meta name="robots" content="noindex,nofollow"><title>${title} | Gridacre</title>
  <link rel="stylesheet" href="/investor-dashboard.css"><link rel="stylesheet" href="/investor-navigation.css"><link rel="stylesheet" href="/investor-light-dashboard.css">
  <script src="/investor-navigation.js" defer></script><script src="/investor-dashboard.js" defer></script><script type="module" src="/investor-light-dashboard.js"></script>
  ${screen === 'assets' ? '<script type="module" src="/globe.js"></script>' : ''}
  ${screen === 'wallet' ? '<script src="/investor-transfers.js" defer></script>' : ''}</head>
  <body class="light-dashboard${preview && phone ? ' phone-light-preview' : ''}"><a class="skip" href="#main">Skip to content</a>
    <div class="light-page light-page-${screen}">${markup()}</div>
    ${investorOverlays({ preview, dashboard:paths.home, walletPage:paths.wallet, dashboardLinks:screenLinks(paths) })}
  </body></html>`;
}
