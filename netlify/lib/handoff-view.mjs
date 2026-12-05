import shell from './handoff-shell.mjs';
import { measureAccount } from './investor-metrics.mjs';
import { accountTimeline } from './investor-timeline.mjs';

const cents = value => value == null ? null : String(value);
const percent = value => value == null ? null : value * 100;
const escapeHtml = value => value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');

export function renderHandoffDashboard(snapshot, { features, wallet, account } = {}) {
  const measured = measureAccount(snapshot);
  const { holdings } = measured;
  const principal = holdings.every(holding => holding.adjusted_principal_cents != null)
    ? holdings.reduce((sum, holding) => sum + BigInt(holding.adjusted_principal_cents), 0n)
    : null;
  const firstInvestment = snapshot.activity.filter(event => event.kind === 'investment')
    .map(event => event.executed_on).sort()[0];
  const model = {
    features, wallet, account,
    performance: {
      value: cents(measured.value), principal: cents(principal), dividends: cents(measured.dividends),
      reinvested: cents(measured.reinvested), paid: cents(measured.cashDividends), irr: percent(measured.irr)
    },
    holdings: holdings.map(holding => ({
      id: holding.id, name: holding.name, value: cents(holding.value), dividends: cents(holding.dividends),
      principal: cents(holding.adjusted_principal_cents), irr: percent(holding.irr)
    })),
    cash: { individual: snapshot.cash_reconciliation_needed ? null : cents(snapshot.cash_balances?.cash), ira: cents(snapshot.cash_balances?.ira_cash) },
    reconciliationNeeded: Boolean(snapshot.cash_reconciliation_needed),
    history: firstInvestment ? accountTimeline(snapshot).filter(point => point.date >= firstInvestment)
      .map(point => ({ date: Date.parse(point.date), value: point.value == null ? null : Number(point.value) / 100, dividends: Number(point.dividends) / 100 })) : [],
    schedules: (snapshot.upcoming_investments ?? []).filter(plan => plan.status === 'active' && plan.next >= snapshot.as_of)
      .slice(0, 6).map(plan => ({ date: plan.next, name: plan.name, amount: cents(plan.amount) }))
  };
  const name = snapshot.profile?.display_name?.trim().split(/\s+/, 1)[0];
  return shell.replace(/\{\{(greeting|accountData)\}\}/g, (_, key) => key === 'greeting'
    ? (name ? 'Welcome, ' + escapeHtml(name) : 'Welcome')
    : JSON.stringify(model).replaceAll('<', '\\u003c'));
}
