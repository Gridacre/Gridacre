import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { createHandler } from '../netlify/functions/gridacre.mjs';

test('the signed-in dashboard combines holdings, approved earnings, and wallet activity', async t => {
  const id = randomUUID();
  const origin = 'https://gridacre.example';
  const portfolio = 'community-solar-brazil';
  const investment = { portfolio_id: portfolio, kind: 'investment', executed_on: '2025-01-01', usd_cents: '100000', shares_micros: '1000000000' };
  const dividend = { portfolio_id: portfolio, kind: 'dividend', executed_on: '2026-01-01', usd_cents: '10000', shares_micros: '0' };
  const payout = { kind: 'earnings_payout', executed_on: '2026-01-01', usd_cents: '5000' };
  const data = {
    profile: { display_name: 'Sample Investor' }, as_of: '2026-01-01', cash_balances: { ira_cash: '1000' },
    portfolios: [{ id: portfolio, name: 'Community Solar in Brazil', usd_micros: '1000000', adjusted_principal_cents: '100000' }],
    activity: [investment, dividend], share_prices: [{ portfolio_id: portfolio, priced_on: '2025-01-01', usd_micros: '1000000' }]
  };
  const summary = {
    accrued: '2500', eligible: '2000', pending: '0', rows: [], requests: [],
    wallet: { cash: '2800000', reconciled: true }
  };
  let earningsCalls = 0;
  t.mock.method(globalThis, 'fetch', async input => {
    const url = new URL(typeof input === 'string' || input instanceof URL ? input : input.url);
    assert.equal(url.origin, 'https://supabase.example');
    switch (url.pathname) {
      case '/auth/v1/user': return Response.json({ id, email_confirmed_at: '2025-01-01' });
      case '/rest/v1/rpc/gridacre_solar_catalog': return Response.json({ projects: [], rules: [] });
      case '/rest/v1/gridacre_content': return Response.json([{ revision: 2, payload: JSON.stringify({
        targetIrrLow:'5', targetIrrHigh:'10', presentation:{visiblePortfolioIds:['5','7'], jobs:[], reviews:[]},
        portfolioDetails:{5:{irr:{value:'6.7%',note:''}}}
      }) }]);
      case '/rest/v1/rpc/gridacre_investor_snapshot': return Response.json(data);
      case '/rest/v1/rpc/gridacre_wallet_with_earnings': return Response.json({ cash: '2800000', deposits: [payout], reconciled: true });
      case '/rest/v1/rpc/gridacre_earnings_dashboard':
        earningsCalls++;
        return Response.json(summary);
      case '/rest/v1/rpc/gridacre_monthly_plans_for_investor':
        return Response.json([{ name: 'Community Solar in Brazil', amount: '10000', next: '2026-01-15', status: 'active' }]);
      default: throw new Error('Unexpected Supabase request: ' + url.pathname);
    }
  });
  const handler = createHandler({
    SUPABASE_URL: 'https://supabase.example', SUPABASE_PUBLISHABLE_KEY: 'test-key',
    SUPABASE_SECRET_KEY: 'test-secret', GRIDACRE_EDITOR_EMAIL: 'admin@example.com',
    GRIDACRE_MANUAL_EARNINGS_ENABLED: 'true', GRIDACRE_WALLET_ORDERS_ENABLED: 'true', GRIDACRE_RECURRING_ENABLED: 'true'
  });
  const get = path => handler(new Request(origin + path, { headers: { cookie: '__Host-gridacre-investor-access=sample' } }));
  const home = await get('/dashboard');
  assert.equal(home.status, 200);
  const html = await home.text();
  const model = JSON.parse(html.match(/id="gridacre-account-data">([^<]+)</)[1]);
  assert.equal(model.performance.value, '100000');
  assert.equal(model.performance.dividends, '10000');
  assert.ok(Math.abs(model.performance.irr - 15) < 1e-8);
  assert.equal(model.cash.individual, '2800000');
  assert.equal(model.cash.ira, '1000');
  assert.equal(model.schedules[0].amount, '10000');
  assert.equal(earningsCalls, 1);
  assert.match(html, /<a href="\/dashboard\/activity">/);
  assert.doesNotMatch(html, /Value including accrued earnings|Earnings credited to wallet/);
  assert.doesNotMatch(html, /<h3[^>]*>Recent activity/);
  assert.match(html, /id="dashboard-notifications"/);
  assert.match(html, /id="dashboard-menu"/);
  assert.doesNotMatch(html, /<section class="open-portfolios"|<p>Investor account/);
  assert.match(html, /Welcome, Sample/);
  assert.match(html, /href="\/dashboard\/open-portfolios"/);
  assert.equal((await handler(new Request(origin + '/dashboard/open-portfolios'))).headers.get('location'), '/investor/login');
  const offerings = await (await get('/dashboard/open-portfolios')).text();
  assert.match(offerings, /class="dashboard-topbar-brand" href="\/"/);
  assert.match(offerings, /dashboard-topbar-back" href="\/dashboard"/);
  const openPortfolios = offerings.match(/<section class="open-portfolios"[\s\S]+?<\/section>/)?.[0];
  assert.ok(openPortfolios);
  assert.doesNotMatch(openPortfolios, /Gridacre Index|Build Portfolio/);
  assert.match(openPortfolios, /href="\/dashboard\/offerings"/);
  assert.match(openPortfolios, /portfolio=community-solar-brazil[\s\S]+?6\.7<span>%<\/span>/);
  assert.match(openPortfolios, /portfolio=solar-usa/);
  assert.doesNotMatch(openPortfolios, /portfolio=(solarize-africa|latam-energy)/);
  assert.equal((await handler(new Request(origin + '/dashboard/offerings'))).headers.get('location'), '/investor/login');
  const indexPage = await (await get('/dashboard/offerings')).text();
  assert.match(indexPage, /dark-dashboard-subpage/);
  assert.match(indexPage, /Diversify across/);
  assert.match(indexPage, /data-index-builder/);
  assert.equal(indexPage.match(/data-core-slider/g)?.length, 4);
  assert.match(indexPage, /portfolio=community-solar-brazil/);
  assert.doesNotMatch(indexPage, /href="\/investments?[/"]/);
  assert.match(home.headers.get('x-robots-tag'), /noindex/);
  assert.equal((await handler(new Request(origin + '/dashboard'))).headers.get('location'), '/investor/login');

  assert.doesNotMatch(html, /<a href="\/dashboard\/performance">/);
  const legacy = await get('/dashboard/performance');
  assert.equal(legacy.status, 303);
  assert.equal(legacy.headers.get('location'), '/dashboard');
  for (const [entry, destination] of [
    ['/dashboard-live-design.html?account=ira', '/dashboard?account=ira'],
    ['/dashboard-dark', '/dashboard'],
    ['/dashboard-phone.html', '/dashboard'],
    ['/dashboard-sessions.html', '/investor/sessions']
  ]) {
    const old = await get(entry);
    assert.equal(old.headers.get('location'), destination);
  }
  const sessions = await (await get('/investor/sessions')).text();
  assert.match(sessions, /<header class="account-shared-header">/);
  assert.match(sessions, /data-dashboard-overlay="notifications"/);
  assert.match(sessions, /id="dashboard-menu"/);
  assert.doesNotMatch(sessions, />Back to dashboard<\/a>/);
  const activity = await get('/dashboard/activity');
  assert.equal(activity.status, 200);
  const activityHtml = await activity.text();
  assert.match(activityHtml, /<h1 id="activity-title">.*Account activity/);
  assert.equal(activityHtml.match(/id="dashboard-menu"/g)?.length, 1);
  assert.doesNotMatch(activityHtml, /id="investor-menu"/);
  assert.match(activityHtml, /dark-dashboard-subpage/);
  const csv = await get('/dashboard/activity.csv');
  assert.equal(csv.status, 200);
  assert.match(csv.headers.get('content-type'), /text\/csv/);
  assert.match(await csv.text(), /Earnings payout/);
  const earnings = await get('/dashboard/earnings');
  assert.equal(earnings.status, 200);
  assert.match(await earnings.text(), /class="cash-overview"/);
});

