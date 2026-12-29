import { investorActivityCsv, recentAccountActivity } from '../netlify/lib/investor-dashboard-view.mjs';
import { investorLightPage } from '../netlify/lib/investor-light-view.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cryptoDestinations, depositAmountPattern, validateDestination } from '../netlify/lib/crypto-destinations.mjs';
import { cryptoDepositBody } from '../netlify/lib/investor-crypto-view.mjs';

test('configured receiving addresses must pass their network checksum', () => {
  for (const { id, address } of cryptoDestinations) {
    assert.equal(validateDestination(id, address), true);
    assert.equal(validateDestination(id, address.slice(0, -1) + (address.endsWith('1') ? '2' : '1')), false);
  }
});

test('disabled deployments and public previews do not expose receiving addresses', async () => {
  for (const opts of [{}, { preview:true, enabled:true }]) {
    const page = await cryptoDepositBody(opts);
    for (const { address } of cryptoDestinations) assert.ok(!page.includes(address));
    assert.ok(!page.includes('data-copy-crypto'));
    assert.ok(!page.includes('name="amount"'));
  }
  for (const { id, address } of cryptoDestinations) {
    const page = await cryptoDepositBody({ selected:id, enabled:true });
    assert.ok(page.includes('value="' + address + '" readonly'));
    assert.ok(page.includes('data-copy-crypto'));
    assert.ok(page.includes('<svg'));
  }
});

test('deposit amounts use exact asset units and are displayed separately from credited USD', async () => {
  for (const { id, asset, decimals } of cryptoDestinations) {
    const pattern = depositAmountPattern(decimals);
    const accepts = new RegExp('^' + pattern + '$');
    const minimum = '0.' + '0'.repeat(decimals - 1) + '1';
    for (const invalid of ['', '0', '0.00', '-1', '1e2', '1,000', '012', minimum + '1', '1000000000000']) {
      assert.equal(accepts.test(invalid), false, invalid);
    }
    for (const valid of ['1', '12.50', minimum]) assert.equal(accepts.test(valid), true, valid);
    const page = await cryptoDepositBody({
      selected: id, enabled: true,
      rows: [{ asset: id, status: 'approved', credited_cents: 12500, txid: 'a'.repeat(64), reported_amount: minimum }]
    });
    assert.ok(page.includes('Amount sent (' + asset + ')'));
    assert.ok(page.includes('pattern="' + pattern + '"'));
    assert.ok(page.includes(minimum + ' ' + asset + ' reported'));
    assert.match(page, /class="wallet-dollar">\$<\/span><span class="wallet-whole">125<\/span><span class="wallet-decimals">\.00/);
    assert.match(page, /<strong>Credited<\/strong>/);
    assert.doesNotMatch(page, /\b(?:simulation|demo|preview)\b/i);
  }
});

test('the wallet renders its unified cash balance and the cash credit appears in activity exports', () => {
  const snapshot = {
    cash_balances: { cash: '300000', ira_cash: '18900' },
    activity: [{ kind: 'investment', portfolio_id: 'solar', executed_on: '2026-11-29', usd_cents: 45000, shares_micros: 1000000 }],
    cash_activity: [{ kind: 'crypto_deposit', asset: 'usdc', executed_on: '2026-12-01', usd_cents: '200000' }],
    portfolios: [{ id: 'solar', name: 'Solar' }]
  };
  const wallet = investorLightPage(snapshot, { screen: 'wallet' });
  assert.match(wallet, /<dt>Available balance .*?<\/dt><dd><span class="wallet-dollar">\$<\/span><span class="wallet-whole">3,000<\/span><span class="wallet-decimals">\.00/);
  assert.match(wallet, /class="wallet-card-heading"><img class="account-wordmark"/);
  assert.match(wallet, /class="wallet-card-watermark"[^>]*><img src="\/assets\/gridacre-mark.png"/);
  assert.match(wallet, /189<\/span><span class="wallet-decimals">\.00/);
  assert.doesNotMatch(wallet, /Approved crypto deposits/);
  const rows = recentAccountActivity(snapshot).rows;
  assert.match(rows.replace(/<[^>]+>/g, '').replace(/\s+/g, ' '), /Crypto deposit · USDC.*Credited.*\$2,000\.00.*Solar.*Investment/);
  assert.match(investorActivityCsv(snapshot), /"2026-12-01","","Crypto deposit · USDC","2000.00",""/);
});
