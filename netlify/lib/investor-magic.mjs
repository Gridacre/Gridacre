import { createHmac, timingSafeEqual } from 'node:crypto';
import { cryptoDestinations } from './crypto-destinations.mjs';
import { createSessionClient } from './session.mjs';
import { escape, investorAccountFrame } from './investor-dashboard-view.mjs';
import { signInButton, signInEmail, signInFrame } from './sign-in-view.mjs';

export const magicConfirmPath = '/investor/confirm';
export const manageSessionsPath = '/investor/sessions';
const challengeSeconds = 15 * 60;
const uuid = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
const genericSent = 'If this email can access Gridacre, a sign-in code is on its way. Check your inbox and spam folder.';
const invalidCode = 'This code is expired, invalid, or already used. Try again or request a new code.';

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
  return `<section class="login magic-login signup-wizard">
<img class="signup-mark" src="/assets/gridacre-mark.png" width="48" height="48" alt="">
<h1>Create an account</h1>
${statusText('', error)}
<form action="${preview ? '/signup-inbox-preview.html' : '/investor/signup'}" method="${preview ? 'get' : 'post'}" data-signup-wizard${error ? ' data-signup-error' : ''}>
<fieldset data-signup-step><legend>Are you an individual or a business?</legend>
<div class="signup-choices">${signupChoices('account_type', signupAccountTypes, accountType)}</div></fieldset>
<fieldset data-signup-step><legend>First, please confirm the following.</legend>
<label class="login-remember signup-age"><input type="checkbox" name="adult_confirmed" value="yes" required${adultConfirmed ? ' checked' : ''}> I confirm I am 18 or older</label></fieldset>
<fieldset class="signup-funding-step" data-signup-step aria-describedby="signup-funding-help"><legend>Choose a funding method</legend>
<p id="signup-funding-help">Select a currency and network for your first deposit.</p>
<div class="signup-funding">
${cryptoDestinations.map(({ id, name, asset, network }) => `<label class="signup-funding-option">
  <input type="radio" name="funding_method" value="${id}" required${id === funding ? ' checked' : ''}>
  <span class="signup-funding-row">
    <span class="signup-funding-symbol signup-funding-symbol--${id}" aria-hidden="true">${id === 'btc' ? '&#8383;' : id === 'usdt' ? 'T' : '$'}</span>
    <span class="signup-funding-currency"><strong>${escape(name)}</strong><span>${escape(asset)}</span></span>
    <span class="signup-funding-network">${escape(network)}</span>
    <span class="signup-funding-indicator" aria-hidden="true"></span>
  </span>
</label>`).join('')}
</div></fieldset>
<fieldset data-signup-step><legend>What’s your email address?</legend>
<p>${preview ? 'Use a sample email to try signup. This preview sends no email.' : 'We’ll email you a one-time code to open your dashboard.'}</p>
<label>Email address <input ${preview ? '' : 'name="email" '}type="email" autocomplete="email" spellcheck="false" required maxlength="254" value="${escape(email)}"></label></fieldset>
<div class="signup-actions"><button class="signup-back" type="button" data-signup-back hidden>Back</button>
<button class="action primary" type="button" data-signup-next hidden>Continue</button>
<button class="action primary" type="submit">Send code</button></div></form>
<p>Already registered? <a href="${preview ? '/dashboard-preview.html' : '/investor/login'}">Sign in</a></p>
</section><script src="/investor-magic.js" defer></script>`;
}

export function magicRequestPage({ signup = false, showSignup = false, message = '', error = '', email = '', adultConfirmed = false, accountType = '', funding = '', preview = false } = {}) {
  if (signup && !message) {
    return investorAccountFrame('Create an account', signupWizard({ email, error, adultConfirmed, accountType, funding, preview }));
  }
  const action = signup ? '/investor/signup' : '/investor/login';
  return signInFrame({
    title: message ? 'Check your email' : 'Investor sign-in',
    description: message ? '' : 'We’ll email you a one-time code to open your account.',
    message, error,
    form: message ? '' : `<form class="signin-form" action="${action}" method="post" data-signin-form>
      <div class="signin-field">${signInEmail(email, 'email')}</div>${signInButton('Email me a code', 'Sending code…')}</form>`,
    links: message ? `<a href="${action}">Use a different email</a>` :
      showSignup ? 'New to Gridacre? <a href="/investor/signup">Create an account</a>' : ''
  });
}

export function confirmPage({ intent = '', email = '', signup = false, error = '', message = '', remembered = false, accountType = '', funding = '' } = {}) {
  const action = signup ? '/investor/signup' : '/investor/login';
  return signInFrame({
    title: 'Check your email',
    description: intent ? 'Enter your one-time sign-in code.' : '',
    message, error,
    form: intent ? `<form class="signin-form" action="${magicConfirmPath}" method="post" data-signin-form>
      <input type="hidden" name="intent" value="${escape(intent)}">
      <input type="hidden" name="email" value="${escape(email)}">
      <input type="hidden" name="account_type" value="${escape(accountType)}">
      <input type="hidden" name="funding_method" value="${escape(funding)}">
      <div class="signin-field"><label for="signin-code">Email code</label>
      <input id="signin-code" name="code" type="text" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9]{6,10}" maxlength="10" required></div>
      <label class="signin-remember"><input type="checkbox" name="remember" value="yes"${remembered ? ' checked' : ''}> Keep me signed in on this device</label>
      ${signInButton('Verify code', 'Verifying…')}
      <button class="signin-resend" type="submit" name="resend" value="yes" data-signin-resend="Resending code…" formnovalidate>Resend code</button>
      </form>` : '',
    links: `<a href="${action}">${intent ? 'Change email' : 'Request a new code'}</a>`
  });
}

