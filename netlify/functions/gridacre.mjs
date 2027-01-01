import {manager,adminArticles,publicArticles} from '../lib/articles.mjs';
import {formsPath,publicForm} from '../lib/public-forms.mjs';
import {applicationsPath,adminApplications} from '../lib/admin-applications.mjs';
import { formConfirmed, wantsFormFeedback } from '../lib/form-feedback.mjs';
import { adminCalculator, adminCalculatorPath, calculatorRate } from '../lib/calculator-settings.mjs';
import { adminSolarProjects, adminSolarProjectsPath, publicSolarProjects, publicSolarProjectsPath, publicSolarProjectPath } from '../lib/solar-admin.mjs';
import { adminIdentity, adminIdentityPath } from '../lib/investor-identity.mjs';
import { dashboardRedirects } from '../lib/dashboard-paths.mjs';
import { archivedSlugs, maintenanceMode, notFoundPage, unavailablePage } from '../../dist/server/status-pages.js';
import { adminOrders, adminOrdersPath } from '../lib/wallet-orders.mjs';
import { adminEarnings, adminEarningsPath } from '../lib/manual-earnings.mjs';
import { adminInvestors, adminInvestorsPath } from '../lib/admin-investors.mjs';
import worker, { filePattern, getPublicSettings, isEditorPath } from '../../dist/server/index.js';
import { createInvestorRoutes, hasInvestorCookie, isInvestorRoute } from '../lib/investor-routes.mjs';
import { investorChat, investorControls, investorOverlays } from '../lib/investor-navigation.mjs';
import { createStores } from '../lib/store.mjs';
import { adminSignInPage } from '../lib/sign-in-view.mjs';
import { createSessionClient, currentEditor, expiredCookies, ownerUser, sessionCookies } from '../lib/session.mjs';
import { supportInboxData, supportInboxDataPath, supportInboxPage, supportInboxPath, supportVisitorPath, visitorSupport } from '../lib/support-chat.mjs';

export const config = { path: '/*', preferStatic: true };

const handoffAuthRoutes = new Map([
  ['/get-started', '/investor/signup'], ['/get-started/index.html', '/investor/signup'],
  ['/login', '/investor/login'], ['/login/index.html', '/investor/login'],
  ...dashboardRedirects, ['/users/data-room', '/investor/login'],
  ['/users/data-room/index.html', '/investor/login']
]);

const retiredWebinars = new Set([
  '/quarterly-webinars', '/quarterly-webinars/index.html',
  '/2024-q3-investor-webinar-recap', '/2024-q3-investor-webinar-recap/index.html'
]);

const privateHeaders = {
  'cache-control': 'no-store',
  'x-content-type-options': 'nosniff',
  'referrer-policy': 'same-origin'
};

function json(value, status = 200) {
  return Response.json(value, { status, headers: privateHeaders });
}

function wantsPage(request) {
  const path = new URL(request.url).pathname;
  return ['GET', 'HEAD'].includes(request.method) && /\btext\/html\b/i.test(request.headers.get('accept') || '') &&
    !/^\/(?:api|assets|media)\//.test(path) && !/\.[\w]+$/.test(path.replace(/\.html$/, ''));
}

function statusPage(request, status) {
  const headers = {
    ...privateHeaders,
    'content-type': 'text/html; charset=utf-8',
    'content-security-policy': "default-src 'none'; style-src 'unsafe-inline'; img-src data:; frame-ancestors 'none'; base-uri 'none'"
  };
  if (status === 503) headers['retry-after'] = '300';
  return new Response(request.method === 'HEAD' ? null : status === 404 ? notFoundPage : unavailablePage, { status, headers });
}

function formatPageError(request, response) {
  if (!wantsPage(request)) return response;
  if (response.status === 404 || (response.status >= 500 && !response.headers.get('content-type')?.startsWith('text/html'))) {
    return statusPage(request, response.status);
  }
  return response;
}

function redirect(location, status = 303, cookies = []) {
  const response = new Response(null, { status, headers: { ...privateHeaders, location } });
  for (const cookie of cookies) response.headers.append('set-cookie', cookie);
  return response;
}