test('a purchase confirms the animated button only after the server records the selected account', async t => {
  const origin = 'https://gridacre.example';
  const id = '7adc0857-7f01-4065-9018-3307ee93e92b';
  const portfolio = 'community-solar-brazil';
  const purchases = [];
  t.mock.method(globalThis, 'fetch', async (input, init) => {
    const url = new URL(typeof input === 'string' || input instanceof URL ? input : input.url);
    assert.equal(url.origin, 'https://supabase.example');
    switch (url.pathname) {
      case '/auth/v1/user': return Response.json({ id, email_confirmed_at:'2025-01-01' });
      case '/rest/v1/rpc/gridacre_investor_snapshot': return Response.json({portfolios:[],activity:[]});
      case '/rest/v1/rpc/gridacre_wallet_order_catalog': return Response.json({
        wallet:{ cash:'50000', ira:'50000' },
        offerings:[{ id:portfolio, title:'Community Solar in Brazil', minimum:'10000', price:'1000000',
          terms:origin+'/terms/', revision:id, can_buy:true }]
      });
      case '/rest/v1/rpc/gridacre_wallet_order_receipt': return Response.json(null);
      case '/rest/v1/rpc/gridacre_buy_portfolios':
        purchases.push(JSON.parse(init.body));
        return Response.json(id);
      default: assert.fail('Unexpected test provider call: ' + url.pathname);
    }
  });
  const handler = createHandler({
    SUPABASE_URL:'https://supabase.example', SUPABASE_PUBLISHABLE_KEY:'test-key', SUPABASE_SECRET_KEY:'test-secret',
    GRIDACRE_EDITOR_EMAIL:'admin@example.com', GRIDACRE_MANUAL_EARNINGS_ENABLED:'true',
    GRIDACRE_WALLET_ORDERS_ENABLED:'true', GRIDACRE_IRA_LEDGER_ENABLED:'true'
  });
  const post = (funding, stage, { agreed = '', enhanced = true } = {}) =>
    handler(new Request(origin+'/dashboard/build'+(funding === 'ira' ? '?funding=ira' : ''), {
      method:'POST', headers:{ origin, cookie:'__Host-gridacre-investor-access=sample',
        ...(enhanced ? { 'x-gridacre-form-feedback':'1' } : {}) },
      body:new URLSearchParams({ stage, order:id, view:'renewable', agreed, ['amount:'+portfolio]:'200.00',
        ['revision:'+portfolio]:id })
    }));
  const review = await post('cash', 'review');
  assert.equal(review.headers.get('x-gridacre-form-confirmed'), null);
  assert.match(await review.text(), /data-confirm-submit="Confirming purchase"/);
  const denied = await post('ira', 'confirm');
  assert.equal(denied.status, 400);
  assert.equal(denied.headers.get('x-gridacre-form-confirmed'), null);
  assert.equal(purchases.length, 0);
  for (const funding of ['cash','ira']) {
    const confirmed = await post(funding, 'confirm', { agreed:'yes' });
    assert.equal(confirmed.status, 200);
    assert.equal(confirmed.headers.get('x-gridacre-form-confirmed'), '1');
    assert.equal((await confirmed.json()).location, '/dashboard/build?' + (funding === 'ira' ? 'funding=ira&' : '') + 'receipt=' + id);
  }
  const fallback = await post('cash', 'confirm', { agreed:'yes', enhanced:false });
  assert.equal(fallback.status,303);
  assert.equal(fallback.headers.get('location'),'/dashboard/build?receipt='+id);
  assert.equal(purchases[0].p_funding_account, undefined);
  assert.equal(purchases[1].p_funding_account, 'ira');
});

