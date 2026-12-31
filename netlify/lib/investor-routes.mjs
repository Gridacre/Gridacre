import { formConfirmed, wantsFormFeedback } from './form-feedback.mjs';
import { solarCatalog } from './solar-model.mjs';
import { investorIdentity, identityPath } from './investor-identity.mjs';
import { handleIraTransfer, iraTransferBody, iraTransferPath } from './ira-wallet.mjs';
import { firstName, readProfile, saveProfile } from './investor-profile.mjs';
import { renderHandoffDashboard, openPortfolioPage } from './handoff-view.mjs';
import { recurringPath, recurringRequest } from './recurring-investments.mjs';
import { dividendReinvestmentRequest, dividendsPath, isDividendPreferenceSave, saveDividendReinvestment } from './dividend-reinvestment.mjs';
import { handleOrders, ordersPath } from './wallet-orders.mjs';
import { earningsBody, earningsPath, submitCashRequest, withdrawalBody } from './manual-earnings.mjs';
import { createInvestorMagic, magicConfirmPath, magicRequestPage, manageSessionsPath, sessionsPage } from './investor-magic.mjs';
import { createSessionClient, readCookie, cookieSecurity } from './session.mjs';
import { cryptoDepositBody } from './investor-crypto-view.mjs';
import { cryptoDestinations } from './crypto-destinations.mjs';
import { submitCryptoDeposit } from './crypto-deposit-request.mjs';
import { depositReceiptPath } from './deposit-email.mjs';
import { investorLightPage, lightInvestorRoutes } from './investor-light-view.mjs';
import { investorActivityCsv, investorLoginPage, investorSignupPage, investorVerifyPage, recentAccountActivity } from './investor-dashboard-view.mjs';

const accessName = '__Host-gridacre-investor-access';
const refreshName = '__Host-gridacre-investor-refresh';
const withdrawalReceiptName = '__Host-gridacre-withdrawal-receipt';
const depositReceiptName = '__Host-gridacre-deposit-receipt';
const receiptId = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
const routes = new Set([...Object.keys(lightInvestorRoutes), '/dashboard/open-portfolios', '/dashboard/profile', identityPath, earningsPath, '/api/investor-session', '/dashboard/activity.csv', '/investor/login', '/investor/logout', '/investor/signup', '/investor/verify-email', magicConfirmPath, manageSessionsPath]);
const magicRoutes = new Set(['/investor/signup', '/investor/login', magicConfirmPath]);
const magicPageHeaders = { 'referrer-policy': 'strict-origin' };
const missingRpc = new Set(['PGRST202', '42883']);
const privateHeaders = {
  'cache-control': 'private, no-store',
  'x-content-type-options': 'nosniff',
  'referrer-policy': 'same-origin',
  'x-robots-tag': 'noindex, nofollow',
  'content-security-policy': "default-src 'none'; style-src 'self'; font-src 'self'; script-src 'self'; img-src 'self' https://res.cloudinary.com; connect-src 'self'; form-action 'self'; frame-src https://tawk.to; frame-ancestors 'none'; base-uri 'none'"
};

function sessionCookies(session, remembered = true) {
  const limit = remembered ? 604800 : 1800;
  return [
    accessName + '=' + session.access_token + '; Max-Age=' + Math.min(session.expires_in, limit) + cookieSecurity,
    refreshName + '=' + session.refresh_token + '; Max-Age=' + limit + cookieSecurity
  ];
}

function forgetSession() {
  return [accessName, refreshName].map(name => name + '=; Max-Age=0' + cookieSecurity);
}

function reply(request, body, status, type = 'text/html; charset=utf-8', extra = {}, cookies = []) {
  const headers = new Headers({ ...privateHeaders, 'content-type': type, ...extra });
  for (const cookie of cookies) headers.append('set-cookie', cookie);
  return new Response(request.method === 'HEAD' ? null : body, { status, headers });
}

function redirect(request, location, cookies = []) {
  return reply(request, null, 303, 'text/plain; charset=utf-8', { location }, cookies);
}

