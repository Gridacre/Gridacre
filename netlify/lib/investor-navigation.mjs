import { pairedEmblem } from './investor-brand.mjs';

export const publicPreviewSite = 'https://gridacre.xyz';

const panelNames = {
  wallet: ['Gridacre Wallet', 'Cash and IRA cash balances appear on your dashboard when account records are available.'],
  settings: ['Settings', 'Contact Gridacre to update the details or preferences on your investor account.'],
  reinvest: ['Dividend Reinvestment', 'An eligible holding and an investment provider are required to enable dividend reinvestment.'],
  notifications: ['Notifications', 'Open account activity to see updates to your investments and wallet.'],
  documents: ['Documents', 'Download a CSV of your deposits, investments, sales, and dividends.'],
  add: ['Add Funds', 'Use crypto deposits to fund your regular Gridacre Wallet.'],
  sell: ['Sell', 'Share sales require a connected investment provider.'],
  contact: ['Contact Us', 'Visit the contact section on the Gridacre homepage.'],
  feedback: ['Feedback', 'Visit the contact section on the Gridacre homepage to share feedback.']
};
const paths = {
  menu: 'M5 7h14M5 12h14M5 17h14',
  bell: 'M18 9a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4',
  close: 'm6 6 12 12M18 6 6 18',
  chat: 'M7 3h12a2 2 0 0 1 2 2v10m-4 2H8l-5 4V7a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2Z',
  download: 'M7 17H6a4 4 0 0 1-.4-8A6 6 0 0 1 17 8a4.5 4.5 0 0 1 1 9h-1m-5-5v9m-3-3 3 3 3-3',
  settings: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8Zm7 .5 1.5-1.6-2.4-2.4-1.7 1-2-.8-.5-2.2h-3.5l-.4 2.2-2 .8-1.8-1-2.4 2.4 1.2 1.8-.8 2-2.2.4v3.5l2.2.5.8 2-1.2 1.7 2.4 2.4 1.8-1.1 2 .8.4 2.2h3.5l.5-2.2 2-.8 1.7 1.1 2.4-2.4-1.1-1.7.8-2 2.2-.5v-3.5l-2.2-.4Z',
  home: 'm3 10 9-7 9 7v10h-6v-6H9v6H3Z',
  repeat: 'M4 10V8a3 3 0 0 1 3-3h11m-3-3 3 3-3 3m5 6v2a3 3 0 0 1-3 3H6m3-3-3 3 3 3',
  document: 'M6 3h8l4 4v14H6Zm8 0v5h4M9 12h6m-6 4h6',
  chart: 'M4 20h16M7 16v-4m5 4V6m5 10V9',
  pie: 'M12 3v9l6.4 6.4A9 9 0 1 1 12 3Zm3 0a6 6 0 0 1 6 6h-6V3Z',
  clock: 'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Zm-9-5v5l3 2',
  info: 'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0ZM12 11v5m0-8h.01',
  globe: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Zm-9-9h18M12 3c-5 5-5 13 0 18m0-18c5 5 5 13 0 18',
  exit: 'M11 4H5v16h6m4-12 4 4-4 4m-5-4h9',
  bolt: 'm13 2-9 12h7l-1 8 10-12h-7l1-8',
  layers: 'm12 3 9 5-9 5-9-5 9-5Zm-9 9 9 5 9-5M3 16l9 5 9-5',
  archive: 'M4 9V5h16v4Zm2 0v10h12V9m-8 4h4',
  calendar: 'M4 6h16v15H4Zm0 4h16M8 3v5m8-5v5m-8 6h1m3 0h1m3 0h1m-8 3h1m3 0h1',
  leaf: 'M5 19C5 9 12 5 20 5c0 9-4 15-13 13m-3 3L15 10',
  arrowIn: 'm7 6 10 10m-8 0h8V8M4 20h16',
  arrowOut: 'M7 16 17 6m-8 0h8v8M4 20h16',
  phone: 'M7 3h10v18H7Zm4 15h2',
  chevron: 'm9 6 6 6-6 6',
  cash: 'M20 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2m-1-8h2v8h-2a4 4 0 1 1 0-8Zm0 4h.01'
};
export function icon(name) {
  return '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="' + paths[name] + '"/></svg>';
}
export const investorControls = `<div class="investor-controls">
<button type="button" class="investor-icon investor-bell" data-investor-panel="notifications" aria-haspopup="dialog" aria-controls="investor-panel" aria-label="Notifications">${icon('bell')}</button>
<button type="button" class="investor-icon" data-investor-menu aria-haspopup="dialog" aria-controls="investor-menu" aria-label="Open investor menu">${icon('menu')}</button></div>`;

export const investorChat = `<button type="button" class="investor-icon investor-chat" data-modal="contact" aria-label="Contact Gridacre">${icon('chat')}</button>`;

const publicLinks = [
  ['Investments', '/investments', 'layers'], ['Wealth', '/wealth', 'cash'],
  ['About Us', '/about-us', 'globe'], ['FAQ', '/faq', 'info'], ['Articles', '/articles', 'document'],
  ['Gridacre IRA', '/ira', 'clock'], ['Performance', '/performance', 'chart'], ['Liquidity', '/liquidity', 'repeat'],
  ['Impact', '/impact', 'leaf'], ['Reviews', '/reviews', 'chat'], ['Annual Reports', '/annual-report', 'archive'],
  ['Energy Infrastructure', '/energy-infrastructure-investing', 'bolt'], ['Private Markets', '/investing-in-private-markets', 'pie']
];
const panelIcons = {
  wallet: 'cash', settings: 'settings', reinvest: 'repeat', notifications: 'bell', documents: 'document',
  add: 'cash', sell: 'chart', contact: 'chat', feedback: 'chat'
};