test('the Netlify function fails closed without site configuration', async () => {
  const response = await createHandler({})(new Request('https://gridacre.example/admin'));
  assert.equal(response.status, 503);
  assert.equal(response.headers.get('cache-control'), 'no-store');
});

test('investor login forms retain the browser origin and reject cross-site submissions', async () => {
  const handler = createHandler({
    SUPABASE_URL: 'https://supabase.example',
    SUPABASE_PUBLISHABLE_KEY: 'test-key',
    SUPABASE_SECRET_KEY: 'test-secret',
    GRIDACRE_EDITOR_EMAIL: 'editor@example.com'
  });
  const origin = 'https://gridacre.example';
  for (const entry of ['/get-started', '/signup', '/sign-up', '/register', '/create-account', '/investor/signup', '/get-started?r=legacy']) {
    const start = await handler(new Request(origin + entry));
    assert.equal(start.status, 302);
    assert.equal(start.headers.get('location'), '/dashboard');
  }
  const operations = origin + '/admin/investors';
  const anonymous = await handler(new Request(operations));
  assert.equal(anonymous.headers.get('location'), '/admin');
  for (const [requestOrigin, status] of [[origin, 401], ['https://other.example', 403]]) {
    const review = await handler(new Request(operations + '?deposit=00000000-0000-0000-0000-000000000000', {
      method: 'POST', headers: { origin: requestOrigin },
      body: new URLSearchParams({ decision: 'approve', credit: '125.00', note: 'Verified payment' })
    }));
    assert.equal(review.status, status);
  }
  const identity = await handler(new Request(origin + '/dashboard/identity'));
  assert.equal(identity.headers.get('location'), '/investor/login');
  const privatePhoto = await handler(new Request(origin + '/admin/identity?document=' + randomUUID()));
  assert.equal(privatePhoto.headers.get('location'), '/admin');
  const dashboard = await handler(new Request(origin + '/dashboard'));
  assert.equal(dashboard.headers.get('location'), '/investor/login');
  const path = origin + '/investor/login';
  const form = await handler(new Request(path));
  assert.equal(form.status, 200);
  assert.equal(form.headers.get('referrer-policy'), 'same-origin');
  const html = await form.text();
  assert.match(html, /action="\/investor\/login"/);
  assert.doesNotMatch(html, /\b(?:simulation|demo|preview)\b/i);

  for (const [requestOrigin, status] of [[origin, 401], ['https://other.example', 403], ['null', 403]]) {
    const response = await handler(new Request(path, {
      method: 'POST', headers: { origin: requestOrigin }, body: new URLSearchParams({ email: 'test@example.com' })
    }));
    assert.equal(response.status, status);
  }
});

