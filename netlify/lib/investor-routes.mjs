import { createSessionClient, readCookie, cookieSecurity } from './session.mjs';
import { investorLightPage, lightInvestorRoutes } from './investor-light-view.mjs';
import { investorActivityCsv, investorDashboardPage, investorLoginPage } from './investor-dashboard-view.mjs';

const accessName = '__Host-gridacre-investor-access';
const refreshName = '__Host-gridacre-investor-refresh';
const routes = new Set([...Object.keys(lightInvestorRoutes), '/dashboard/activity.csv', '/investor/login', '/investor/logout']);
const privateHeaders = {
  'cache-control': 'private, no-store',
  'x-content-type-options': 'nosniff',
  'referrer-policy': 'same-origin',
  'x-robots-tag': 'noindex, nofollow',
  'content-security-policy': "default-src 'none'; style-src 'self'; font-src 'self'; script-src 'self'; img-src 'self'; connect-src 'self'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'"
};

function sessionCookies(session) {
  return [
    accessName + '=' + session.access_token + '; Max-Age=' + session.expires_in + cookieSecurity,
    refreshName + '=' + session.refresh_token + '; Max-Age=604800' + cookieSecurity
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

export function isInvestorRoute(path) {
  return routes.has(path);
}

export function hasInvestorCookie(request) {
  return Boolean(readCookie(request, accessName) || readCookie(request, refreshName));
}

async function authenticate(request, auth) {
  const access = readCookie(request, accessName);
  if (access) {
    const { data } = await auth.getUser(access);
    if (data.user?.email_confirmed_at) return { access, cookies: [] };
  }
  const refresh = readCookie(request, refreshName);
  if (!refresh) return null;
  const { data } = await auth.refreshSession({ refresh_token: refresh });
  if (!data.session || !data.user?.email_confirmed_at) return null;
  return { access: data.session.access_token, cookies: sessionCookies(data.session) };
}

export function createInvestorRoutes(url, key) {
  async function snapshot(access) {
    const client = createSessionClient(url, key, access);
    const { data, error } = await client.rpc('gridacre_investor_snapshot');
    if (error) throw error;
    return data;
  }

  return async function handleInvestor(request, path) {
    const method = request.method;
    const read = method === 'GET' || method === 'HEAD';
    if (!read && request.headers.get('origin') !== new URL(request.url).origin) {
      return reply(request, 'Open the investor site to continue.', 403, 'text/plain; charset=utf-8');
    }
    const { auth } = createSessionClient(url, key);

    if (path === '/investor/login') {
      if (read) return reply(request, investorLoginPage(), 200);
      if (method !== 'POST') return reply(request, 'Method not allowed.', 405);
      if (!request.headers.get('content-type')?.startsWith('application/x-www-form-urlencoded')) {
        return reply(request, 'Use the investor sign-in form.', 415);
      }
      const body = await request.text();
      if (body.length > 5000) return reply(request, 'Sign-in request is too large.', 413);
      const form = new URLSearchParams(body);
      const email = form.get('email')?.trim().toLowerCase();
      const password = form.get('password');
      const failure = () => reply(request, investorLoginPage({ error: 'Check your email and password and try again.' }), 401);
      if (!email || email.length > 254 || !password || password.length > 512) return failure();
      const { data } = await auth.signInWithPassword({ email, password });
      if (!data.session || !data.user?.email_confirmed_at) return failure();
      // Account access is decided by the database, independently of the editor login.
      if (!await snapshot(data.session.access_token)) {
        await auth.signOut({ scope: 'local' });
        return reply(request, investorLoginPage({
          error: 'This account does not have an investor profile. Contact Gridacre to activate access.'
        }), 403, undefined, {}, forgetSession());
      }
      return redirect(request, '/dashboard', sessionCookies(data.session));
    }

    if (path === '/investor/logout') {
      if (method !== 'POST') return reply(request, 'Method not allowed.', 405);
      const session = await authenticate(request, auth);
      if (session) {
        const client = createSessionClient(url, key, session.access);
        await client.auth.admin.signOut(session.access, 'local');
      }
      return redirect(request, '/investor/login', forgetSession());
    }
    if (!read) return reply(request, 'Method not allowed.', 405);
    const session = await authenticate(request, auth);
    if (!session) return redirect(request, '/investor/login', hasInvestorCookie(request) ? forgetSession() : []);
    const data = await snapshot(session.access);
    if (!data) return reply(request, investorLoginPage({
      error: 'This account does not have an investor profile. Contact Gridacre to activate access.', forbidden: true
    }), 403, undefined, {}, forgetSession());
    if (path === '/dashboard/activity.csv') {
      return reply(request, investorActivityCsv(data), 200, 'text/csv; charset=utf-8', {
        'content-disposition': 'attachment; filename="gridacre-account-activity.csv"'
      }, session.cookies);
    }
    const params = new URL(request.url).searchParams;
    const page = Number(params.get('page'));
    const screen = lightInvestorRoutes[path];
    const html = screen === 'dark'
      ? investorDashboardPage(data, { page: Number.isSafeInteger(page) && page > 0 ? page : 1, lightLink: '/dashboard' })
      : investorLightPage(data, { screen, selected: params.get('account'), asset: params.get('asset') });
    return reply(request, html, 200, undefined, {}, session.cookies);
  };
}