function menuItem(label, symbol, href, panel, className = '') {
  const content = `<span class="investor-menu-icon">${icon(symbol)}</span><span>${label}</span>${icon('chevron')}`;
  return href ? `<a class="${className}" href="${href}"${className === 'investor-current' ? ' aria-current="page"' : ''}>${content}</a>` :
    `<button type="${panel ? 'button' : 'submit'}"${panel ? ` data-investor-panel="${panel}" aria-haspopup="dialog" aria-controls="investor-panel"` : ''}>${content}</button>`;
}

function menuGroup(label, entries) {
  return `<div class="investor-menu-group" role="group" aria-label="${label}"><p>${label}</p>${entries.join('')}</div>`;
}

export function investorOverlays({ preview = false, logo, dashboard = preview ? '/dashboard-preview.html' : '/dashboard', site = preview ? publicPreviewSite : '', home = '/', walletPage = preview ? '/dashboard-wallet.html' : '/dashboard/wallet', dashboardLinks = [], current, activityRows, includeMenu = true } = {}) {
  const logoSrc = logo || '/assets/gridacre-wordmark-light.webp';
  const cashActivity = (preview ? '/dashboard-portfolio.html' : '/dashboard/portfolio') + '#activity';
  const deposit = preview ? '/dashboard-deposits.html' : '/dashboard/deposits';
  const reinvest = preview ? '/mobile-reference-reinvestment.html' : '/account/dividend-reinvestment';
  const links = {
    wallet: [walletPage, 'View balances'],
    add: [deposit, 'Deposit crypto'],
    notifications: [cashActivity, 'View account activity'],
    documents: [preview ? '/sample-account-activity.csv' : '/dashboard/activity.csv', 'Download account activity', 'download'],
    reinvest: [reinvest, 'View dividend reinvestment'],
    settings: [preview ? '/dashboard-sessions.html' : '/investor/sessions', 'Manage signed-in devices'],
    contact: [site + '/#contact', 'Contact Gridacre'],
    feedback: [site + '/#contact', 'Contact Gridacre']
  };
  const panel = (name, label = panelNames[name][0]) => menuItem(label, panelIcons[name], null, name);
  const panels = Object.entries(panelNames).map(([name, [title, copy]]) => {
    const action = links[name];
    const message = name === 'notifications' && activityRows !== undefined
      ? (activityRows ? 'Recent account activity' : 'No account activity yet') : copy;
    const activity = name === 'notifications' && activityRows ? `<ul class="investor-alerts">${activityRows}</ul>` : '';
    return `<template data-investor-content="${name}">${pairedEmblem(icon(panelIcons[name]))}
      <h2 id="investor-panel-title">${title}</h2><p>${message}</p>${activity}${
        action ? `<a class="investor-panel-link" href="${action[0]}" ${action[2] || ''}>${action[2] ? icon('download') : ''}${action[1]}</a>` : ''
      }</template>`;
  }).join('');
  const wallet = `<a href="${walletPage}" class="investor-wallet-link"><span class="investor-menu-icon"><img src="/assets/gridacre-mark.png" width="24" height="24" alt=""></span><span><strong>Wallet</strong><small>Balances and transfers</small></span>${icon('chevron')}</a>`;
  const shortcuts = [
    menuItem('My Dashboard', 'home', dashboard, null, current === dashboard ? 'investor-current' : ''),
    panel('notifications'), menuItem('Auto-Invest', 'repeat', preview ? '/dashboard-recurring.html' : '/dashboard/recurring'),
    panel('reinvest', 'Reinvest Dividends'), menuItem('Crypto Deposit','cash',deposit), panel('documents'), menuItem('Identity verification','document',preview ? '/dashboard-identity.html' : '/dashboard/identity'), panel('settings')
  ];
  const linksByScreen = dashboardLinks.map(([label, href]) =>
    menuItem(label, /Asset/.test(label) ? 'globe' : 'chart', href, null, current === href ? 'investor-current' : ''));
  return `${includeMenu ? `<dialog class="investor-menu" id="investor-menu" aria-label="Investor navigation"><div class="investor-menu-head">
    <a href="${home}"><img src="${logoSrc}" alt="Gridacre"></a>
    <button type="button" class="investor-icon" data-investor-close aria-label="Close menu" autofocus>${icon('close')}</button></div>
    <nav class="investor-menu-scroll" aria-label="Investor links">
    ${wallet}${menuGroup('Account', shortcuts)}
    ${linksByScreen.length ? menuGroup('Portfolio', linksByScreen) : ''}
    ${menuGroup('Explore', publicLinks.map(([label, href, symbol]) => menuItem(label, symbol, site + href)))}
    ${menuGroup('Support', [panel('contact'), panel('feedback'),
      preview ? menuItem('Log Out','exit','/').replace('href="/"', 'href="/" data-preview-logout') : `<form action="/investor/logout" method="post">${menuItem('Log Out','exit')}</form>`])}
    </nav></dialog>` : ''}
    <dialog id="investor-panel" class="investor-panel" aria-labelledby="investor-panel-title">
    <button type="button" class="investor-icon investor-panel-close" data-investor-close aria-label="Close panel" autofocus>${icon('close')}</button>
    <div data-investor-panel-body></div></dialog>${panels}`;
}