test('self-service signup is available only when enabled and requires same-origin forms', async () => {
  const handler = createHandler({
    SUPABASE_URL: 'https://supabase.example',
    SUPABASE_PUBLISHABLE_KEY: 'test-key',
    SUPABASE_SECRET_KEY: 'test-secret',
    GRIDACRE_EDITOR_EMAIL: 'editor@example.com',
    GRIDACRE_SELF_SIGNUP_ENABLED: 'true'
  });
  const origin = 'https://gridacre.example';
  const path = origin + '/investor/signup';
  const start = await handler(new Request(origin + '/get-started'));
  assert.equal(start.headers.get('location'), '/investor/signup');
  assert.match(await (await handler(new Request(path))).text(), /autocomplete="new-password"/);
  assert.match(await (await handler(new Request(origin + '/investor/verify-email'))).text(), /autocomplete="one-time-code"/);
  assert.match(await (await handler(new Request(origin + '/investor/login'))).text(), /href="\/investor\/signup"/);
  const post = requestOrigin => handler(new Request(path, {
    method: 'POST', headers: { origin: requestOrigin }, body: new URLSearchParams({ email: 'invalid' })
  }));
  assert.equal((await post('https://elsewhere.test')).status, 403);
  assert.equal((await post(origin)).status, 400);
});

test('passwordless login uses the configured origin and can display a recovery path for missing code requests', async () => {
  const origin = 'https://gridacre.example';
  const handler = createHandler({
    SUPABASE_URL: 'https://supabase.example',
    SUPABASE_PUBLISHABLE_KEY: 'test-key',
    SUPABASE_SECRET_KEY: 'test-secret',
    GRIDACRE_EDITOR_EMAIL: 'editor@example.com',
    GRIDACRE_PASSWORDLESS_ENABLED: 'true',
    GRIDACRE_SITE_URL: origin,
    GRIDACRE_SELF_SIGNUP_ENABLED: 'true'
  });
  const signIn = await handler(new Request(origin + '/investor/login'));
  assert.equal(signIn.headers.get('referrer-policy'), 'strict-origin');
  const html = await signIn.text();
  assert.match(html, /Email me a code/);
  assert.doesNotMatch(html, /type="password"/);
  assert.equal((await handler(new Request('https://another.example/investor/login'))).status, 503);
  const incomplete = await handler(new Request(origin + '/investor/confirm'));
  assert.equal(incomplete.status, 400);
  assert.equal(incomplete.headers.get('referrer-policy'), 'strict-origin');
  assert.match(await incomplete.text(), /Request a new code/);
  for (const source of ['null', 'https://another.example']) {
    const rejected = await handler(new Request(origin + '/investor/signup', {
      method: 'POST', headers: { origin: source }, body: new URLSearchParams({ email: 'test@example.com' })
    }));
    assert.equal(rejected.status, 403);
    assert.match(rejected.headers.get('content-type'), /^text\/html/);
    assert.match(await rejected.text(), /Open gridacre\.xyz directly in your browser/);
  }
});
 
