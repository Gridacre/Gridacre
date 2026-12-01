const panelNames = {
  wallet: ['Gridacre Wallet', 'Cash and IRA cash balances appear on your dashboard when account records are available.'],
  settings: ['Settings', 'Contact Gridacre to update the details or preferences on your investor account.'],
  auto: ['Schedule Auto-Invest', 'A linked bank account and an investment provider are required to schedule recurring investments.'],
  reinvest: ['Dividend Reinvestment', 'An eligible holding and an investment provider are required to enable dividend reinvestment.'],
  notifications: ['Notifications', 'Account notifications will appear here when an investor notification feed is connected.'],
  transfers: ['Bank Transfers', 'Bank transfers require a connected payment provider.'],
  documents: ['Documents', 'Your account activity is available to download from the dashboard. Other investor documents require a connected document source.'],
  taxes: ['Tax Center', 'Tax documents will appear when a tax document source is connected.'],
  add: ['Add Funds', 'Funding requires a connected bank and investment provider.'],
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
  cash: 'M20 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2m-1-8h2v8h-2a4 4 0 1 1 0-8Zm0 4h.01'
};
export function icon(name) {
  return '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="' + paths[name] + '"/></svg>';
}
export const investorControls = `<div class="investor-controls">
<button type="button" class="investor-icon investor-bell" data-investor-panel="notifications" aria-label="Notifications">${icon('bell')}</button>
<button type="button" class="investor-icon" data-investor-menu aria-haspopup="dialog" aria-controls="investor-menu" aria-label="Open investor menu">${icon('menu')}</button></div>`;

export const investorChat = `<button type="button" class="investor-icon investor-chat" data-modal="contact" aria-label="Contact Gridacre">${icon('chat')}</button>`;

const publicLinks = [
  ['Investments', '/investments'], ['Wealth', '/wealth'], ['About Us', '/about-us'], ['FAQ', '/faq'],
  ['Articles', '/articles'], ['Gridacre IRA', '/ira'], ['Performance', '/performance'], ['Liquidity', '/liquidity'],
  ['Impact', '/impact'], ['Reviews', '/reviews'], ['Annual Reports', '/annual-report'], ['Quarterly Webinars', '/quarterly-webinars'],
  ['Energy Infrastructure', '/energy-infrastructure-investing'], ['Private Markets', '/investing-in-private-markets'], ['Films', '/films']
];
const button = (name, label = panelNames[name][0]) => `<button type="button" data-investor-panel="${name}">${label}</button>`;

export function investorOverlays({ preview = false, logo, dashboard = preview ? '/dashboard-preview.html' : '/dashboard', site = preview ? 'https://gridacre.kingeck-7858.chatgpt.site' : '', home = preview ? '/mobile-reference.html' : '/', walletPage, dashboardLinks = [] } = {}) {
  const logoSrc = logo || (preview ? '/dashboard-wordmark.webp' : '/assets/gridacre-wordmark-light.webp');
  const activity = dashboard + '#activity';
  const links = {
    wallet: [walletPage || dashboard + '#cash-balances', 'View balances'],
    documents: [activity, 'View account activity'],
    contact: [site + '/#contact', 'Contact Gridacre'],
    feedback: [site + '/#contact', 'Contact Gridacre']
  };
  const panelCopy = (name, copy) => {
    if (name === 'notifications') return '<p>' + (preview ? 'No new notifications' : copy) + '</p>';
    if (name === 'auto') return '<p>Reach your financial goals over time with monthly recurring investments.</p>' +
      '<p class="investor-warning"><span aria-hidden="true">⚠</span><span>' +
      (preview ? 'You must <strong>link a bank account</strong> before scheduling investments.' : copy) + '</span></p>';
    if (name === 'reinvest') return '<p class="investor-info">' +
      (preview ? 'You must make an investment before enabling dividend reinvestment.' : copy) + '</p>';
    return '<p>' + copy + '</p>';
  };
  const panels = Object.entries(panelNames).map(([name, [title, copy]]) =>
    `<template data-investor-content="${name}"><h2 id="investor-panel-title">${title}</h2>${panelCopy(name, copy)}${
      links[name] ? `<a class="investor-panel-link" href="${links[name][0]}">${links[name][1]}</a>` : ''
    }</template>`).join('');
  return `<dialog class="investor-menu" id="investor-menu" aria-label="Investor navigation"><div class="investor-menu-head">
<a href="${home}"><img src="${logoSrc}" alt="Gridacre"></a>
<button type="button" class="investor-icon" data-investor-close aria-label="Close menu">${icon('menu')}</button></div>
<nav class="investor-menu-scroll" aria-label="Investor links">
<div class="investor-menu-group investor-menu-wallet">${walletPage ? `<a href="${walletPage}">Gridacre Wallet</a>` : button('wallet')}</div>
<div class="investor-menu-group"><a href="${dashboard}" class="investor-home-link">My Dashboard</a>${button('settings')}${button('auto','Auto-Invest')}${preview ? '<a href="/mobile-reference-reinvestment.html">Reinvest Dividends</a>' : '<a href="/account/dividend-reinvestment">Reinvest Dividends</a>'}
<a href="${site}/referral-program">Get $50</a>${button('notifications')}${walletPage ? `<a href="${walletPage}?transfer=withdraw">Bank Transfers</a>` : button('transfers')}${button('documents')}${button('taxes')}</div>
${dashboardLinks.length ? `<div class="investor-menu-group">${dashboardLinks.map(([label, href]) => `<a href="${href}">${label}</a>`).join('')}</div>` : ''}
<div class="investor-menu-group">${publicLinks.map(([label, href]) => `<a href="${site}${href}">${label}</a>`).join('')}</div>
<div class="investor-menu-group">${button('contact')}${button('feedback')}</div>
<div class="investor-menu-group">${preview ? '<a href="/">Log Out</a>' : '<form action="/investor/logout" method="post"><button type="submit">Log Out</button></form>'}</div></nav>
</dialog><dialog id="investor-panel" class="investor-panel" aria-labelledby="investor-panel-title">
<button type="button" class="investor-icon investor-panel-close" data-investor-close aria-label="Close panel"><span class="investor-close-label">Close</span>${icon('close')}</button>
<div data-investor-panel-body></div></dialog>${panels}`;
}