function confirmedRedirect(request, location, cookies) {
  return wantsFormFeedback(request)
    ? reply(request, JSON.stringify({ location }), 200, 'application/json; charset=utf-8', formConfirmed, cookies)
    : redirect(request, location, cookies);
}

function redirectAfterSignIn(request, cookies) {
  const id = readCookie(request,withdrawalReceiptName);
  const asset = readCookie(request,depositReceiptName);
  const location = receiptId.test(id || '') ? earningsPath + '?view=withdraw&request=' + id :
    cryptoDestinations.some(item => item.id === asset) ? depositReceiptPath(asset) : '/dashboard';
  const session = [...cookies];
  if (id) session.push(withdrawalReceiptName + '=; Max-Age=0' + cookieSecurity);
  if (asset) session.push(depositReceiptName + '=; Max-Age=0' + cookieSecurity);
  return confirmedRedirect(request, location, session);
}

export function isInvestorRoute(path) {
  return routes.has(path);
}

export function hasInvestorCookie(request) {
  return Boolean(readCookie(request, accessName) || readCookie(request, refreshName));
}

async function authenticate(request, auth, magic) {
  const access = readCookie(request, accessName);
  if (access) {
    const { data } = await auth.getUser(access);
    if (data.user?.email_confirmed_at) {
      const browser = magic ? await magic.touch(access, data.user) : null;
      return magic && !browser ? null : { access, userId: data.user.id, metadata:data.user.user_metadata, browser, cookies: [] };
    }
  }
  const refresh = readCookie(request, refreshName);
  if (!refresh) return null;
  const { data } = await auth.refreshSession({ refresh_token: refresh });
  if (!data.session || !data.user?.email_confirmed_at) return null;
  const checked = data.session.access_token;
  const browser = magic ? await magic.touch(checked, data.user) : null;
  return magic && !browser ? null : { access: checked, userId: data.user.id, metadata:data.user.user_metadata, browser, cookies: sessionCookies(data.session, browser?.remembered) };
}

const sentMessage = 'If you can register with this email, a code is on its way. Check your inbox and spam folder.';
const retryDelay = 'Please wait at least a minute before requesting another code.';
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const existingEmail = new Set(['email_exists', 'user_already_exists', 'email_address_not_authorized']);
function validEmail(email) {
  return email.length <= 254 && emailPattern.test(email);
}

