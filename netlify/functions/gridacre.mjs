import { adminOrders, adminOrdersPath } from '../lib/wallet-orders.mjs';
import { adminEarnings, adminEarningsPath } from '../lib/manual-earnings.mjs';
import { adminInvestors, adminInvestorsPath } from '../lib/admin-investors.mjs';
import worker, { filePattern, isEditorPath } from '../../dist/server/index.js';
import { createInvestorRoutes, hasInvestorCookie, isInvestorRoute } from '../lib/investor-routes.mjs';
import { investorChat, investorControls, investorOverlays } from '../lib/investor-navigation.mjs';
import { createStores } from '../lib/store.mjs';
import { createSessionClient, currentEditor, expiredCookies, ownerUser, sessionCookies } from '../lib/session.mjs';

export const config = { path: '/*', preferStatic: true };

const privateHeaders = {
  'cache-control': 'no-store',
  'x-content-type-options': 'nosniff',
  'referrer-policy': 'same-origin'
};

function json(value, status = 200) {
  return Response.json(value, { status, headers: privateHeaders });
}

function redirect(location, status = 303, cookies = []) {
  const response = new Response(null, { status, headers: { ...privateHeaders, location } });
  for (const cookie of cookies) response.headers.append('set-cookie', cookie);
  return response;
}

function loginPage(error = '', method = 'GET', status = 200) {
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow">
<title>Sign in to Gridacre</title><link rel="stylesheet" href="/style.css"><link rel="stylesheet" href="/theme.css"></head>
<body class="editor theme-editor"><main>
<h1>Sign in to Gridacre</h1><p>Use your editor account to manage this site.</p>
<form action="/admin/login" method="post" class="theme-login">
${error ? '<p role="alert">' + error + '</p>' : ''}
<label>Email <input name="email" type="email" autocomplete="username" required maxlength="254"></label>
<label>Password <input name="password" type="password" autocomplete="current-password" required maxlength="512"></label>
<button class="cta green" type="submit">Sign in</button>
</form><p><a href="/">Return to homepage</a></p></main></body></html>`;
  return new Response(method === 'HEAD' ? null : html, { status, headers: {
    ...privateHeaders, 'content-type': 'text/html; charset=utf-8',
    'content-security-policy': "default-src 'self'; style-src 'self'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'"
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
  if (email !== ownerEmail || !password) return loginPage(message, request.method, 401);
  const { data } = await auth.signInWithPassword({ email, password });
  if (!data.session || !ownerUser(data.user, ownerEmail)) return loginPage(message, request.method, 401);
  return redirect('/admin', 303, sessionCookies(data.session));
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
  response.headers.set('content-security-policy', path === '/admin'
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
  const recurringEnabled = ordersEnabled && env.GRIDACRE_RECURRING_ENABLED === 'true';
  const operationsPaths = new Set([adminInvestorsPath, adminEarningsPath, adminOrdersPath]);
  const investorRoute = createInvestorRoutes(supabaseUrl, publishableKey, {
    cryptoEnabled: env.GRIDACRE_CRYPTO_DEPOSITS_ENABLED === 'true', signupEnabled, earningsEnabled, ordersEnabled, recurringEnabled,
    passwordless: env.GRIDACRE_PASSWORDLESS_ENABLED === 'true', siteUrl: env.GRIDACRE_SITE_URL, secretKey, ownerEmail
  });
  return async function handle(request) {
    if (!supabaseUrl || !publishableKey || !secretKey || !ownerEmail) {
      return json({ error: 'Gridacre needs its Supabase and editor environment variables. See the setup guide.' }, 503);
    }

    try {
      const url = new URL(request.url);
      const path = url.pathname.replace(/\/$/, '') || '/';
      const method = request.method;
      const read = method === 'GET' || method === 'HEAD';
      if (isInvestorRoute(path)) return await investorRoute(request, path);
      const serviceClient = createSessionClient(supabaseUrl, secretKey);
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
        if (!editor.authorized && operationsPaths.has(path) && read) return redirect('/admin');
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
      if (path === adminInvestorsPath) {
        response = await adminInvestors(request, serviceClient);
      } else if (path === adminEarningsPath) {
        response = await adminEarnings(request, serviceClient, earningsEnabled);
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
      signedMediaPolicy(response, new URL(supabaseUrl).origin, path);
      if (!editor.cookies.length) return response;
      const updated = new Response(response.body, response);
      for (const cookie of editor.cookies) updated.headers.append('set-cookie', cookie);
      return updated;
    } catch (error) {
      console.error('Gridacre request failed:', error?.code || error?.status || error?.name || 'unknown');
      return json({ error: 'Unable to complete the request. Check the site configuration and try again.' }, 500);
    }
  };
}

export default createHandler();