function loginPage(error = '', method = 'GET', status = 200, email = '') {
  return new Response(method === 'HEAD' ? null : adminSignInPage({ error, email }), { status, headers: {
    ...privateHeaders, 'content-type': 'text/html; charset=utf-8',
    'content-security-policy': "default-src 'none'; style-src 'self'; script-src 'self'; img-src 'self'; font-src 'self'; connect-src 'self'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'"
  } });
}

async function signIn(request, auth, ownerEmail) {
  if (!request.headers.get('content-type')?.startsWith('application/x-www-form-urlencoded')) {
    return json({ error: 'Use the sign-in form to continue.' }, 415);
  }
  const body = await request.text();
  if (body.length > 5000) return json({ error: 'Sign-in request is too large.' }, 413);
  const form = new URLSearchParams(body);
  const email = form.get('email')?.trim().toLowerCase();
  const password = form.get('password');
  const message = 'Sign-in failed. Check your email and password.';
  if (email !== ownerEmail || !password) return loginPage(message, request.method, 401, email?.slice(0, 254));
  const { data } = await auth.signInWithPassword({ email, password });
  if (!data.session || !ownerUser(data.user, ownerEmail)) return loginPage(message, request.method, 401, email?.slice(0, 254));
  if (wantsFormFeedback(request)) {
    const response = json({ location: '/admin/visual' });
    response.headers.set('x-gridacre-form-confirmed', formConfirmed['x-gridacre-form-confirmed']);
    for (const cookie of sessionCookies(data.session)) response.headers.append('set-cookie', cookie);
    return response;
  }
  return redirect('/admin/visual', 303, sessionCookies(data.session));
}

async function handleUpload(request, path, stores) {
  if (!request.headers.get('content-type')?.startsWith('application/json')) {
    return json({ error: 'Expected a JSON upload request.' }, 415);
  }
  const body = await request.text();
  if (body.length > 5000) return json({ error: 'Upload request is too large.' }, 413);
  let input;
  try { input = JSON.parse(body); } catch { return json({ error: 'Invalid JSON.' }, 400); }
  if (!input || typeof input !== 'object' || Array.isArray(input)) return json({ error: 'Invalid upload.' }, 400);
  const outcome = path.endsWith('/finish')
    ? await stores.finishUpload(input.id)
    : await stores.startUpload(input);
  if (outcome.error) return json({ error: outcome.error }, outcome.status);
  return json(outcome.item || outcome, 201);
}

function signedMediaPolicy(response, supabaseOrigin, path) {
  const policy = response.headers.get('content-security-policy');
  if (!policy) return;
  const scoped = policy.replace("img-src 'self'", "img-src 'self' " + supabaseOrigin);
  response.headers.set('content-security-policy', (path === '/admin' || path === '/admin/visual' || path === adminSolarProjectsPath)
    ? scoped + "; connect-src 'self' " + supabaseOrigin
    : scoped);
}

