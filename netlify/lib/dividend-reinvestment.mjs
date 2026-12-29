import { escape } from './investor-dashboard-view.mjs';
import { accountEmblem } from './investor-brand.mjs';
import { icon } from './investor-navigation.mjs';

export const dividendsPath = '/dashboard/dividends';
export const dividendReinvestmentPath = dividendsPath + '?view=reinvestment';
const portfolioId = /^[a-z0-9][a-z0-9-]{0,79}$/;
const uuid = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
const missingRpc = new Set(['PGRST202', '42883', '42P01']);
const accountNames = { cash:'Gridacre Wallet', ira:'Traditional IRA' };

export async function dividendReinvestmentRequest(request, client, service, userId, { ira = false } = {}) {
  let notice = '';
  let status = 200;
  const params = new URL(request.url).searchParams;
  if (request.method === 'POST') {
    if (!request.headers.get('content-type')?.startsWith('application/x-www-form-urlencoded')) {
      return {status:415, notice:'Use the dividend settings form.'};
    }
    const body = await request.text();
    if (body.length > 400) return {status:413, notice:'The settings request is too large.'};
    const form = new URLSearchParams(body);
    const mode = form.get('mode');
    const id = form.get('portfolio');
    const account = form.get('account');
    const revision = form.get('revision');
    if (!portfolioId.test(id || '') || !['enable','disable'].includes(mode) ||
      !(account === 'cash' || account === 'ira' && ira) || (mode === 'enable' && !uuid.test(revision || ''))) {
      notice = 'Choose an eligible portfolio and account.';
      status = 400;
    } else {
      const {error} = await service.rpc('gridacre_set_dividend_reinvestment', {
        p_user:userId, p_portfolio:id, p_funding_account:account, p_enabled:mode === 'enable',
        p_revision:mode === 'enable' ? revision : null
      });
      if (!error) return {location: dividendReinvestmentPath + '&reinvestment=' + (mode === 'enable' ? 'on' : 'off')};
      if (missingRpc.has(error.code)) return {status:503, notice:'Dividend reinvestment setup is incomplete.'};
      if (error.code !== '22023') throw error;
      notice = error.message;
      status = 400;
    }
  }
  const {data, error} = await client.rpc('gridacre_dividend_reinvestment_for_investor');
  if (error) {
    if (missingRpc.has(error.code)) return {status:503, notice:'Dividend reinvestment setup is incomplete.'};
    throw error;
  }
  if (params.get('reinvestment') === 'on') notice ||= 'Automatic reinvestment is on for this portfolio.';
  if (params.get('reinvestment') === 'off') notice ||= 'Automatic reinvestment is off for this portfolio.';
  return {status, notice, accounts:(data ?? []).filter(row => row.account === 'cash' || row.account === 'ira' && ira)};
}

export function dividendReinvestmentPanel(settings) {
  if (!settings) return '';
  const groups = Object.entries(accountNames).map(([account, label]) => {
    const rows = (settings.accounts ?? []).filter(row => row.account === account);
    if (!rows.length) return '';
    const options = rows.map(row => {
      const title = escape(row.name);
      const input = `<input type="hidden" name="portfolio" value="${escape(row.id)}"><input type="hidden" name="account" value="${account}">`;
      const enabled = Boolean(row.enabled && !row.needsReview);
      const name = `Auto reinvest dividends for ${title}, ${label}`;
      return `<li class="dividend-preference">
        <span class="dividend-portfolio-name">${title}</span>
        <form action="${dividendsPath}" method="post">${input}<input type="hidden" name="revision" value="${escape(row.revision || '')}">
        <button type="submit" role="switch" aria-label="${name}" aria-checked="${enabled}" aria-describedby="dividend-reinvestment-help" name="mode" value="${enabled ? 'disable' : 'enable'}"${!enabled && !row.canEnable ? ' disabled' : ''}>
          <span class="dividend-toggle-track" aria-hidden="true"></span>
        </button></form>
      </li>`;
    }).join('');
    return `<section class="dividend-preference-group"><h2>${label}</h2><ul>${options}</ul></section>`;
  }).join('');
  return `<section class="dividend-preferences" aria-labelledby="dividend-preferences-title">
    <div class="dividend-icons" aria-hidden="true">${accountEmblem()}<span>${icon('repeat')}</span></div>
    <h1 class="dividend-received" id="dividend-preferences-title">Auto reinvest dividends</h1>
    <p class="sr-only" id="dividend-reinvestment-help">Turning a switch on authorizes reinvestment of paid dividends in the same portfolio and account.</p>
    ${settings.notice ? `<p class="${settings.status >= 400 ? 'dividend-preference-notice' : 'sr-only'}" role="${settings.status >= 400 ? 'alert' : 'status'}">${escape(settings.notice)}</p>` : ''}
    ${groups || (settings.accounts ? '<p>Portfolios will appear here when you hold shares.</p>' : '')}
  </section>`;
}
