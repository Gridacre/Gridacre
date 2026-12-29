import { dashboardHome } from './dashboard-paths.mjs';
import { investorAccountFrame } from './investor-dashboard-view.mjs';
import { dashboardHeading } from './investor-brand.mjs';
import { icon } from './investor-navigation.mjs';

export const manageSessionsPath = '/investor/sessions';

export function sessionsPage({ managed, signedOut, remembered, preview = false, readOnly = preview, features, activityRows }) {
  const home = preview ? '/dashboard-preview.html' : dashboardHome;
  return investorAccountFrame('Your sessions', `<section class="login session-screen account-security">
  ${dashboardHeading('Your sessions', icon('phone'))}
  <div class="session-card">
  <h2>This device</h2>
  <p>${managed ? (remembered ? 'This device stays signed in for up to seven days of inactivity.' : 'This session lasts up to 30 minutes.') : 'Sign in with an email code to manage trusted devices.'}</p>
  ${signedOut ? '<p role="status">Other devices have been signed out.</p>' : ''}
  ${managed ? `<form action="${manageSessionsPath}" method="post"><button class="action primary" type="submit"${readOnly ? ' disabled' : ''}>Sign out other devices</button></form>` : ''}
  <form action="/investor/logout" method="post"><button class="action account-security-sign-out" type="submit"${readOnly ? ' disabled' : ''}>Sign out on this device</button></form>
  </div></section>`, { preview, footer: true, lightLink: home, dashboardNavigation: { current: manageSessionsPath, features, activityRows } });
}
