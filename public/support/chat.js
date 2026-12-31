const property = '6b1407fc349af03d0653f013/1k933udom';
const embedUrl = 'https://embed.tawk.to/' + property;
const directUrl = 'https://tawk.to/chat/' + property + '?layout=modern';
const supportPage = '/support/live.html';
const greetingKey = 'gridacre-support-greeting-seen-v2';
const greetingDelay = 12000;
const meetingLabel = /^(?:book|schedule) (?:a |an )?(?:meeting|call)\b/i;
const webinarPath = /webinar/i;
const currentDomain = location.origin;
const routesWithFullNavigation = /^\/(?:liquidity|dashboard|merged-preview)(?:[/.]|$)/i;
const isPrivatePage = window.top !== window || /^\/(?:admin|dashboard|investor|login|get-started)(?:[/.]|$)/i.test(location.pathname)
  || /(?:access_token|refresh_token|token_hash|code)=/i.test(location.search + location.hash);
const openOnArrival = location.pathname === supportPage && new URLSearchParams(location.search).get('open') === '1';

const support = document.createElement('div');
support.className = 'gridacre-chat';
support.innerHTML = `<button type="button" class="gridacre-chat-greeting" aria-label="Hi! How can we help you?" hidden>
  <span class="gridacre-chat-line"><span>Hi!</span></span>
  <span class="gridacre-chat-line"><span>How can we help you?</span></span>
</button>
<button class="gridacre-chat-toggle" type="button" aria-label="Open Gridacre support chat">
  <svg aria-hidden="true" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"><path d="M5 4h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H9l-6 4V6a2 2 0 0 1 2-2Z"/><path d="M7 9h10M7 13h7"/></svg>
</button>
<dialog class="gridacre-chat-alternative" aria-label="Gridacre Support">
  <button type="button" class="gridacre-chat-close" aria-label="Close chat">×</button>
</dialog>`;
document.body.append(support);

const toggle = support.querySelector('.gridacre-chat-toggle');
const greeting = support.querySelector('.gridacre-chat-greeting');
const alternative = support.querySelector('.gridacre-chat-alternative');
const close = alternative.querySelector('button');

close.addEventListener('click', () => alternative.close());
alternative.addEventListener('close', () => {
  requested = false;
  toggle.hidden = false;
  toggle.focus({ preventScroll: true });
});
let requested = openOnArrival;
let ready = false;
let failed = false;
let useFallback = false;
let loadTimer;
let greetingTimer;
let greeted = false;
let remaining = greetingDelay;
let visibleSince;

function greetingRemembered() {
  try { return sessionStorage.getItem(greetingKey) === '1'; } catch { return false; }
}

function hideGreeting() {
  window.clearTimeout(greetingTimer);
  greeting.hidden = true;
  greeted = true;
  try { sessionStorage.setItem(greetingKey, '1'); } catch {}
}

function scheduleGreeting() {
  window.clearTimeout(greetingTimer);
  if (visibleSince !== undefined) remaining -= performance.now() - visibleSince;
  visibleSince = undefined;
  if (document.hidden || requested || isPrivatePage || greeted || greetingRemembered()) return;
  visibleSince = performance.now();
  greetingTimer = window.setTimeout(() => {
    visibleSince = undefined;
    hideGreeting();
    greeting.hidden = false;
  }, Math.max(0, remaining));
}

function showFallback() {
  useFallback = true;
  if (ready) window.Tawk_API.hideWidget();
  if (!alternative.querySelector('iframe')) {
    const frame = document.createElement('iframe');
    frame.title = 'Gridacre Support on Tawk.to';
    frame.referrerPolicy = 'no-referrer';
    frame.src = directUrl;
    alternative.append(frame);
  }
  toggle.removeAttribute('aria-busy');
  toggle.hidden = true;
  if (!alternative.open) alternative.showModal();
}

function openChat() {
  hideGreeting();
  requested = true;
  if (isPrivatePage || failed || useFallback) return showFallback();
  if (!ready) {
    toggle.setAttribute('aria-busy', 'true');
    return;
  }
  window.Tawk_API.showWidget();
  window.Tawk_API.maximize();
}

function loadWidget() {
  const api = window.Tawk_API = window.Tawk_API || {};
  const hideWhenClosed = () => {
    if (ready) api.hideWidget();
    if (useFallback) return;
    requested = false;
    toggle.hidden = false;
  };
  api.onBeforeLoad = () => {
    if (!requested || useFallback) api.hideWidget();
  };
  api.onLoad = () => {
    ready = true;
    failed = false;
    clearTimeout(loadTimer);
    toggle.removeAttribute('aria-busy');
    if (useFallback) api.hideWidget();
    else if (requested) openChat();
    else api.hideWidget();
  };
  api.onChatMaximized = () => {
    if (useFallback) return api.hideWidget();
    hideGreeting();
    toggle.hidden = true;
  };
  api.onChatMinimized = hideWhenClosed;
  api.onChatHidden = () => {
    if (!alternative.open) toggle.hidden = false;
  };
  const script = document.createElement('script');
  script.src = embedUrl;
  script.async = true;
  script.crossOrigin = 'anonymous';
  const fail = () => {
    if (ready) return;
    failed = true;
    if (requested) showFallback();
  };
  script.addEventListener('error', fail, { once: true });
  loadTimer = setTimeout(fail, 9000);
  document.head.append(script);
}

if (!isPrivatePage) {
  loadWidget();
  document.addEventListener('visibilitychange', scheduleGreeting);
  scheduleGreeting();
}

document.addEventListener('click', event => {
  const control = event.target.closest('a[href], button, [role="button"]');
  if (!control) return;
  const url = control instanceof HTMLAnchorElement ? new URL(control.href, location.href) : null;
  const label = control.getAttribute('aria-label') || control.textContent.trim();
  const openSupport = control.matches('.gridacre-chat-toggle, .gridacre-chat-greeting, .investor-chat, [data-gridacre-chat]') ||
    meetingLabel.test(label.trim()) || url?.hostname === 'meetings.hubspot.com';
  if (openSupport) {
    event.preventDefault();
    event.stopImmediatePropagation();
    openChat();
  } else if (url?.origin === currentDomain && webinarPath.test(url.pathname)) {
    event.preventDefault();
    event.stopImmediatePropagation();
    window.gridacreNavigation?.navigate('/articles/');
    location.assign('/articles/');
  } else if (url?.origin === currentDomain && routesWithFullNavigation.test(url.pathname) && !control.closest('[data-offering-tabs], [data-withdrawal-details], [data-project-filter]') &&
    event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey && !control.hasAttribute('download')) {
    event.preventDefault();
    event.stopImmediatePropagation();
    const path = url.pathname + url.search + url.hash;
    const instant = Boolean(control.closest('[data-no-page-loader]'));
    if (document.dispatchEvent(new CustomEvent('gridacre:navigating', {
      cancelable:true, detail:{url:path, instant}
    }))) location.assign(path);
  }
}, true);