test('signup requires age confirmation, accepts an email code, and opens the crypto-enabled dashboard', async (t) => {
  const origin = 'https://gridacre.example';
  const supabaseUrl = 'https://supabase.example';
  const email = 'investor@example.com';
  const id = randomUUID();
  const sessionId = randomUUID();
  const token = '247951';
  const jwt = ['eyJhbGciOiJIUzI1NiJ9', Buffer.from(JSON.stringify({ session_id: sessionId, exp: 2000000000 })).toString('base64url'), 'test'].join('.');
  const user = { id, email, email_confirmed_at: '2026-12-03T00:00:00Z' };
  let enrolled = false;
  let registeredSession = false;
  let verified = false;
  const depositTxid = 'a'.repeat(64);
  const depositRows = [];
  const calls = [];

  t.mock.method(globalThis, 'fetch', async (input, options) => {
    const url = new URL(input);
    assert.equal(url.origin, supabaseUrl);
    const body = options?.body ? JSON.parse(options.body) : null;
    calls.push(url.pathname);
    switch (url.pathname) {
      case '/auth/v1/otp':
        assert.equal(body.email, email);
        assert.equal(body.create_user, true);
        assert.deepEqual(body.data, { signup_account_type: 'individual', preferred_funding_method: 'usdc' });
        assert.equal(url.searchParams.get('redirect_to'), null);
        return Response.json({});
      case '/auth/v1/verify':
        assert.equal(body.token, token);
        assert.equal(body.email, email);
        assert.equal(body.type, 'email');
        if (verified) return Response.json({ message: 'Link already used', code: 'otp_expired' }, { status: 403 });
        verified = true;
        return Response.json({ user, access_token: jwt, refresh_token: 'test-refresh', expires_in: 3600, token_type: 'bearer' });
      case '/auth/v1/user':
        return Response.json(user);
      case '/rest/v1/rpc/gridacre_solar_catalog': return Response.json({ projects: [], rules: [] });
      case '/rest/v1/gridacre_content': return Response.json([]);
      case '/rest/v1/rpc/gridacre_investor_snapshot':
        return Response.json(enrolled ? { as_of: '2026-12-03', portfolios: [], activity: [] } : null);
      case '/rest/v1/gridacre_investors':
        assert.deepEqual(body, { user_id: id });
        enrolled = true;
        return new Response(null, { status: 201 });
      case '/rest/v1/gridacre_investor_sessions':
        assert.deepEqual(body, { user_id: id, session_id: sessionId, remembered: true });
        registeredSession = true;
        return new Response(null, { status: 201 });
      case '/rest/v1/rpc/gridacre_touch_investor_session':
        assert.ok(registeredSession);
        return Response.json(true);
      case '/rest/v1/rpc/gridacre_wallet_activity':
        return Response.json({ cash: '0', deposits: [], reconciled: true });
      case '/rest/v1/gridacre_crypto_deposits':
        return Response.json(depositRows);
      case '/rest/v1/rpc/gridacre_submit_crypto_deposit':
        assert.deepEqual(body, { p_asset: 'btc', p_txid: depositTxid, p_amount: '0.005' });
        depositRows.push({ asset: 'btc', txid: depositTxid, status: 'pending', reported_amount: '0.005' });
        return Response.json(null);
      default:
        assert.fail('Unexpected provider request for ' + url.pathname);
    }
  });
  const handler = createHandler({
    SUPABASE_URL: supabaseUrl, SUPABASE_PUBLISHABLE_KEY: 'publishable-test', SUPABASE_SECRET_KEY: 'secret-test',
    GRIDACRE_EDITOR_EMAIL: 'editor@example.com', GRIDACRE_PASSWORDLESS_ENABLED: 'true',
    GRIDACRE_SELF_SIGNUP_ENABLED: 'true', GRIDACRE_SITE_URL: origin, GRIDACRE_CRYPTO_DEPOSITS_ENABLED: 'true'
  });
  const get = (path, headers) => handler(new Request(origin + path, { headers }));
  const post = (path, body, enhanced = false) => handler(new Request(origin + path, {
    method: 'POST', headers: { origin, ...(enhanced ? { 'x-gridacre-form-feedback':'1' } : {}) }, body: new URLSearchParams(body)
  }));
  const signup = await get('/investor/signup');
  assert.equal(signup.status, 200);
  assert.equal(signup.headers.get('referrer-policy'), 'strict-origin');
  const signupHtml = await signup.text();
  assert.match(signupHtml, /I confirm I am 18 or older/);
  assert.match(signupHtml, />Continue<\/button>/);
  assert.match(signupHtml, /Business or Trust/);
  assert.match(signupHtml, /Choose a funding method/);
  assert.doesNotMatch(signupHtml, /name="(?:name|phone|password|residency)"/);
  assert.equal((await post('/investor/signup', { email })).status, 400);
  assert.equal((await post('/investor/signup', { email, account_type: 'individual' })).status, 400);
  assert.equal((await post('/investor/signup', { email, account_type: 'individual', adult_confirmed: 'yes', funding_method: 'bank' })).status, 400);
  assert.deepEqual(calls, []);

  const sent = await post('/investor/signup', { email, account_type: 'individual', adult_confirmed: 'yes', funding_method: 'usdc' }, true);
  assert.equal(sent.status, 200);
  assert.equal(sent.headers.get('x-gridacre-form-confirmed'), '1');
  const codePage = await sent.text();
  assert.match(codePage, /Check your email/);
  assert.match(codePage, /autocomplete="one-time-code"/);
  assert.doesNotMatch(codePage, /token_hash/);
  const intent = codePage.match(/name="intent" value="([^"]+)"/)[1];
  const replay = () => post('/investor/confirm', { intent, email, code: token, remember: 'yes' }, true);
  const opened = await replay();
  assert.equal(opened.status, 200);
  assert.equal(opened.headers.get('x-gridacre-form-confirmed'), '1');
  assert.deepEqual(await opened.json(), { location:'/dashboard' });
  assert.ok(enrolled && registeredSession);
  const rejected = await replay();
  assert.equal(rejected.status, 400);
  assert.equal(rejected.headers.get('x-gridacre-form-confirmed'), null);

  const cookies = opened.headers.getSetCookie().map(cookie => cookie.split(';')[0]).join('; ');
  const signedOutReceipt = await get('/dashboard/deposits?asset=usdc&receipt=1');
  assert.equal(signedOutReceipt.headers.get('location'), '/investor/login');
  const depositCookie = signedOutReceipt.headers.getSetCookie()
    .find(cookie => cookie.startsWith('__Host-gridacre-deposit-receipt='));
  assert.match(depositCookie, /^__Host-gridacre-deposit-receipt=usdc;.*HttpOnly; Secure/);
  const resumed = await get('/investor/login', { cookie: cookies + '; ' + depositCookie.split(';')[0] });
  assert.equal(resumed.headers.get('location'), '/dashboard/deposits?asset=usdc&receipt=1#crypto-history-title');
  assert.ok(resumed.headers.getSetCookie().some(cookie => cookie.startsWith('__Host-gridacre-deposit-receipt=; Max-Age=0')));
  const dashboard = await get('/dashboard', { cookie: cookies });
  assert.equal(dashboard.status, 200);
  assert.equal((await get('/investor/login', { cookie: cookies })).headers.get('location'), '/dashboard');
  const dashboardHtml = await dashboard.text();
  assert.match(dashboardHtml, /dashboard-design\/dashboard\.js/);
  const model = JSON.parse(dashboardHtml.match(/id="gridacre-account-data">([^<]+)</)[1]);
  assert.equal(model.features.crypto, true);
  assert.equal(model.cash.individual, '0');
  assert.doesNotMatch(dashboardHtml, /Demo account|169,808/);
  assert.equal(dashboard.headers.get('cache-control'), 'private, no-store');
  const deposits = await get('/dashboard/deposits', { cookie: cookies });
  assert.equal(deposits.status, 200);
  const depositPage = await deposits.text();
  assert.match(depositPage, /<h1>Deposit crypto<\/h1>/);
  assert.match(depositPage, /data-form-feedback="deposit"/);
  const deposit = (txid, enhanced = true, asset = 'btc') => handler(new Request(origin + '/dashboard/deposits?asset=btc', {
    method: 'POST', headers: { origin, cookie: cookies, ...(enhanced ? { 'x-gridacre-form-feedback':'1' } : {}) },
    body: new URLSearchParams({ amount: '0.005', txid, asset })
  }));
  const invalidDeposit = await deposit('invalid');
  assert.equal(invalidDeposit.status, 400);
  assert.equal(invalidDeposit.headers.get('x-gridacre-form-confirmed'), null);
  assert.match(await invalidDeposit.text(), /Enter a valid transaction ID/);
  const mismatchedDeposit = await deposit(depositTxid, true, 'usdt');
  assert.equal(mismatchedDeposit.status, 400);
  assert.match(await mismatchedDeposit.text(), /Load the selected network/);
  assert.equal(depositRows.length, 0);
  const acceptedDeposit = await deposit(depositTxid);
  assert.equal(acceptedDeposit.status, 200);
  assert.equal(acceptedDeposit.headers.get('x-gridacre-form-confirmed'), '1');
  assert.equal(acceptedDeposit.headers.get('content-location'), '/dashboard/deposits?asset=btc');
  const depositReceipt = await acceptedDeposit.text();
  assert.match(depositReceipt, /<dialog[^>]*deposit-confirm[^>]*data-open-on-load/);
  assert.match(depositReceipt, /Your deposit is pending review/);
  assert.match(depositReceipt, /0\.005 <span>BTC<\/span>/);
  assert.doesNotMatch(depositReceipt, /Deposit submitted/);
  const plainDeposit = await deposit(depositTxid, false);
  assert.equal(plainDeposit.status, 303);
  assert.equal(plainDeposit.headers.get('location'), '/dashboard/deposits?asset=btc#crypto-history-title');
});

