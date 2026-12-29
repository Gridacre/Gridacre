const escape = value => String(value ?? '').replace(/[&<>"']/g, char => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
})[char]);

const arrow = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 12h15m-6-6 6 6-6 6"/></svg>';

export function signInButton(text, pending) {
  return `<button class="signin-submit" type="submit" data-signin-pending="${escape(pending)}"><span>${escape(text)}</span><span class="signin-submit-icon" aria-hidden="true">${arrow}</span><span class="signin-spinner" aria-hidden="true"></span></button>`;
}

export function signInEmail(value = '', autocomplete = 'username') {
  return `<label for="signin-email">Email address</label><input id="signin-email" name="email" type="email" autocomplete="${autocomplete}" inputmode="email" autocapitalize="none" spellcheck="false" maxlength="254" value="${escape(value)}" required>`;
}

export function signInPassword() {
  return `<label for="signin-password">Password</label><div class="signin-password">
  <input id="signin-password" name="password" type="password" autocomplete="current-password" maxlength="512" required>
  <button type="button" data-signin-show aria-controls="signin-password" hidden>Show</button></div>`;
}

export function signInFrame({ title, description = '', error = '', message = '', form = '', links = '' }) {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow">
<title>${escape(title)}${title.endsWith('Gridacre') ? '' : ' | Gridacre'}</title>
<link rel="icon" href="/assets/gridacre-mark.png"><link rel="stylesheet" href="/support/sign-in.css"><script src="/support/sign-in.js" defer></script>
</head><body class="signin">
<div class="signin-shell">
  <div class="signin-image" aria-hidden="true"><img src="/assets/impact-landscape.webp" alt="" width="1440" height="810" decoding="async"></div>
  <div class="signin-side">
    <header class="signin-header"><a href="/" aria-label="Gridacre homepage"><img src="/assets/gridacre-wordmark-dark.webp" alt="" width="130" height="31"></a></header>
    <main class="signin-card" id="main">
      <h1>${escape(title)}</h1>
      ${description ? `<p class="signin-description">${escape(description)}</p>` : ''}
      ${message ? `<p class="signin-notice" role="status">${escape(message)}</p>` : ''}
      ${error ? `<p class="signin-notice signin-error" role="alert" tabindex="-1">${escape(error)}</p>` : ''}
      ${form}
      <p class="signin-visually-hidden" data-signin-progress role="status"></p>
      ${links ? `<div class="signin-links">${links}</div>` : ''}
    </main>
    <nav class="signin-footer" aria-label="Sign-in links"><a href="/">Back to Home Page</a><a href="/privacy-policy">Privacy policy</a></nav>
  </div>
</div>
</body></html>`;
}

export function adminSignInPage({ email = '', error = '' } = {}) {
  return signInFrame({
    title: 'Sign in to Gridacre',
    description: 'Use your admin account to manage Gridacre.',
    error,
    form: `<form class="signin-form" action="/admin/login" method="post" data-signin-form>
      <div class="signin-field">${signInEmail(email)}</div><div class="signin-field">${signInPassword()}</div>
      ${signInButton('Sign in', 'Signing in…')}</form>`
  });
}
