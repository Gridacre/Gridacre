import { dashboardHome } from './dashboard-paths.mjs';
import { dashboardEmblem } from './investor-brand.mjs';
import { icon } from './investor-navigation.mjs';

export const dashboardMenuStyles = `<link rel="stylesheet" href="/dashboard-design/account-menu.css?v=3">`;
export const dashboardMenuAssets = `${dashboardMenuStyles}
<script src="/dashboard-design/account-menu.js?v=3" defer></script>`;

function trigger(panel, label, symbol) {
  return `<button type="button" class="dashboard-overlay-trigger" data-dashboard-overlay="${panel}"
    aria-label="${label}" aria-haspopup="dialog" aria-controls="dashboard-${panel}" aria-expanded="false">${icon(symbol)}</button>`;
}

export function dashboardBrandBar({ showBack = false, brandReturnsToDashboard = false } = {}) {
  return `<div class="dashboard-topbar">
  <a class="dashboard-topbar-brand" href="${brandReturnsToDashboard ? dashboardHome : '/'}"${brandReturnsToDashboard ? ' data-page-loader' : ''} aria-label="${brandReturnsToDashboard ? 'Back to dashboard' : 'Gridacre homepage'}"><img src="/assets/gridacre-wordmark-light.webp" alt="" width="112" height="30"></a>
  ${showBack ? `<a class="dashboard-overlay-trigger dashboard-topbar-back" href="${dashboardHome}" aria-label="Back to dashboard" title="Back to dashboard">${icon('home')}</a>` : ''}
  ${trigger('notifications', 'Notifications', 'bell')}
  ${trigger('menu', 'Open dashboard menu', 'menu')}
</div>`;
}

export function renderDashboardMenu({ features = {}, activityRows = '', current = dashboardHome } = {}) {
  const links = [
    [dashboardHome, 'Dashboard', 'home'],
    ['/dashboard/portfolio', 'Portfolio performance', 'chart'],
    ['/dashboard/calculator', 'Returns calculator', 'settings'],
    ...(features.earnings ? [['/dashboard/earnings', 'Earnings and withdrawals', 'cash']] : []),
    ['/dashboard/dividends', 'Dividends', 'pie'],
    ['/dashboard/activity', 'Account activity', 'clock'],
    ['/dashboard/recurring', 'Auto-Invest', 'repeat'],
    ['/investor/sessions', 'Manage signed-in devices', 'phone'],
    ['/dashboard/identity', 'Identity verification', 'document']
  ];
  const close = `<button type="button" class="dashboard-overlay-trigger" data-dashboard-overlay-close aria-label="Close" autofocus>${icon('close')}</button>`;
  return `<dialog class="dashboard-overlay" id="dashboard-menu" aria-labelledby="dashboard-menu-heading">
    <header><h2 id="dashboard-menu-heading">Dashboard menu</h2>${close}</header>
    <nav class="dashboard-menu-links" aria-label="Dashboard links">
      ${links.map(([url, label, symbol]) => `<a href="${url}"${url === current ? ' aria-current="page"' : ''}>
        <span class="dashboard-menu-glyph">${icon(symbol)}</span><span>${label}</span>${icon('chevron')}</a>`).join('')}
    </nav>
    <form class="dashboard-menu-sign-out" action="/investor/logout" method="post" data-form-feedback="action">
      <button class="dashboard-overlay-link" type="submit" data-confirm-submit="Signing out"><span>${icon('exit')} Sign out</span></button>
    </form>
  </dialog><dialog class="dashboard-overlay" id="dashboard-notifications" aria-labelledby="dashboard-notifications-heading">
    <header><div class="dashboard-heading">${dashboardEmblem(icon('bell'))}<h2 id="dashboard-notifications-heading">Notifications</h2></div>${close}</header>
    ${activityRows ? `<ul class="dashboard-notification-list">${activityRows}</ul>` : '<p class="dashboard-overlay-empty">No new account activity.</p>'}
    <a class="dashboard-overlay-link" href="/dashboard/activity">View account activity ${icon('chevron')}</a>
  </dialog>`;
}