export function createInvestorRoutes(url, key, { cryptoEnabled = false, earningsEnabled = false, ordersEnabled = false, recurringEnabled = false, dividendReinvestmentEnabled = false, iraEnabled = false, signupEnabled = false, passwordless = false, siteUrl, secretKey, ownerEmail, loadCalculatorRate, loadPortfolioSettings } = {}) {
  const dashboardFeatures = { crypto: cryptoEnabled, earnings: earningsEnabled, orders: ordersEnabled, recurring: recurringEnabled, ira: iraEnabled };

  function isSelfSignup(user) {
    return Boolean(user?.email && user.email.toLowerCase() !== ownerEmail && user.app_metadata?.gridacre_signup === true);
  }

  async function enrollSignup(user) {
    const service = createSessionClient(url, secretKey);
    const { error } = await service.from('gridacre_investors').upsert({ user_id: user.id }, { onConflict: 'user_id', ignoreDuplicates: true });
    if (error) throw error;
  }

  async function snapshot(access) {
    const client = createSessionClient(url, key, access);
    const { data, error } = await client.rpc('gridacre_investor_snapshot');
    if (error) throw error;
    return data;
  }

  const magic = passwordless ? createInvestorMagic({
    url, key, secretKey, ownerEmail, siteUrl, signupEnabled, snapshot, enrollSignup
  }) : null;

  return async function handleInvestor(request, path) {
    const method = request.method;
    const read = method === 'GET' || method === 'HEAD';
    if (path === '/api/investor-session') {
      if (!read) return reply(request, 'Method not allowed.', 405, 'text/plain; charset=utf-8');
      const session = hasInvestorCookie(request) ? await authenticate(request, createSessionClient(url, key).auth, magic) : null;
      return reply(request, JSON.stringify({ signedIn: Boolean(session) }), 200, 'application/json; charset=utf-8', {}, session?.cookies);
    }
    const isMagicPage = magic && magicRoutes.has(path);
    if (!read && request.headers.get('origin') !== new URL(request.url).origin) {
      if (isMagicPage) {
        return reply(request, magicRequestPage({
          signup: path === '/investor/signup' && signupEnabled,
          showSignup: signupEnabled,
          error: 'Open gridacre.xyz directly in your browser, then request a new code.'
        }), 403, undefined, magicPageHeaders);
      }
      return reply(request, 'Open the investor site to continue.', 403, 'text/plain; charset=utf-8');
    }
    if (isMagicPage) {
      if (read && path === '/investor/login' && hasInvestorCookie(request)) {
        const current = await authenticate(request, createSessionClient(url, key).auth, magic);
        if (current) return redirectAfterSignIn(request,current.cookies);
      }
      const outcome = await magic.handle(request, path);
      if (outcome.session && outcome.location === '/dashboard') {
        return redirectAfterSignIn(request,sessionCookies(outcome.session,outcome.remembered));
      }
      if (outcome.location) return redirect(request, outcome.location, outcome.session
        ? sessionCookies(outcome.session, outcome.remembered) : []);
      return reply(request, outcome.html, outcome.status || 200, undefined, outcome.confirmed && wantsFormFeedback(request) ? { ...magicPageHeaders, ...formConfirmed } : magicPageHeaders);
    }
    if (path === magicConfirmPath || (magic && path === '/investor/verify-email')) return redirect(request, '/investor/login');
    const { auth } = createSessionClient(url, key);

    if (path === '/investor/signup' || path === '/investor/verify-email') {
      const signup = path === '/investor/signup';
      if (!signupEnabled) return read
        ? reply(request, null, 302, undefined, { location: signup ? '/dashboard' : '/investor/login' })
        : reply(request, 'Account registration is unavailable.', 403);
      if (read) return reply(request, signup ? investorSignupPage() : investorVerifyPage(), 200);
      if (method !== 'POST') return reply(request, 'Method not allowed.', 405);
      if (!request.headers.get('content-type')?.startsWith('application/x-www-form-urlencoded')) {
        return reply(request, 'Use the account form.', 415);
      }
      const body = await request.text();
      if (body.length > 5000) return reply(request, 'Account request is too large.', 413);
      const form = new URLSearchParams(body);
      const email = form.get('email')?.trim().toLowerCase() || '';
      const name = form.get('name')?.trim() || '';
      const pageError = (error, status = 400) => reply(request, signup
        ? investorSignupPage({ error, email, name })
        : investorVerifyPage({ error, email }), status);
      if (!validEmail(email)) return pageError('Enter a valid email address.');
      const sent = () => reply(request, investorVerifyPage({ email, message: sentMessage }), 200, undefined, wantsFormFeedback(request) ? formConfirmed : {});

      if (signup) {
        const password = form.get('password') || '';
        if (!name || name.length > 120 || password.length < 12 || Buffer.byteLength(password) > 72) {
          return pageError('Enter your full name and a password of at least 12 characters and at most 72 bytes.');
        }
        if (email === ownerEmail) return sent();
        const { data, error } = await auth.signUp({ email, password, options: { data: { full_name: name } } });
        if (error) {
          if (existingEmail.has(error.code)) return sent();
          if (error.status === 429) return pageError(retryDelay, 429);
          if (error.code === 'weak_password') return pageError('Choose a stronger password and try again.');
          console.error('Gridacre signup failed:', error.code || error.status || error.name);
          return pageError('We could not start registration right now. Try again shortly.', 503);
        }
        if (data.session) {
          await auth.signOut({ scope: 'local' });
          console.error('Gridacre signup requires Supabase email confirmation.');
          return pageError('Email verification is unavailable right now. Please contact Gridacre.', 503);
        }
        // Supabase returns an obfuscated user without identities for an existing confirmed address.
        // Mark only accounts that were created with confirmation pending.
        if (data.user?.identities?.length && !data.user.email_confirmed_at) {
          const service = createSessionClient(url, secretKey);
          const { error: markError } = await service.auth.admin.updateUserById(data.user.id, { app_metadata: { gridacre_signup: true } });
          if (markError) {
            console.error('Gridacre signup setup failed:', markError.code || markError.status || markError.name);
            return pageError('We could not finish setting up your account. Try signing up again shortly.', 503);
          }
        }
        return sent();
      }

      const action = form.get('action');
      if (action === 'resend') {
        if (email === ownerEmail) return sent();
        const { error } = await auth.resend({ type: 'signup', email });
        if (error?.status === 429) return pageError(retryDelay, 429);
        if (error?.status >= 500) {
          console.error('Gridacre resend failed:', error.code || error.status || error.name);
          return pageError('The email service is unavailable right now. Try again shortly.', 503);
        }
        return sent();
      }
      const code = form.get('code')?.trim() || '';
      if (action !== 'verify' || !/^[0-9]{6,10}$/.test(code)) return pageError('Enter the numeric code from your email.');
      if (email === ownerEmail) return pageError('This code could not be verified. Request a new code or try signing in.');
      const { data, error } = await auth.verifyOtp({ type: 'signup', email, token: code });
      if (error?.status === 429) return pageError('Too many attempts. Wait a minute and try again.', 429);
      if (error?.status >= 500) {
        console.error('Gridacre email verification failed:', error.code || error.status || error.name);
        return pageError('Email verification is temporarily unavailable. Try again shortly.', 503);
      }
      if (!data.session || !data.user?.email_confirmed_at || !isSelfSignup(data.user)) {
        if (data.session) await auth.signOut({ scope: 'local' });
        return pageError('This code could not be verified. Request a new code or try signing in.');
      }
      try {
        await enrollSignup(data.user);
      } catch (enrollmentError) {
        console.error('Gridacre investor enrollment failed:', enrollmentError.code || enrollmentError.status || enrollmentError.name);
        return pageError('Your email is verified. Sign in to finish setting up your dashboard.', 503);
      }
      return redirectAfterSignIn(request,sessionCookies(data.session));
    }

    if (path === '/investor/login') {
      if (read) return reply(request, investorLoginPage({ signup: signupEnabled }), 200);
      if (method !== 'POST') return reply(request, 'Method not allowed.', 405);
      if (!request.headers.get('content-type')?.startsWith('application/x-www-form-urlencoded')) {
        return reply(request, 'Use the investor sign-in form.', 415);
      }
      const body = await request.text();
      if (body.length > 5000) return reply(request, 'Sign-in request is too large.', 413);
      const form = new URLSearchParams(body);
      const email = form.get('email')?.trim().toLowerCase();
      const password = form.get('password');
      const failure = () => reply(request, investorLoginPage({ error: 'Check your email and password and try again.', email: email?.slice(0, 254), signup: signupEnabled }), 401);
      if (!email || email.length > 254 || !password || password.length > 512) return failure();
      const { data } = await auth.signInWithPassword({ email, password });
      if (!data.session || !data.user?.email_confirmed_at) return failure();
      // Account access is decided by the database, independently of the editor login.
      const profile = await snapshot(data.session.access_token);
      if (!profile && isSelfSignup(data.user)) {
        try {
          await enrollSignup(data.user);
        } catch (error) {
          console.error('Gridacre investor enrollment failed:', error.code || error.status || error.name);
          return reply(request, investorLoginPage({
            error: 'Your dashboard is temporarily unavailable. Try signing in again shortly.', signup: signupEnabled
          }), 503);
        }
      } else if (!profile) {
        await auth.signOut({ scope: 'local' });
        return reply(request, investorLoginPage({
          error: 'This account does not have an investor profile. Contact Gridacre to activate access.', signup: signupEnabled
        }), 403, undefined, {}, forgetSession());
      }
      return redirectAfterSignIn(request,sessionCookies(data.session));
    }

    if (path === '/investor/logout') {
      if (method !== 'POST') return reply(request, 'Method not allowed.', 405);
      const session = await authenticate(request, auth, magic);
      if (session) {
        if (session.browser) await magic.revoke(session.browser, false);
        const client = createSessionClient(url, key, session.access);
        await client.auth.admin.signOut(session.access, 'local');
      }
      return confirmedRedirect(request, '/investor/login', [...forgetSession(), withdrawalReceiptName + '=; Max-Age=0' + cookieSecurity]);
    }
    if (path === manageSessionsPath) {
      if (!read && method !== 'POST') return reply(request, 'Method not allowed.', 405);
      const session = await authenticate(request, auth, magic);
      if (!session) return redirect(request, '/investor/login', forgetSession());
      if (method === 'POST') {
        if (!session.browser) return reply(request, sessionsPage({ managed: false, features: dashboardFeatures }), 400);
        await magic.revoke(session.browser, true);
        const client = createSessionClient(url, key, session.access);
        const { error } = await client.auth.admin.signOut(session.access, 'others');
        if (error) console.error('Gridacre provider session revocation failed:', error.code || error.status);
        return confirmedRedirect(request, manageSessionsPath + '?signed-out=1', session.cookies);
      }
      const account = await snapshot(session.access);
      return reply(request, sessionsPage({
        activityRows: account ? recentAccountActivity(account, { limit: 3 }).rows : '',
        features: dashboardFeatures, managed: Boolean(session.browser), remembered: session.browser?.remembered,
        signedOut: new URL(request.url).searchParams.get('signed-out') === '1'
      }), 200, undefined, {}, session.cookies);
    }
    const depositRoute = path === '/dashboard/deposits';
    const dividendSave = path === dividendsPath && dividendReinvestmentEnabled && isDividendPreferenceSave(request);
    if (!read && (!(path === '/dashboard/profile' || depositRoute || path === identityPath || path === earningsPath || path === ordersPath || path === recurringPath || path === iraTransferPath || path === dividendsPath && dividendReinvestmentEnabled) || method !== 'POST')) return reply(request, 'Method not allowed.', 405);
    const session = await authenticate(request, auth, magic);
    if (!session) {
      const cookies = hasInvestorCookie(request) ? forgetSession() : [];
      if (dividendSave) return reply(request, JSON.stringify({error:'Sign in again to change dividend reinvestment.'}), 401, 'application/json; charset=utf-8', {}, cookies);
      if (read && path === earningsPath) {
        const params = new URL(request.url).searchParams;
        const id = params.get('request');
        if (params.get('view') === 'withdraw' && receiptId.test(id || '')) {
          cookies.push(withdrawalReceiptName + '=' + id + '; Max-Age=1800' + cookieSecurity);
          cookies.push(depositReceiptName + '=; Max-Age=0' + cookieSecurity);
        }
      }
      if (method === 'GET' && depositRoute && cryptoEnabled) {
        const params = new URL(request.url).searchParams;
        const asset = params.get('asset');
        if (params.get('receipt') === '1' && cryptoDestinations.some(item => item.id === asset)) {
          cookies.push(depositReceiptName + '=' + asset + '; Max-Age=1800' + cookieSecurity);
          cookies.push(withdrawalReceiptName + '=; Max-Age=0' + cookieSecurity);
        }
      }
      return redirect(request,'/investor/login',cookies);
    }
    if (dividendSave) {
      const client = createSessionClient(url, key, session.access);
      const {data:profile, error} = await client.from('gridacre_investors').select('user_id').eq('user_id', session.userId).maybeSingle();
      if (error) throw error;
      const result = profile
        ? await saveDividendReinvestment(request, createSessionClient(url, secretKey), session.userId, { ira:iraEnabled })
        : {status:403, body:{error:'This account does not have an investor profile.'}};
      return reply(request, JSON.stringify(result.body), result.status, 'application/json; charset=utf-8', {}, session.cookies);
    }
    if (path === '/dashboard/performance') return redirect(request, '/dashboard', session.cookies);
    const data = await snapshot(session.access);
    if (!data) return reply(request, investorLoginPage({
      error: 'This account does not have an investor profile. Contact Gridacre to activate access.', forbidden: true
    }), 403, undefined, {}, forgetSession());
    data.dashboardFeatures = dashboardFeatures;
    if (path === '/dashboard/open-portfolios') {
      const settings = loadPortfolioSettings ? await loadPortfolioSettings().catch(() => null) : {};
      return reply(request, openPortfolioPage(data, settings), 200, undefined, {}, session.cookies);
    }
    if (path === '/dashboard/profile') {
      if (read) return redirect(request, '/dashboard', session.cookies);
      const saved = await saveProfile(request, createSessionClient(url,secretKey).storage,session.userId).catch(() => false);
      return saved ? confirmedRedirect(request,'/dashboard',session.cookies) :
        reply(request, JSON.stringify({error:'Unable to save your profile. Please try again.'}),400,'application/json',{},session.cookies);
    }
    if (path === identityPath) {
      const result = await investorIdentity(request, createSessionClient(url, secretKey), session.userId, { features: dashboardFeatures, activityRows: recentAccountActivity(data, { limit: 3 }).rows });
      return result.location ? confirmedRedirect(request, result.location, session.cookies)
        : reply(request, result.html, result.status, undefined, {}, session.cookies);
    }
    if (path === iraTransferPath) {
      if (!iraEnabled) return reply(request, 'IRA transfers are unavailable.', 404, 'text/plain; charset=utf-8', {}, session.cookies);
      const client = createSessionClient(url, key, session.access);
      const { data:wallet, error } = await client.rpc('gridacre_wallet_with_earnings');
      if (error) throw error;
      if (wallet?.ira === undefined) return reply(request, 'IRA transfers are unavailable.', 503, 'text/plain; charset=utf-8', {}, session.cookies);
      const result = await handleIraTransfer(request, client, createSessionClient(url, secretKey), session.userId);
      if (result.location) return confirmedRedirect(request, result.location, session.cookies);
      const body = iraTransferBody(wallet, result);
      return reply(request, investorLightPage(data, { screen:'iraTransfer', iraBody:body }), result.status, undefined, {}, session.cookies);
    }
    if (path === recurringPath) {
      const client = createSessionClient(url,key,session.access);
      const service = createSessionClient(url,secretKey);
      const result = await recurringRequest(request,client,service,session.userId,recurringEnabled);
      if (result.location) return confirmedRedirect(request,result.location,session.cookies);
      return reply(request,investorLightPage(data,{screen:'recurring',recurringBody:result.body}),result.status,undefined,{},session.cookies);
    }
    if (path === ordersPath || path === '/dashboard/offerings') {
      const index = path === '/dashboard/offerings';
      const params = new URL(request.url).searchParams;
      if (read && (index || (!params.has('view') && !params.has('receipt') && !params.has('portfolio') && params.get('funding') !== 'ira'))) {
        if (ordersEnabled) {
          const client = createSessionClient(url, key, session.access);
          const { data: wallet, error } = await client.rpc('gridacre_wallet_with_earnings');
          if (error) throw error;
          data.cash_balances = { ...data.cash_balances, cash: wallet.reconciled ? wallet.cash : null };
        } else {
          data.cash_balances = { ...data.cash_balances, cash: null };
        }
        const settings = index && loadPortfolioSettings ? await loadPortfolioSettings().catch(() => null) : {};
        return reply(request, investorLightPage(data,{screen:index ? 'offerings' : 'build', settings}), 200, undefined, {}, session.cookies);
      }
      const client = createSessionClient(url, key, session.access);
      const result = await handleOrders(request, client, createSessionClient(url, secretKey), session.userId, ordersEnabled, iraEnabled);
      if (result.location) return confirmedRedirect(request, result.location, session.cookies);
      return reply(request, investorLightPage(data, { screen: 'build', orderBody: result.body }), result.status || 200, undefined, {}, session.cookies);
    }
    if (path === earningsPath) {
      if (!earningsEnabled) return reply(request, 'Earnings and withdrawals are unavailable.', 404);
      const client = createSessionClient(url, key, session.access);
      let notice = '';
      const params = new URL(request.url).searchParams;
      let withdraw = params.get('view') === 'withdraw';
      let confirmedWithdrawal;
      if (method === 'POST') {
        const result = await submitCashRequest(request, client, createSessionClient(url, secretKey), session.userId);
        withdraw = result.kind === 'withdrawal';
        if (!result.error) {
          if (withdraw && wantsFormFeedback(request)) confirmedWithdrawal = result.id;
          else return confirmedRedirect(request, earningsPath + (withdraw ? '?view=withdraw&request=' + result.id : '?submitted=' + result.kind), session.cookies);
        }
        notice = result.error;
      }
      const { data: earnings, error } = await client.rpc('gridacre_earnings_dashboard');
      if (error) throw error;
      const id = confirmedWithdrawal || params.get('request');
      if (withdraw && receiptId.test(id || '') && !earnings.requests.some(row => row.id === id)) {
        const receipt = await client.rpc('gridacre_withdrawal_receipt',{ p_id:id });
        if (receipt.error && !missingRpc.has(receipt.error.code)) throw receipt.error;
        if (receipt.data) earnings.requests.push(receipt.data);
      }
      const message = notice || (params.get('submitted') === 'payout' ? 'Payout credited to your wallet.' : params.get('submitted') === 'reinvest' ? 'Dividends reinvested.' : '');
      const body = withdraw ? withdrawalBody(earnings, { notice, requestId:id }) : earningsBody(earnings, message, Boolean(notice), { portfolios:data.portfolios });
      const feedback = confirmedWithdrawal ? { ...formConfirmed, 'content-location': earningsPath + '?view=withdraw&request=' + id } : {};
      return reply(request, investorLightPage(data, { screen: 'earnings', earningsBody: body }), notice ? 400 : 200, undefined, feedback, session.cookies);
    }
    data.manual_earnings = earningsEnabled;
    const screen = lightInvestorRoutes[path];
    if (screen === 'calculator' && loadCalculatorRate) {
      try {
        data.calculatorMonthlyRate = await loadCalculatorRate();
      } catch (error) {
        console.error('Gridacre calculator settings unavailable:', error?.code || error?.name);
      }
    }
    if (['home', 'wallet', 'portfolio', 'dividends', 'activity', 'historical'].includes(screen) || path === '/dashboard/activity.csv') {
      const client = createSessionClient(url, key, session.access);
      const dividendSettings = screen === 'dividends' && dividendReinvestmentEnabled;
      const showDividendSettings = dividendSettings && (!read || new URL(request.url).searchParams.get('view') === 'reinvestment');
      const [{ data: wallet, error }, earnings, schedules, reinvestment] = await Promise.all([
        client.rpc(earningsEnabled ? 'gridacre_wallet_with_earnings' : 'gridacre_wallet_activity'),
        ['home', 'wallet'].includes(screen) && earningsEnabled ? client.rpc('gridacre_earnings_dashboard') : null,
        screen === 'home' && recurringEnabled ? client.rpc('gridacre_monthly_plans_for_investor') : null,
        showDividendSettings
          ? dividendReinvestmentRequest(request, client, createSessionClient(url, secretKey), session.userId, { ira:iraEnabled }) : null
      ]);
      if (dividendSettings) data.dividendReinvestmentAvailable = true;
      if (reinvestment?.location) return redirect(request, reinvestment.location, session.cookies);
      if (reinvestment) data.dividendReinvestment = reinvestment;
      if (earnings?.error && !missingRpc.has(earnings.error.code)) throw earnings.error;
      if (schedules?.error && !missingRpc.has(schedules.error.code)) throw schedules.error;
      if (earnings?.data) data.earnings_summary = earnings.data;
      if (schedules?.data) data.upcoming_investments = schedules.data;
      if (schedules?.error) {
        data.upcoming_investments_unavailable = true;
      }
      if (iraEnabled && ['home','wallet'].includes(screen) && wallet?.ira === undefined) {
        data.dashboardFeatures = { ...dashboardFeatures, ira:false, iraNeedsSetup:true };
      }
      if (!error && wallet) {
        data.cash_balances = { ...data.cash_balances, cash: wallet.cash };
        if (iraEnabled && wallet.ira !== undefined) data.cash_balances.ira_cash = wallet.ira;
        data.cash_activity = wallet.deposits;
        data.cash_reconciliation_needed = !wallet.reconciled;
      } else {
        if (error && !missingRpc.has(error.code)) throw error;
        if (cryptoEnabled || earningsEnabled) {
          data.cash_balances = { ...data.cash_balances, cash: null };
          data.cash_reconciliation_needed = true;
          data.cash_activity_unavailable = true;
          if (path === '/dashboard/activity.csv') return reply(request,
            'Wallet activity needs the current Supabase migrations. Contact Gridacre for help.',
            503, 'text/plain; charset=utf-8', {}, session.cookies);
        }
      }
    }
    if (path === '/dashboard/activity.csv') {
      return reply(request, investorActivityCsv(data), 200, 'text/csv; charset=utf-8', {
        'content-disposition': 'attachment; filename="gridacre-account-activity.csv"'
      }, session.cookies);
    }
    const params = new URL(request.url).searchParams;
    if (depositRoute) {
      const client = createSessionClient(url, key, session.access);
      const selected = params.get('asset');
      const destination = cryptoDestinations.find(item => item.id === selected);
      let result = { status: 200 };
      let location;
      if (!read) {
        if (!cryptoEnabled) return reply(request, 'Crypto deposits are unavailable.', 503);
        result = await submitCryptoDeposit(request, client, destination);
        if (result.status === 413 || result.status === 415) return reply(request, result.message, result.status);
        if (result.submitted) {
          location = '/dashboard/deposits?asset=' + destination.id;
          if (!wantsFormFeedback(request)) return redirect(request, location + '#crypto-history-title', session.cookies);
        }
      }
      let rows = [];
      if (cryptoEnabled) {
        const { data, error } = await client.from('gridacre_crypto_deposits')
          .select('id,asset,txid,status,credited_cents,created_at,reported_amount').order('created_at', { ascending:false }).limit(50);
        if (error) throw error;
        rows = data;
        if (result.submitted && !rows.some(row => row.asset === selected && row.txid === result.submitted)) {
          const { data: deposit, error: receiptError } = await client.from('gridacre_crypto_deposits')
            .select('status,reported_amount').eq('asset', selected).eq('txid', result.submitted).maybeSingle();
          if (receiptError) throw receiptError;
          result.submittedDeposit = deposit;
        }
      }
      const depositBody = await cryptoDepositBody({ selected, enabled: cryptoEnabled, rows, ...result });
      const feedback = location ? { ...formConfirmed, 'content-location': location } : {};
      return reply(request, investorLightPage(data, { screen, depositBody }), result.status, undefined, feedback, session.cookies);
    }
    const savedProfile = ['home','wallet'].includes(screen) && secretKey
      ? readProfile(createSessionClient(url,secretKey).storage,session.userId) : {};
    if (['home', 'wallet', 'assets', 'project', 'impact'].includes(screen)) {
      try {
        data.solarCatalog = await solarCatalog(createSessionClient(url, secretKey));
      } catch (error) {
        console.error('Gridacre solar catalog unavailable:', error?.code || 'unknown');
      }
    }
    if (screen === 'home' || screen === 'wallet') {
      const profile = await savedProfile;
      const meta = session.metadata || {};
      profile.name ||= firstName(meta.first_name,meta.given_name,meta.full_name,meta.name,meta.display_name);
      const html = renderHandoffDashboard(data, {
        wallet: screen === 'wallet',
        account: params.get('account'),
        features: data.dashboardFeatures, profile
      });
      const policy = privateHeaders['content-security-policy']
        .replace("img-src 'self'", "img-src 'self' data:");
      return reply(request, html, 200, undefined, { 'content-security-policy': policy }, session.cookies);
    }
    const requestedPage = Number(params.get('page'));
    const page = Number.isSafeInteger(requestedPage) && requestedPage > 0 ? requestedPage : 1;
    const html = investorLightPage(data, { screen, page, cryptoEnabled, selected: params.get('account'), asset: params.get('asset'), assetPortfolio: params.get('portfolio') });
    const policy = data.solarCatalog ? privateHeaders['content-security-policy']
      .replace("img-src 'self'", "img-src 'self' " + new URL(url).origin) : undefined;
    return reply(request, html, data.dividendReinvestment?.status ?? 200, undefined, policy ? { 'content-security-policy': policy } : {}, session.cookies);
  };
}