const origin = process.env.GRIDACRE_TEST_URL;
const email = process.env.GRIDACRE_TEST_EDITOR_EMAIL;
const password = process.env.GRIDACRE_TEST_EDITOR_PASSWORD;
test('Netlify and Supabase sign in, transfer images and PDFs, and save a page', { skip: !(origin && email && password) }, async () => {
  let cookies = new Map();
  async function send(path, { method = 'GET', body, contentType, signedIn = true, headers = {} } = {}) {
    const init = { method, redirect: 'manual', body, headers: { ...headers } };
    if (process.env.GRIDACRE_TEST_NETLIFY_DEV) init.headers['x-nf-passthrough'] = 'passthrough';
    if (contentType) init.headers['content-type'] = contentType;
    if (method !== 'GET' && method !== 'HEAD') init.headers.origin = origin;
    if (signedIn && cookies.size) init.headers.cookie = [...cookies.values()].join('; ');
    const response = await fetch(origin + path, init);
    for (const header of response.headers.getSetCookie()) {
      const pair = header.split(';', 1)[0];
      cookies.set(pair.split('=', 1)[0], pair);
    }
    return response;
  }
  const json = (path, body, method = 'POST', signedIn = true) => send(path, {
    method, body: JSON.stringify(body), contentType: 'application/json', signedIn
  });

  assert.match(await (await send('/admin')).text(), /Sign in to Gridacre/);
  assert.equal((await send('/api/editor')).status, 401);
  assert.equal((await send('/api/editor', { headers: { 'oai-authenticated-user-id': 'owner' } })).status, 401);
  const asset = await send('/assets/gridacre-mark.png');
  assert.equal(asset.headers.get('content-type'), 'image/png');
  const login = await send('/admin/login', {
    method: 'POST', body: new URLSearchParams({ email, password }),
    contentType: 'application/x-www-form-urlencoded'
  });
  assert.equal(login.status, 303);
  assert.equal(login.headers.getSetCookie().length, 2);
  assert.ok(login.headers.getSetCookie().every(value => /HttpOnly; Secure; SameSite=Lax/.test(value)));

  const admin = await send('/admin');
  assert.match(await admin.text(), /gridacre-upload/);
  assert.match(admin.headers.get('content-security-policy'), /connect-src 'self'/);

  const initialResponse = await send('/api/editor');
  assert.equal(initialResponse.status, 200);
  const { content, theme, revision } = await initialResponse.json();
  const slots = await (await send('/api/theme/slots?page=%2F')).json();
  const retirement = slots.find(slot => slot.label.startsWith('Retirement foreground person'));
  assert.ok(retirement);
  assert.equal((await json('/api/theme/upload', { name: 'private.pdf', type: 'application/pdf', size: 7 }, 'POST', false)).status, 401);
  assert.equal((await json('/api/theme/upload', { name: 'too-large.pdf', type: 'application/pdf', size: 26214401 })).status, 413);

  async function upload(name, type, bytes, expectedFinish = 201) {
    const started = await json('/api/theme/upload', { name, type, size: bytes.length });
    assert.equal(started.status, 201);
    const { id, uploadUrl } = await started.json();
    assert.equal((await send('/media/' + id)).status, 404);
    assert.equal((await json('/api/theme/upload/finish', { id })).status, 409);
    const cors = await fetch(uploadUrl, { method: 'OPTIONS', headers: {
      origin, 'access-control-request-method': 'PUT', 'access-control-request-headers': 'content-type,x-upsert'
    } });
    assert.ok(cors.ok);
    assert.ok(['*', origin].includes(cors.headers.get('access-control-allow-origin')));
    const uploaded = await fetch(uploadUrl, { method: 'PUT', body: bytes, headers: {
      'content-type': type, 'x-upsert': 'false', origin
    } });
    assert.ok(uploaded.ok, 'The signed transfer returns status ' + uploaded.status);
    const finish = await json('/api/theme/upload/finish', { id });
    assert.equal(finish.status, expectedFinish, 'Upload finalization: ' + await finish.clone().text());
    return { ...(await finish.json()), id, uploadUrl };
  }

  const png = await readFile(new URL('../public/assets/gridacre-mark.png', import.meta.url));
  const image = await upload('test.png', 'image/png', png);
  assert.equal(image.kind, 'image');
  const rejected = await upload('false.pdf', 'application/pdf', png, 400);
  assert.equal((await send('/media/' + rejected.id)).status, 404);

  const pdf = Buffer.alloc(25 * 1024 * 1024, 0x20);
  pdf.write('%PDF-1.7\n', 0);
  pdf.write('%%EOF\n', pdf.length - 6);
  const document = await upload('test.pdf', 'application/pdf', pdf);
  assert.equal(document.kind, 'pdf');
  const media = await (await send('/api/theme/media')).json();
  assert.ok(media.items.some(file => file.url === document.url));
  const download = await send(document.url, { signedIn: false });
  assert.equal(download.status, 307);
  const partial = await fetch(download.headers.get('location'), { headers: { range: 'bytes=0-4' } });
  assert.equal(partial.status, 206);
  assert.equal(await partial.text(), '%PDF-');
  assert.equal((await fetch(image.uploadUrl, { method: 'PUT', body: png, headers: {
    'content-type': 'image/png', 'x-upsert': 'true', origin
  } })).ok, false);

  const title = 'Gridacre ' + randomUUID();
  content.heroLead = title;
  theme.pages['/'] = { media: { [retirement.key]: image.url }, documents: [{ title: 'Test PDF', url: document.url }], copy: {} };
  theme.comparison.rows[0][2] = '42.0%';
  const draft = { page: '/', content, theme, revision };
  const preview = await json('/api/preview', draft);
  assert.equal(preview.status, 200);
  const previewHtml = await preview.text();
  for (const value of [title, image.url, document.url, '42.0%']) assert.ok(previewHtml.includes(value));
  assert.ok(!(await (await send('/')).text()).includes(title));
  const saved = await json('/api/editor', draft, 'PUT');
  assert.equal(saved.status, 200);
  assert.equal((await json('/api/editor', draft, 'PUT')).status, 409);
  const published = await (await send('/', { signedIn: false })).text();
  for (const value of [title, image.url, document.url, '42.0%']) assert.ok(published.includes(value));

  cookies.delete('__Host-gridacre-access');
  assert.equal((await send('/api/editor')).headers.getSetCookie().length, 2);
  assert.equal((await send('/admin/logout', { method: 'POST' })).status, 303);
  assert.match(await (await send('/admin')).text(), /Sign in to Gridacre/);
});

