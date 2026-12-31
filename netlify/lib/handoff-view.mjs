import { firstName } from './investor-profile.mjs';
import shell from './handoff-shell.mjs';
import { renderOpenPortfolios } from './open-portfolios.mjs';
import { formFeedbackHead } from './form-feedback.mjs';
import { handoffSolarProjects, measureSolarImpact } from './solar-model.mjs';
import { measureAccount } from './investor-metrics.mjs';
import { accountTimeline } from './investor-timeline.mjs';
import { balanceMarkup, escape, pageLoader, pageLoaderHead, recentAccountActivity } from './investor-dashboard-view.mjs';
import { icon } from './investor-navigation.mjs';
import { withdrawalHistoryPath } from './manual-earnings.mjs';
import { dashboardBrandBar, dashboardMenuAssets, renderDashboardMenu } from './dashboard-menu.mjs';

const cents = value => value == null ? null : String(value);
const percent = value => value == null ? null : value * 100;

function portfolioModel(snapshot, measured, accrued = null) {
  const { holdings } = measured;
  const firstInvestment = snapshot.activity.filter(event => event.kind === 'investment')
    .map(event => event.executed_on).sort()[0];
  return {
    performance: {
      value: cents(measured.value), accrued: cents(accrued), dividends: cents(measured.dividends),
      reinvested: cents(measured.reinvested), paid: cents(measured.cashDividends), irr: percent(measured.irr)
    },
    holdings: holdings.map(holding => ({
      id: holding.id, name: holding.name, value: cents(holding.value), dividends: cents(holding.dividends),
      principal: cents(holding.adjusted_principal_cents), irr: percent(holding.irr)
    })),
    history: firstInvestment ? accountTimeline(snapshot).filter(point => point.date >= firstInvestment)
      .map(point => ({ date: Date.parse(point.date), value: point.value == null ? null : Number(point.value) / 100, dividends: Number(point.dividends) / 100 })) : []
  };
}

export function renderHandoffDashboard(snapshot, { features, wallet, account, profile = {} } = {}) {
  const measured = measureAccount(snapshot);
  const ira = features?.ira ? {
    ...snapshot, cash_activity: [],
    portfolios: snapshot.portfolios.map(portfolio => ({ ...portfolio, adjusted_principal_cents:null })),
    activity: snapshot.activity.filter(event => event.funding_account === 'ira')
  } : null;
  const iraHoldings = new Set(snapshot.activity.filter(event => event.funding_account === 'ira').map(event => event.portfolio_id));
  const individual = {
    ...snapshot,
    activity: snapshot.activity.filter(event => event.funding_account !== 'ira'),
    portfolios: snapshot.portfolios.map(portfolio => iraHoldings.has(portfolio.id)
      ? { ...portfolio, adjusted_principal_cents:null } : portfolio)
  };
  const accrued = snapshot.earnings_summary?.accrued;
  const model = {
    features, wallet, account, schedulesUnavailable: Boolean(snapshot.upcoming_investments_unavailable),
    ...portfolioModel(snapshot, measured, accrued),
    individualPortfolio: portfolioModel(individual, measureAccount(individual), accrued),
    iraPortfolio: ira ? portfolioModel(ira, measureAccount(ira)) : null,
    cash: { individual: snapshot.cash_reconciliation_needed ? null : cents(snapshot.cash_balances?.cash), ira: cents(snapshot.cash_balances?.ira_cash) },
    impact: Object.fromEntries(['all', 'individual', 'ira'].map(accountType => [
      accountType, measureSolarImpact(snapshot, snapshot.solarCatalog, accountType)
    ])),
    solarProjects: handoffSolarProjects(snapshot.solarCatalog),
    reconciliationNeeded: Boolean(snapshot.cash_reconciliation_needed),
    schedules: (snapshot.upcoming_investments ?? []).filter(plan => plan.status === 'active' && plan.next >= snapshot.as_of)
      .slice(0, 3).map(plan => ({ date: plan.next, name: plan.name, amount: cents(plan.amount) }))
  };
  const name = firstName(profile.name, snapshot.profile?.display_name);
  model.firstName = name;
  const activity = recentAccountActivity(snapshot, { limit: 3 }).rows;
  // The wallet ledger lists crypto withdrawals only once they are marked Sent.
  const withdrawn = snapshot.cash_activity_unavailable || !Array.isArray(snapshot.cash_activity)
    ? null
    : snapshot.cash_activity.reduce((total, event) =>
      event.kind === 'crypto_withdrawal' ? total - BigInt(event.usd_cents) : total, 0n);
  const slots = {
    greeting: name ? 'Welcome, ' + escape(name) : 'Welcome',
    accountData: JSON.stringify(model).replaceAll('<', '\\u003c'),
    withdrawnTile: features?.earnings ? `<div class="summary-withdrawn" data-withdrawn-tile${account === 'ira' && ira && !wallet ? ' hidden' : ''}>
      <dt><a href="${escape(withdrawalHistoryPath)}" aria-describedby="total-withdrawn">Total withdrawn</a></dt>
      <dd id="total-withdrawn"><span>${balanceMarkup(withdrawn)}</span>${icon('chevron')}</dd>
    </div>` : '',
    avatar: profile.photo ? '<img src="' + escape(profile.photo) + '" alt="">' : '',
    brandBar: dashboardBrandBar({ showBack: Boolean(wallet) }),
    menuAssets: dashboardMenuAssets, loaderHead: pageLoaderHead + formFeedbackHead, loader:pageLoader,
    accountMenu: renderDashboardMenu({ features, activityRows: activity }),
  };
  return shell.replace(/\{\{(\w+)\}\}/g, (placeholder, key) => slots[key] ?? placeholder);
}

export function openPortfolioPage(snapshot, settings) {
  const activityRows = recentAccountActivity(snapshot, {limit:3}).rows;
  return `<!doctype html><html lang="en"><head><meta charset="utf-8">
    <meta name="viewport" content="width=device-width,initial-scale=1">
    <meta name="robots" content="noindex"><meta name="theme-color" content="#10110e">
    <title>Open Portfolios | Gridacre</title>
    <link rel="stylesheet" href="/dashboard-design/dashboard.css?v=profile">
    ${dashboardMenuAssets}${pageLoaderHead}${formFeedbackHead}
    <link rel="stylesheet" href="/support/chat.css"><script type="module" src="/support/chat.js?v=navigation"></script>
    </head><body class="handoff-dashboard">${pageLoader}
    <div class="shell dashboard-brand-bar">${dashboardBrandBar()}</div>
    <main class="shell offerings-page">${renderOpenPortfolios(settings)}</main>
    ${renderDashboardMenu({features:snapshot.dashboardFeatures,activityRows,current:'/dashboard/open-portfolios'})}
    </body></html>`;
}