export function sessionsPage({ managed, signedOut, remembered, preview = false }) {
  return investorAccountFrame('Your sessions', `<section class="login session-screen"><h1>Your sessions</h1>
  <div class="session-card">
  <h2>This device</h2>
  <p>${managed ? (remembered ? 'This device stays signed in for up to seven days of inactivity.' : 'This session lasts up to 30 minutes.') : 'Sign in with an email code to manage trusted devices.'}</p>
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
    // Only the configured origin can request or confirm account codes.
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
      email: hmac('email', email), signup, adultConfirmed, expires: Math.floor(Date.now() / 1000) + challengeSeconds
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
      return { html: confirmPage({ error: 'Open the sign-in page to request a code.' }), status: 400 };
    }
    if (request.method !== 'POST') return { html: magicRequestPage({ error: 'Use the account form.' }), status: 405 };
    if (!request.headers.get('content-type')?.startsWith('application/x-www-form-urlencoded')) {
      return { html: magicRequestPage({ error: 'Use the account form.' }), status: 415 };
    }
    const raw = await request.text();
    if (raw.length > 4000) return { html: magicRequestPage({ error: 'Account request is too large.' }), status: 413 };
    const form = new URLSearchParams(raw);
    const { auth } = createSessionClient(url, key);
    const email = form.get('email')?.trim().toLowerCase() || '';
    const intentText = form.get('intent') || '';
    const intent = confirm ? readIntent(intentText) : null;
    const remembered = form.get('remember') === 'yes';
    if (confirm && (!intent || !matches(intent.email, hmac('email', email)))) {
      return { html: confirmPage({ error: invalidCode }), status: 400 };
    }
    if (!confirm || form.get('resend') === 'yes') {
      const signingUp = confirm ? intent.signup : signup;
      const adultConfirmed = confirm ? intent.adultConfirmed : form.get('adult_confirmed') === 'yes';
      const accountType = form.get('account_type');
      const funding = form.get('funding_method');
      const render = error => confirm
        ? confirmPage({ intent: intentText, signup: signingUp, email, error, remembered, accountType, funding })
        : magicRequestPage({ signup: signingUp, showSignup: signupEnabled, error, email, adultConfirmed, accountType, funding });
      if (signingUp && !signupEnabled) return { location: '/investor/login' };
      if (signingUp && !signupAccountTypes.some(option => option.id === accountType)) {
        return { html: render('Choose Individual or Business or Trust.'), status: 400 };
      }
      if (signingUp && !adultConfirmed) return { html: render('Confirm that you are 18 or older to create an account.'), status: 400 };
      if (signingUp && !cryptoDestinations.some(destination => destination.id === funding)) {
        return { html: render('Choose a crypto funding method.'), status: 400 };
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) {
        return { html: render('Enter a valid email address.'), status: 400 };
      }
      if (email !== ownerEmail) {
        const { error } = await auth.signInWithOtp({
          email, options: {
            shouldCreateUser: signingUp,
            ...(signingUp ? { data: { signup_account_type: accountType, preferred_funding_method: funding } } : {})
          }
        });
        if (error?.status === 429) return { html: render('Please wait before requesting another code.'), status: 429 };
        if (error && !['otp_disabled', 'user_not_found', 'user_already_exists', 'email_exists'].includes(error.code)) {
          console.error('Gridacre investor code email failed:', error.code || error.status);
          return { html: render('We could not send a code right now. Try again shortly.'), status: 503 };
        }
      }
      return { html: confirmPage({
        intent: createIntent(email, signingUp, signingUp && adultConfirmed),
        signup: signingUp, email, message: genericSent, remembered, accountType, funding
      }) };
    }

    const details = { intent: intentText, email, signup: intent.signup, remembered, accountType: form.get('account_type'), funding: form.get('funding_method') };
    const fail = (error, status = 400) => ({ html: confirmPage({ ...details, error }), status });
    const token = form.get('code')?.trim() || '';
    if (email === ownerEmail || !/^[0-9]{6,10}$/.test(token)) return fail(invalidCode);
    const { data, error } = await auth.verifyOtp({ email, token, type: 'email' });
    if (error?.status === 429) return fail('Too many attempts. Wait before trying again.', 429);
    if (error?.status >= 500) return fail('Sign-in is temporarily unavailable. Try again shortly.', 503);
    if (!data?.session || data.user?.email?.toLowerCase() !== email || !data.user?.email_confirmed_at) {
      if (data?.session) await auth.signOut({ scope: 'local' });
      return fail(invalidCode);
    }
    try {
      if (!await snapshot(data.session.access_token)) {
        if (!signupEnabled || !intent.signup) {
          await auth.signOut({ scope: 'local' });
          return fail('This email has no investor dashboard. Create an account or contact Gridacre.', 403);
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
      return fail('We could not open your dashboard. Request a new code and try again.', 503);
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
