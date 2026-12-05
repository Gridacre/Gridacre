import { createHmac, timingSafeEqual } from 'node:crypto';
import { cryptoDestinations } from './crypto-destinations.mjs';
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

const signupAccountTypes = [
  { id: 'individual', label: 'Individual', icon: 'user' },
  { id: 'business-or-trust', label: 'Business or Trust', icon: 'building' }
];

function signupChoices(name, choices, selected) {
  return choices.map(choice => `<label class="signup-choice"><input type="radio" name="${name}" value="${choice.id}" required${choice.id === selected ? ' checked' : ''}>
    <span><i><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" aria-hidden="true"><use href="/assets/site-icons.svg#${choice.icon}"/></svg></i>
    <strong>${escape(choice.label)}</strong>${choice.note ? `<small>${escape(choice.note)}</small>` : ''}</span></label>`).join('');
}

function signupWizard({ email, error, adultConfirmed, accountType, funding, preview }) {
  const fundingOptions = cryptoDestinations.map(destination => ({
    id: destination.id, label: destination.asset, note: destination.network, icon: 'wallet'
  }));
  return `<section class="login magic-login signup-wizard">
<img class="signup-mark" src="/assets/gridacre-mark.png" width="48" height="48" alt="">
<h1>Create an account</h1>
${statusText('', error)}
<form action="${preview ? '/signup-inbox-preview.html' : '/investor/signup'}" method="${preview ? 'get' : 'post'}" data-signup-wizard${error ? ' data-signup-error' : ''}>
<fieldset data-signup-step><legend>Are you an individual or a business?</legend>
<div class="signup-choices">${signupChoices('account_type', signupAccountTypes, accountType)}</div></fieldset>
<fieldset data-signup-step><legend>First, please confirm the following.</legend>
<label class="login-remember signup-age"><input type="checkbox" name="adult_confirmed" value="yes" required${adultConfirmed ? ' checked' : ''}> I confirm I am 18 or older</label></fieldset>
<fieldset data-signup-step><legend>How do you plan to fund your account?</legend>
<div class="signup-choices signup-funding">${signupChoices('funding_method', fundingOptions, funding)}</div></fieldset>
<fieldset data-signup-step><legend>What’s your email address?</legend>
<p>${preview ? 'Use a sample email to try signup. This preview sends no email.' : 'We’ll email you a single-use link to open your dashboard.'}</p>
<label>Email address <input ${preview ? '' : 'name="email" '}type="email" autocomplete="email" spellcheck="false" required maxlength="254" value="${escape(email)}"></label></fieldset>
<div class="signup-actions"><button class="signup-back" type="button" data-signup-back hidden>Back</button>
<button class="action primary" type="button" data-signup-next hidden>Continue</button>
<button class="action primary" type="submit">Send magic link</button></div></form>
<p>Already registered? <a href="${preview ? '/dashboard-preview.html' : '/investor/login'}">Sign in</a></p>
</section><script src="/investor-magic.js" defer></script>`;
}

export function magicRequestPage({ signup = false, showSignup = false, message = '', error = '', email = '', adultConfirmed = false, accountType = '', funding = '', preview = false } = {}) {
  if (signup && !message) {
    return investorAccountFrame('Create an account', signupWizard({ email, error, adultConfirmed, accountType, funding, preview }));
  }
  const title = message ? 'Check your email' : 'Investor sign-in';
  const action = signup ? '/investor/signup' : '/investor/login';
  return investorAccountFrame(title, `<section class="login magic-login">
<h1>${title}</h1>
${message ? `${statusText(message, '')}<p><a href="${action}">Use a different email</a></p>` : `
<p>We’ll send you a single-use link to open your account.</p>
${statusText('', error)}
<form action="${action}" method="post">
<label>Email address <input name="email" type="email" autocomplete="email" spellcheck="false" required maxlength="254" value="${escape(email)}"></label>
<button class="action primary" type="submit">Email me a link</button></form>
${showSignup ? '<p>New to Gridacre? <a href="/investor/signup">Create an account</a></p>' : ''}`}
</section>`);
}

function confirmPage(intent, error = '', signup = false) {
  return investorAccountFrame('Open your account', `<div class="login magic-login">
<h1>Open your account</h1><p data-magic-status role="status">${intent ? (signup ? 'Opening your dashboard…' : 'Choose how long to stay signed in on this device.') : ''}</p>
${statusText('', error)}
${intent ? `<form action="${magicConfirmPath}" method="post" data-magic-confirm${signup ? ' data-magic-autocontinue' : ''}>
<input type="hidden" name="intent" value="${escape(intent)}">
<input type="hidden" name="token_hash">
${signup ? '<input type="hidden" name="remember" value="yes">' : `
<label class="login-remember"><input type="checkbox" name="remember" value="yes" checked> Keep me signed in on this device</label>
<p>Uncheck this on a shared device to limit the session to 30 minutes.</p>`}
<button class="action primary" type="submit" disabled>Continue to dashboard</button>
</form><script src="/investor-magic.js" defer></script>
<noscript><p>Enable JavaScript and reopen the link from your email to continue.</p></noscript>` : ''}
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
  </div><p><a href="${preview ? '/dashboard-preview.html' : '/dashboard'}">Back to dashboard</a></p></section>`, { preview, footer: true });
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
  function createIntent(email, signup, adultConfirmed) {
    const data = Buffer.from(JSON.stringify({
      email: hmac('email', email), signup, adultConfirmed, expires: Math.floor(Date.now() / 1000) + linkSeconds
    })).toString('base64url');
    return data + '.' + hmac('intent', data);
  }
  function readIntent(token) {
    if (!/^[\w-]{10,180}\.[\w-]{43}$/.test(token)) return null;
    const [data, signature] = token.split('.');
    if (!matches(signature, hmac('intent', data))) return null;
    try {
      const intent = JSON.parse(Buffer.from(data, 'base64url'));
      return intent.expires > Math.floor(Date.now() / 1000) && (!intent.signup || intent.adultConfirmed === true) ? intent : null;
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
      const adultConfirmed = form.get('adult_confirmed') === 'yes';
      const accountType = form.get('account_type');
      const funding = form.get('funding_method');
      const render = (error = '', message = '') => magicRequestPage({
        signup, showSignup: signupEnabled, error, message, email, adultConfirmed, accountType, funding
      });
      if (signup && !signupAccountTypes.some(option => option.id === accountType)) {
        return { html: render('Choose Individual or Business or Trust.'), status: 400 };
      }
      if (signup && !adultConfirmed) return { html: render('Confirm that you are 18 or older to create an account.'), status: 400 };
      if (signup && !cryptoDestinations.some(destination => destination.id === funding)) {
        return { html: render('Choose a crypto funding method.'), status: 400 };
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) {
        return { html: render('Enter a valid email address.'), status: 400 };
      }
      if (email === ownerEmail) return { html: render('', genericSent) };
      const callback = new URL(magicConfirmPath, origin);
      callback.searchParams.set('intent', createIntent(email, signup, signup && adultConfirmed));
      const { error } = await auth.signInWithOtp({
        email, options: {
          shouldCreateUser: signup, emailRedirectTo: callback.href,
          ...(signup ? { data: { signup_account_type: accountType, preferred_funding_method: funding } } : {})
        }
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
      await auth.signOut({ scope: 'local' });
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
