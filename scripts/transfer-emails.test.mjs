import assert from 'node:assert/strict';
import { test } from 'node:test';
import nodemailer from 'nodemailer';
import { depositEmail } from '../netlify/lib/deposit-email.mjs';
import { withdrawalEmail } from '../netlify/lib/withdrawal-email.mjs';
import sendDepositReceipts from '../netlify/functions/gridacre-deposit-email.mjs';
import sendWithdrawalReceipts from '../netlify/functions/gridacre-withdrawal-email.mjs';

const origin = 'https://gridacre.example';
const id = '7adc0857-7f01-4065-9018-3307ee93e92b';
const record = { deposit_id:id, request_id:id, user_id:id, usd_cents:'100000', asset:'btc' };

test('both transfer receipts use the compact template and Gridacre light and dark wordmarks', () => {
  const withdrawal = withdrawalEmail(record, origin);
  const deposit = depositEmail(record, origin);
  for (const email of [withdrawal, deposit]) {
    assert.match(email.html, /gridacre-wordmark-dark\.png/);
    assert.match(email.html, /gridacre-wordmark-light\.png/);
    assert.match(email.html, /prefers-color-scheme: dark/);
    assert.match(email.html, /font-size:22px/);
    assert.match(email.html, /font-size:26px/);
    assert.match(email.text, /\$1,000\.00/);
    assert.match(email.text, /Bitcoin Mainnet/);
    assert.doesNotMatch(email.html, /receipt-card|review_note/);
  }
  assert.match(withdrawal.html, /Your withdrawal was sent/);
  assert.match(deposit.html, /Your deposit was credited/);
  assert.match(deposit.text, /\/dashboard\/deposits\?asset=btc&receipt=1#crypto-history-title/);
  assert.match(withdrawal.text, /\/dashboard\/earnings\?view=withdraw&request=/);
});

test('both scheduled receipt workers send through the existing verified-email and SMTP flow', async t => {
  t.mock.method(console, 'error', () => {});
  const touched = [];
  const messages = [];
  const finish = [];
  const unverifiedUser = '7adc0857-7f01-4065-9018-3307ee93e920';
  const env = {
    GRIDACRE_SMTP_HOST:'smtp.example', GRIDACRE_SMTP_FROM:'info@gridacre.example',
    GRIDACRE_SMTP_USER:'info@gridacre.example', GRIDACRE_SMTP_PASSWORD:'test-only', GRIDACRE_SMTP_PORT:'587',
    GRIDACRE_SITE_URL:origin, SUPABASE_URL:'https://supabase.example', SUPABASE_SECRET_KEY:'test-only',
    GRIDACRE_CRYPTO_DEPOSITS_ENABLED:'true', GRIDACRE_MANUAL_EARNINGS_ENABLED:'true'
  };
  const saved = Object.fromEntries(Object.keys(env).map(key => [key,process.env[key]]));
  Object.assign(process.env, env);
  t.after(() => {
    for (const [key, value] of Object.entries(saved)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  });
  t.mock.method(globalThis, 'fetch', async (input, options) => {
    const { pathname } = new URL(input);
    touched.push(pathname);
    if (pathname.endsWith('gridacre_claim_deposit_receipts')) return Response.json([record, {
      ...record, user_id:unverifiedUser, deposit_id:unverifiedUser
    }]);
    if (pathname.endsWith('gridacre_claim_withdrawal_receipts')) return Response.json([record]);
    if (pathname.startsWith('/auth/v1/admin/users/')) return Response.json({
      id, email:'investor@example.com', email_confirmed_at:pathname.endsWith(unverifiedUser) ? null : '2026-12-30'
    });
    if (pathname.includes('gridacre_finish_')) {
      finish.push([pathname, JSON.parse(options.body)]);
      return new Response(null, { status:204 });
    }
    assert.fail('Unexpected provider request for ' + pathname);
  });
  t.mock.method(nodemailer, 'createTransport', config => {
    assert.ok(config.requireTLS);
    return { async sendMail(message) {
      messages.push(message);
      return { accepted:[message.to] };
    }};
  });
  assert.equal((await sendDepositReceipts()).status, 204);
  assert.equal((await sendWithdrawalReceipts()).status, 204);
  assert.deepEqual(messages.map(message => message.messageId), [
    `<deposit.${id}@gridacre.example>`, `<withdrawal.${id}@gridacre.example>`
  ]);
  assert.ok(messages.every(message => message.to === 'investor@example.com'));
  assert.deepEqual(finish.map(([, body]) => body).sort((a,b)=>a.p_id.localeCompare(b.p_id)), [
    { p_id:unverifiedUser, p_delivered:false }, { p_id:id, p_delivered:true }, { p_id:id, p_delivered:true }
  ]);
  assert.ok(touched.some(path => path.endsWith('gridacre_finish_deposit_receipt')));
  assert.ok(touched.some(path => path.endsWith('gridacre_finish_withdrawal_receipt')));
});
