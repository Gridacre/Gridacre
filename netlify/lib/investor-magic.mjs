import { createHmac, timingSafeEqual } from 'node:crypto';
import { createSessionClient } from './session.mjs';
import { escape, investorAccountFrame } from './investor-dashboard-view.mjs';

export const magicConfirmPath = '/investor/confirm';
export const manageSessionsPath = '/investor/sessions';
const linkSeconds = 15 * 60;
const uuid = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
const genericSent = 'If this email can access Gridacre, a sign-in link is on its way. Check your inbox and spam folder.';
const invalidLink = 'This link is expired, invalid, or already used. Request a new link to continue.';

function statusText(message, error) {
  return (message ? `<p role="status">${escape(message)}</p>` : '') +
    (error ? `<p class="notice" role="alert">${escape(error)}</p>` : '');
}

export function magicRequestPage({ signup = false, showSignup = false, message = '', error = '', email = '', name = '' } = {}) {
  const title = signup ? 'Create an account' : 'Investor sign-in';
  const action = signup ? '/investor/signup' : '/investor/login';
  return investorAccountFrame(title, `<div class="login"><h1>${title}</h1><p>We’ll send you a single-use link to open your account.</p>
${statusText(message, error)}
<form action="${action}" method="post">
${signup ? `<label>Full name <input name="name" autocomplete="name" required maxlength="120" value="${escape(name)}"></label>` : ''}
<label>Email <input name="email" type="email" autocomplete="email" required maxlength="254" value="${escape(email)}"></label>
<button class="action" type="submit">Email me a link</button></form>
${signup ? '<p>Already registered? <a href="/investor/login">Sign in</a></p>'
  : showSignup ? '<p>New to Gridacre? <a href="/investor/signup">Create an account</a></p>' : ''}</div>`);
}

function confirmPage(intent, error = '', signup = false) {
  return investorAccountFrame('Open your account', `<div class="login">
<h1>Open your account</h1><p data-magic-status>${intent ? 'Choose how long to stay signed in on this device.' : ''}</p>
${statusText('', error)}
${intent ? `<form action="${magicConfirmPath}" method="post" data-magic-confirm>
<input type="hidden" name="intent" value="${escape(intent)}">
<input type="hidden" name="token_hash">
<label class="login-remember"><input type="checkbox" name="remember" value="yes" checked> Keep me signed in on this device</label>
<p>Uncheck this on a shared device to limit the session to 30 minutes.</p>
<button class="action" type="submit" disabled>Continue to dashboard</button>
</form><script src="/investor-magic.js" defer></script>` : ''}
<p><a href="${signup ? '/investor/signup' : '/investor/login'}">Request a new link</a></p></div>`);
}

export function sessionsPage({ managed, signedOut, remembered, preview = false }) {
  return investorAccountFrame('Your sessions', `<section class="login session-screen"><h1>Your sessions</h1>
  <div class="session-card">
  <h2>This device</h2>
  <p>${managed ? (remembered ? 'This device stays signed in for up to seven days of inactivity.' : 'This session lasts up to 30 minutes.') : 'Sign in with an email link to manage trusted devices.'}</p>
  ${signedOut ? '<p role="status">Other devices have been signed out.</p>' : ''}
  ${managed ? `<form action="${manageSessionsPath}" method="post"><button class="action primary" type="submit"${preview ? ' disabled' : ''}>Sign out other devices</button></form>` : ''}
  <form action="/investor/logout" method="post"><button class="text-link" type="submit"${preview ? ' disabled' : ''}>Sign out on this device</button></form>
  </div><p><a href="${preview ? '/dashboard-phone.html' : '/dashboard'}">Back to dashboard</a></p></section>`);
}

// Read session_id only after Supabase has verified the matching user and access token.
export function tokenSessionId(access) {
  try {
    const { session_id } = JSON.parse(Buffer.from(access.split('.')[1], 'base64url'));
    return uuid.test(session_id) ? session_id : null;
  } catch {
    return null;
  }
}

