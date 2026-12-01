import assert from 'node:assert/strict';
import { test } from 'node:test';
import { annualizedReturn, measureAccount } from '../netlify/lib/investor-metrics.mjs';
import { investorActivityCsv, investorDashboardPage } from '../netlify/lib/investor-dashboard-view.mjs';

test('personal return uses cash flow dates and distinguishes annual return from cash profit', () => {
  const flows = [{ date: '2025-11-30', cents: -10000 }, { date: '2026-11-30', cents: 11000 }];
  assert.ok(Math.abs(annualizedReturn(flows) - .1) < 1e-10);
  assert.equal(annualizedReturn(flows.map(flow => ({ ...flow, date: '2026-11-30' }))), null);
  assert.equal(annualizedReturn([
    { date: '2023-01-01', cents: -10000 }, { date: '2024-01-01', cents: 23000 },
    { date: '2024-12-31', cents: -13200 }
  ]), null);
});

test('reinvested dividends add shares and count as dividends without double counting cash returns', () => {
  const data = {
    as_of: '2026-11-30',
    portfolios: [{ id: 'one', name: '=Example', usd_micros: 1100000, priced_on: '2026-11-30' }],
    activity: [
      { portfolio_id: 'one', executed_on: '2025-11-30', kind: 'investment', usd_cents: 10000, shares_micros: 100000000 },
      { portfolio_id: 'one', executed_on: '2026-05-30', kind: 'reinvestment', usd_cents: 1000, shares_micros: 10000000 }
    ]
  };
  const metrics = measureAccount(data);
  assert.equal(metrics.value, 12100n);
  assert.equal(metrics.dividends, 1000n);
  assert.equal(metrics.gain, 2100n);
  assert.ok(Math.abs(metrics.irr - .21) < 1e-10);
  assert.match(investorActivityCsv(data), /"'=Example"/);
  assert.match(investorDashboardPage(data), /\$121\.00/);
  data.portfolios[0].usd_micros = null;
  assert.equal(measureAccount(data).irr, null);
  const html = investorDashboardPage(data);
  assert.match(html, /A share price is missing/);
  assert.doesNotMatch(html, /\$121\.00/);
});

test('empty and fully sold accounts preserve their distinct performance states', () => {
  const data = { as_of: '2026-11-30', portfolios: [{ id: 'one', name: 'Test' }], activity: [] };
  assert.equal(measureAccount(data).irr, null);
  assert.match(investorDashboardPage(data), /no current holdings/i);
  data.activity = [
    { portfolio_id: 'one', executed_on: '2025-11-30', kind: 'investment', usd_cents: 10000, shares_micros: 100000000 },
    { portfolio_id: 'one', executed_on: '2026-11-30', kind: 'sale', usd_cents: 9000, shares_micros: 100000000 }
  ];
  const metrics = measureAccount(data);
  assert.equal(metrics.value, 0n);
  assert.equal(metrics.gain, -1000n);
  assert.ok(Math.abs(metrics.irr + .1) < 1e-10);
});
