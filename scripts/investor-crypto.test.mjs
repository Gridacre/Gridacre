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
    assert.ok(page.includes('$125.00 · Credited'));
    assert.doesNotMatch(page, /\b(?:simulation|demo|preview)\b/i);
  }
});