export function createHandler(env = process.env) {
  const supabaseUrl = env.SUPABASE_URL?.trim();
  const publishableKey = env.SUPABASE_PUBLISHABLE_KEY?.trim();
  const secretKey = env.SUPABASE_SECRET_KEY?.trim();
  const ownerEmail = env.GRIDACRE_EDITOR_EMAIL?.trim().toLowerCase();
  const signupEnabled = env.GRIDACRE_SELF_SIGNUP_ENABLED === 'true';
  const earningsEnabled = env.GRIDACRE_MANUAL_EARNINGS_ENABLED === 'true';
  const ordersEnabled = earningsEnabled && env.GRIDACRE_WALLET_ORDERS_ENABLED === 'true';
  const iraEnabled = ordersEnabled && env.GRIDACRE_IRA_LEDGER_ENABLED === 'true';
  const recurringEnabled = ordersEnabled && env.GRIDACRE_RECURRING_ENABLED === 'true';
  const dividendReinvestmentEnabled = ordersEnabled && env.GRIDACRE_DIVIDEND_REINVESTMENT_ENABLED === 'true';
  const operationsPaths = new Set([manager, applicationsPath, adminIdentityPath, adminInvestorsPath, adminEarningsPath, adminOrdersPath, adminSolarProjectsPath, adminCalculatorPath, supportInboxPath, supportInboxDataPath]);
  const investorRoute = createInvestorRoutes(supabaseUrl, publishableKey, {
    cryptoEnabled: env.GRIDACRE_CRYPTO_DEPOSITS_ENABLED === 'true', signupEnabled, earningsEnabled, ordersEnabled, recurringEnabled, dividendReinvestmentEnabled, iraEnabled,
    passwordless: env.GRIDACRE_PASSWORDLESS_ENABLED === 'true', siteUrl: env.GRIDACRE_SITE_URL, secretKey, ownerEmail,
    loadCalculatorRate: () => calculatorRate(createStores(createSessionClient(supabaseUrl, secretKey)).contentStore),
    loadPortfolioSettings: () => getPublicSettings(createStores(createSessionClient(supabaseUrl, secretKey)).contentStore)
  });
  return async function handle(request, context) {
    const pathname = new URL(request.url).pathname.replace(/\/$/, '');
    if (maintenanceMode) {
      return wantsPage(request) ? statusPage(request, 503)
        : request.method === 'HEAD' ? new Response(null, { status: 503, headers: { ...privateHeaders, 'retry-after': '300' } })
          : Response.json({ error: 'Gridacre is temporarily unavailable.' }, { status: 503, headers: { ...privateHeaders, 'retry-after': '300' } });
    }
    if (request.method === 'GET' || request.method === 'HEAD') {
      if (retiredWebinars.has(pathname)) return redirect('/', 302);
      if (pathname === '/films' || pathname === '/films/index.html') {
        return wantsPage(request) ? statusPage(request, 404) : json({ error: 'Page not found.' }, 404);
      }
    }
    if (!supabaseUrl || !publishableKey || !secretKey || !ownerEmail) {
      return formatPageError(request, json({ error: 'Gridacre needs its Supabase and editor environment variables. See the setup guide.' }, 503));
    }

    try {
      const url = new URL(request.url);
      const path = url.pathname.replace(/\/$/, '') || '/';
      const method = request.method;
      const read = method === 'GET' || method === 'HEAD';
      if (read && dividendReinvestmentEnabled && path === '/account/dividend-reinvestment') {
        return redirect('/dashboard/dividends?view=reinvestment', 302);
      }
      if (read && handoffAuthRoutes.has(path)) {
        const destination = handoffAuthRoutes.get(path);
        return destination === '/investor/signup' && !signupEnabled
          ? redirect('/dashboard', 302)
          : redirect(destination + (dashboardRedirects.has(path) ? url.search : ''));
      }
      if (isInvestorRoute(path)) return formatPageError(request, await investorRoute(request, path));
      const serviceClient = createSessionClient(supabaseUrl, secretKey);
      if (path === '/articles' || path.startsWith('/articles/') || path === '/api/articles-enabled' || path === '/sitemap.xml') {
        const production = ['gridacre.xyz','www.gridacre.xyz'].includes(url.hostname) && env.CONTEXT === 'production';
        return formatPageError(request,await publicArticles(request,serviceClient,production));
      }
      if (archivedSlugs.includes(path.replace(/\/index\.html$/, '')))return statusPage(request,404);
      if (path === formsPath) return await publicForm(request,serviceClient,context?.ip,secretKey);
      if (path === publicSolarProjectsPath || path === publicSolarProjectPath) {
        return formatPageError(request, await publicSolarProjects(request, serviceClient, new URL(supabaseUrl).origin));
      }
      if (path === supportVisitorPath) return await visitorSupport(request, serviceClient, context?.ip, secretKey);
      const stores = createStores(serviceClient);
      let editor = { authorized: false, cookies: [] };

      if (path === '/admin/login' || path === '/admin/logout' || operationsPaths.has(path) || isEditorPath(path)) {
        if (!read && request.headers.get('origin') !== url.origin) {
          return json({ error: 'Open the editor on this site to continue.' }, 403);
        }
        const { auth } = createSessionClient(supabaseUrl, publishableKey);
        if (path === '/admin/login') {
          if (read) return redirect('/admin');
          if (method !== 'POST') return json({ error: 'Method not allowed.' }, 405);
          return await signIn(request, auth, ownerEmail);
        }
        editor = await currentEditor(request, auth, ownerEmail);
        if (path === '/admin/logout') {
          if (method !== 'POST') return json({ error: 'Method not allowed.' }, 405);
          if (editor.access) await serviceClient.auth.admin.signOut(editor.access, 'local');
          return redirect('/admin', 303, expiredCookies());
        }
        if (!editor.authorized && ((operationsPaths.has(path) && path !== supportInboxDataPath) || path === '/admin/visual') && read) return redirect('/admin');
        if (!editor.authorized) return path === '/admin' && read
          ? loginPage('', method)
          : json({ error: 'Sign in to the editor and try again.' }, 401);
      }

      const mediaMatch = filePattern.exec(path);
      if (mediaMatch && read) {
        const location = await stores.mediaUrl(mediaMatch[1]);
        return location ? redirect(location, 307) : json({ error: 'File unavailable.' }, 404);
      }

      let response;
      if (path === manager) {
        response = await adminArticles(request,serviceClient);
      } else if (path === applicationsPath) {
        response = await adminApplications(request,serviceClient,ownerEmail);
      } else if (path === supportInboxPath) {
        response = read ? supportInboxPage(request) : json({ error: 'Method not allowed.' }, 405);
      } else if (path === supportInboxDataPath) {
        response = await supportInboxData(request, serviceClient);
      } else if (path === adminIdentityPath) {
        response = await adminIdentity(request, serviceClient);
      } else if (path === adminInvestorsPath) {
        response = await adminInvestors(request, serviceClient, { dividendOperator:dividendReinvestmentEnabled ? ownerEmail : '', dividendIra:iraEnabled });
      } else if (path === adminCalculatorPath) {
        response = await adminCalculator(request, stores.contentStore);
      } else if (path === adminEarningsPath) {
        response = await adminEarnings(request, serviceClient, earningsEnabled, ownerEmail);
      } else if (path === adminSolarProjectsPath) {
        response = await adminSolarProjects(request, serviceClient, { mediaOrigin: new URL(supabaseUrl).origin });
      } else if (path === adminOrdersPath) {
        response = await adminOrders(request, serviceClient, ordersEnabled);
      } else if (path === '/api/theme/upload' || path === '/api/theme/upload/finish') {
        response = method === 'POST' ? await handleUpload(request, path, stores) : json({ error: 'Method not allowed.' }, 405);
      } else if (path === '/api/theme/media' && method === 'POST') {
        response = json({ error: 'Use the direct upload from the editor.' }, 405);
      } else {
        response = await worker.fetch(request, { ...stores, editorAuthorized: editor.authorized, directUploads: true, investorPortal: true, investorSignup: signupEnabled, investorSignedIn: hasInvestorCookie(request),
          investorNavigation: { controls: investorControls, chat: investorChat, overlays: investorOverlays({ walletPage: '/dashboard/wallet' }) } });
      }
      if (method === 'POST' && operationsPaths.has(path) && response.status === 303 &&
          request.headers.get('x-gridacre-form-feedback') === '1' && response.headers.get('location')?.startsWith('/admin')) {
        response = new Response(JSON.stringify({location:response.headers.get('location')}),{
          headers:{'content-type':'application/json','cache-control':'no-store','x-gridacre-form-confirmed':'1'}
        });
      }
      response = formatPageError(request, response);
      signedMediaPolicy(response, new URL(supabaseUrl).origin, path);
      if (!editor.cookies.length) return response;
      const updated = new Response(response.body, response);
      for (const cookie of editor.cookies) updated.headers.append('set-cookie', cookie);
      return updated;
    } catch (error) {
      console.error('Gridacre request failed:', error?.code || error?.status || error?.name || 'unknown');
      return formatPageError(request, json({ error: 'Unable to complete the request. Check the site configuration and try again.' }, 500));
    }
  };
}

export default createHandler();