export function createInvestorMagic({ url, key, secretKey, ownerEmail, siteUrl, signupEnabled, snapshot, enrollSignup }) {
  const service = () => createSessionClient(url, secretKey);
  let origin;
  try {
    const site = new URL(siteUrl);
    if (site.protocol === 'https:' && !site.username && !site.password && site.pathname === '/' && !site.search && !site.hash) origin = site.origin;
  } catch {
    // This feature is configured explicitly so email links always return to the correct host.
  }
  function hmac(purpose, value) {
    return createHmac('sha256', secretKey).update('gridacre-magic:' + purpose + ':').update(value).digest('base64url');
  }
  function matches(a, b) {
    const first = Buffer.from(a);
    const second = Buffer.from(b);
    return first.length === second.length && timingSafeEqual(first, second);
  }
  function createIntent(email, signup) {
    const data = Buffer.from(JSON.stringify({
      email: hmac('email', email), signup, expires: Math.floor(Date.now() / 1000) + linkSeconds
    })).toString('base64url');
    return data + '.' + hmac('intent', data);
  }
  function readIntent(token) {
    if (!/^[\w-]{10,180}\.[\w-]{43}$/.test(token)) return null;
    const [data, signature] = token.split('.');
    if (!matches(signature, hmac('intent', data))) return null;
    try {
      const intent = JSON.parse(Buffer.from(data, 'base64url'));
      return intent.expires > Math.floor(Date.now() / 1000) ? intent : null;
    } catch {
      return null;
    }
  }
  async function check(query) {
    const { data, error } = await query;
    if (error) throw error;
    return data;
  }
  async function handle(request, path) {
    const confirm = path === magicConfirmPath;
    const signup = path === '/investor/signup';
    const read = request.method === 'GET' || request.method === 'HEAD';
    const address = new URL(request.url);
    if (!origin || address.origin !== origin) {
      return { html: magicRequestPage({ error: 'Open Gridacre on its primary website address to sign in.' }), status: 503 };
    }
    if (signup && !signupEnabled) return { location: '/investor/login' };
    if (read) {
      if (!confirm) return { html: magicRequestPage({ signup, showSignup: signupEnabled }) };
      const token = address.searchParams.get('intent') || '';
      const intent = readIntent(token);
      return { html: intent ? confirmPage(token, '', intent.signup) : confirmPage('', invalidLink), status: intent ? 200 : 400 };
    }
    if (request.method !== 'POST') return { html: magicRequestPage({ error: 'Use the account form.' }), status: 405 };
    if (!request.headers.get('content-type')?.startsWith('application/x-www-form-urlencoded')) {
      return { html: magicRequestPage({ error: 'Use the account form.' }), status: 415 };
    }
    const raw = await request.text();
    if (raw.length > 4000) return { html: magicRequestPage({ error: 'Account request is too large.' }), status: 413 };
    const form = new URLSearchParams(raw);
    const { auth } = createSessionClient(url, key);
    if (!confirm) {
      const email = form.get('email')?.trim().toLowerCase() || '';
      const name = form.get('name')?.trim() || '';
      const render = (error = '', message = '') => magicRequestPage({ signup, showSignup: signupEnabled, error, message, email, name });
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254 || (signup && (!name || name.length > 120))) {
        return { html: render(signup ? 'Enter your name and a valid email address.' : 'Enter a valid email address.'), status: 400 };
      }
      if (email === ownerEmail) return { html: render('', genericSent) };
      const callback = new URL(magicConfirmPath, origin);
      callback.searchParams.set('intent', createIntent(email, signup));
      const { error } = await auth.signInWithOtp({
        email, options: { shouldCreateUser: signup, emailRedirectTo: callback.href, ...(signup ? { data: { full_name: name } } : {}) }
      });
      if (error?.status === 429) return { html: render('Please wait before requesting another link.'), status: 429 };
      if (error && !['otp_disabled', 'user_not_found', 'user_already_exists', 'email_exists'].includes(error.code)) {
        console.error('Gridacre magic link email failed:', error.code || error.status);
        return { html: render('We could not send a link right now. Try again shortly.'), status: 503 };
      }
      return { html: render('', genericSent) };
    }

    const intent = readIntent(form.get('intent') || '');
    const token = form.get('token_hash') || '';
    if (!intent || !/^(?:[a-f0-9]{56}|[a-f0-9]{64})$/i.test(token)) return { html: confirmPage('', invalidLink, intent?.signup), status: 400 };
    const { data, error } = await auth.verifyOtp({ token_hash: token, type: 'email' });
    if (error?.status >= 500) {
      return { html: confirmPage('', 'Sign-in is temporarily unavailable. Try again shortly.', intent.signup), status: 503 };
    }
    const email = data.user?.email?.toLowerCase();
    if (!data.session || !email || email === ownerEmail || !data.user?.email_confirmed_at || !matches(intent.email, hmac('email', email))) {
      if (data.session) await auth.signOut({ scope: 'local' });
      return { html: confirmPage('', invalidLink, intent.signup), status: 400 };
    }
    const remembered = form.get('remember') === 'yes';
    try {
      if (!await snapshot(data.session.access_token)) {
        if (!signupEnabled || !intent.signup) {
          await auth.signOut({ scope: 'local' });
          return { html: confirmPage('', 'This email has no investor dashboard. Create an account or contact Gridacre.', signupEnabled), status: 403 };
        }
        await enrollSignup(data.user);
      }
      const id = tokenSessionId(data.session.access_token);
      if (!id) throw new Error('Missing Auth session identifier');
      await check(service().from('gridacre_investor_sessions').insert({ session_id: id, user_id: data.user.id, remembered }));
      return { location: '/dashboard', session: data.session, remembered };
    } catch (failure) {
      console.error('Gridacre magic session failed:', failure.code || failure.status || failure.name);
      return { html: confirmPage('', 'We could not open your dashboard. Request a new link and try again.', intent.signup), status: 503 };
    }
  }

  async function touch(access, user) {
    const id = tokenSessionId(access);
    if (!id || user.email?.toLowerCase() === ownerEmail) return null;
    const remembered = await check(service().rpc('gridacre_touch_investor_session', { p_session_id: id, p_user_id: user.id }));
    return typeof remembered === 'boolean' ? { id, userId: user.id, remembered } : null;
  }
  async function revoke(session, others) {
    const rows = service().from('gridacre_investor_sessions').delete().eq('user_id', session.userId);
    await check(others ? rows.neq('session_id', session.id) : rows.eq('session_id', session.id));
  }

  return { handle, touch, revoke };
}