test('the replacement public website routes account entry to the existing investor backend', async () => {
  const handler = createHandler({
    SUPABASE_URL: 'https://supabase.example', SUPABASE_PUBLISHABLE_KEY: 'publishable-test',
    SUPABASE_SECRET_KEY: 'secret-test', GRIDACRE_EDITOR_EMAIL: 'editor@example.com',
    GRIDACRE_SELF_SIGNUP_ENABLED: 'true'
  });
  for (const [path, destination] of [
    ['/get-started/', '/investor/signup'], ['/login/', '/investor/login'],
    ['/dashboard/index.html', '/dashboard'], ['/users/data-room/', '/investor/login']
  ]) {
    const response = await handler(new Request('https://gridacre.example' + path));
    assert.equal(response.status, 303);
    assert.equal(response.headers.get('location'), destination);
  }
});

test('profile photos are scoped to the authenticated account and never saved to public storage',async()=>{
  const {saveProfile,readProfile,firstName} = await import('../netlify/lib/investor-profile.mjs');
  let bucket=null;
  const objects=new Map();
  const storage={
    getBucket:async()=>({data:bucket}),
    createBucket:async(name,options)=>{bucket=options;return {};},
    from:()=>({
      upload:async(key,data)=>{objects.set(key,new Blob([data]));return {};},
      download:async key=>({data:objects.get(key)})
    })
  };
  const form=photo=>new Request('https://gridacre.example/dashboard/profile',{method:'POST',
    body:new URLSearchParams({name:'Avery Taylor',photo,user_id:'different'})});
  const photo='data:image/jpeg;base64,/9j/AA==';
  assert.equal(await saveProfile(form(photo),storage,'owner'),true);
  assert.equal(bucket.public,false);
  assert.deepEqual(await readProfile(storage,'owner'),{name:'Avery',photo});
  assert.deepEqual(await readProfile(storage,'different'),{});
  assert.equal(firstName('email@example.test'), '');
  assert.equal(await saveProfile(form('data:image/svg+xml,invalid'),storage,'owner'),false);
  bucket.public=true;
  assert.equal(await saveProfile(form(photo),storage,'owner'),false);
});
