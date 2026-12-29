import assert from 'node:assert/strict';
import { test } from 'node:test';
import { annualizedReturn, measureAccount } from '../netlify/lib/investor-metrics.mjs';
import { investorActivityCsv, investorDashboardPage, investorLoginPage } from '../netlify/lib/investor-dashboard-view.mjs';
import { investorLightPage } from '../netlify/lib/investor-light-view.mjs';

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


test('desktop dashboard displays persisted wallet, holding principal, and schedule values', () => {
  const data = {
    as_of: '2026-11-30',
    cash_balances: { cash:'12500', ira_cash:'5000' },
    portfolios: [{ id:'solar-usa', name:'Solar in the USA', usd_micros:1100000, priced_on:'2026-11-30', adjusted_principal_cents:10000 }],
    activity: [{ portfolio_id:'solar-usa', executed_on:'2026-01-01', kind:'investment', usd_cents:10000, shares_micros:100000000 }],
    upcoming_investments: [{ name:'Solar in the USA', status:'active', next:'2026-12-15', amount:'11000' }]
  };
  const desktop = investorLightPage(data);
  assert.match(desktop, /desktop-dashboard-summary/);
  assert.match(desktop, /desktop-holding/);
  assert.match(desktop, /<dt>Adjusted principal<\/dt><dd>.*wallet-whole">100<\/span>/);
  assert.match(desktop, /Cash Balance<\/span><strong>.*wallet-whole">125<\/span>/);
  assert.match(desktop, /Your monthly investment of .* in Solar in the USA will be placed/);
  assert.match(desktop, /href="\/dashboard\?portfolio=community-solar-brazil#desktop-projects" data-project-filter="community-solar-brazil"/);
  assert.match(desktop, /data-project-panel="solarize-africa" hidden/);
  const preview = investorLightPage(data, { preview:true, phone:false, assetPortfolio:'solarize-africa' });
  assert.match(preview, /href="\/dashboard-preview.html\?portfolio=solarize-africa#desktop-projects" data-project-filter="solarize-africa" aria-current="page"/);
  assert.doesNotMatch(preview, /data-project-panel="solarize-africa" hidden/);
  assert.doesNotMatch(investorLightPage(data, { preview:true, phone:true }), /desktop-workspace/);
});

test('dashboard subpages retain responsive investor navigation in production and preview', () => {
  const data = { as_of: '2026-11-30', portfolios: [], activity: [] };
  for (const [preview, home, historical] of [
    [false, '/dashboard', '/dashboard/historical'],
    [true, '/dashboard-preview.html', '/dashboard-historical.html']
  ]) {
    for (const screen of ['historical', 'calculator', 'portfolio', 'assets', 'project', 'wallet', 'build', 'recurring', 'deposits', 'dividends', 'impact']) {
      const html = investorLightPage(data, { preview, screen });
      if (preview) {
        assert.match(html, /class="desktop-subpage-header"/, screen);
        assert.ok(html.includes(`href="${historical}"`), screen);
      } else {
        assert.match(html, /class="dashboard-topbar"/, screen);
        assert.match(html, /id="dashboard-menu"/, screen);
        assert.doesNotMatch(html, /id="investor-menu"/, screen);
        assert.match(html, /href="\/dashboard" aria-label="Back to dashboard"/, screen);
      }
      assert.equal((html.match(/<footer class="investor-footer">/g) || []).length, 1, screen);
      assert.ok(html.includes(`href="${home}">Dashboard home</a>`), screen);
      assert.doesNotMatch(html, /phone-light-preview|dashboard-phone\.html/, screen);
    }
    if (preview) {
      const html = investorLightPage(data, { preview, screen: 'historical' });
      assert.ok(html.includes(`href="${historical}" aria-current="page"`));
    }
  }
});

test('dashboard layouts share one footer and sign-in stays focused', () => {
  const data = { as_of: '2026-11-30', portfolios: [], activity: [] };
  const pages = [
    investorLightPage(data),
    investorLightPage(data, { preview: true, phone: true }),
    investorDashboardPage(data)
  ];
  for (const html of pages) {
    assert.equal((html.match(/<footer class="investor-footer">/g) || []).length, 1);
    assert.match(html, /<\/main>.*<footer class="investor-footer">/s);
    assert.match(html, /href="(?:https:\/\/gridacre\.xyz)?\/privacy-policy"/);
  }
  assert.doesNotMatch(investorLoginPage(), /<footer/);
});
