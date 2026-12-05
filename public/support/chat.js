const meetingLabel = /^(?:book|schedule) (?:a |an )?(?:meeting|call)\b/i;
const webinarPath = /webinar/i;
const currentDomain = location.origin;
const routesWithFullNavigation = /^\/(?:liquidity|dashboard|merged-preview)(?:[/.]|$)/i;
const support = document.createElement('div');
support.className = 'gridacre-chat';
support.innerHTML = `<button class="gridacre-chat-toggle" type="button" aria-haspopup="dialog" aria-label="Open Gridacre support chat">
  <svg aria-hidden="true" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"><path d="M5 4h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H9l-6 4V6a2 2 0 0 1 2-2Z"/><path d="M7 9h10M7 13h7"/></svg>
</button><dialog class="gridacre-chat-panel" aria-labelledby="gridacre-chat-title">
  <header>
    <span class="gridacre-chat-mark" aria-hidden="true"><img src="/assets/gridacre-mark.png" width="21" height="21" alt=""></span>
    <div><h2 id="gridacre-chat-title">Gridacre Support</h2><p>Chat with our team</p></div>
    <button type="button" data-close aria-label="Close chat">×</button>
  </header>
  <div data-chat-content aria-live="polite"></div>
</dialog>`;
document.body.append(support);
const panel = support.querySelector('dialog');
const content = support.querySelector('[data-chat-content]');
let returnFocus;
let started;

function showEmail() {
  content.replaceChildren();
  const status = document.createElement('p');
  status.textContent = 'Live chat is currently unavailable.';
  const email = document.createElement('a');
  email.href = 'mailto:support@gridacre.xyz';
  email.textContent = 'Email Gridacre Support';
  content.append(status, email);
}

async function loadChat() {
  content.textContent = 'Opening live chat…';
  try {
    const response = await fetch('/support/chat-config', { credentials: 'omit', signal: AbortSignal.timeout(5000) });
    if (!response.ok) return showEmail();
    const { url } = await response.json();
    if (!url || !/^https:\/\/tawk\.to\/chat\/[a-z\d]+\/[a-z\d]+\/?$/i.test(url)) return showEmail();
    const frame = document.createElement('iframe');
    frame.src = url;
    frame.title = 'Live chat with Gridacre Support';
    frame.referrerPolicy = 'no-referrer';
    const direct = document.createElement('a');
    direct.href = url;
    direct.target = '_blank';
    direct.rel = 'noopener noreferrer';
    direct.textContent = 'Open live chat in a new tab';
    const email = document.createElement('a');
    email.href = 'mailto:support@gridacre.xyz';
    email.textContent = 'Email support';
    const links = document.createElement('div');
    links.className = 'gridacre-chat-links';
    links.append(direct, email);
    content.replaceChildren(frame, links);
  } catch {
    showEmail();
  }
}

function openChat(trigger) {
  returnFocus = trigger;
  if (!panel.open) panel.showModal();
  if (!started) started = loadChat();
}

support.querySelector('[data-close]').addEventListener('click', () => panel.close());
panel.addEventListener('close', () => returnFocus?.focus());
document.addEventListener('click', event => {
  const control = event.target.closest('a[href], button, [role="button"]');
  if (!control) return;
  const url = control instanceof HTMLAnchorElement ? new URL(control.href, location.href) : null;
  const label = control.getAttribute('aria-label') || control.textContent.trim();
  const openSupport = control.matches('.gridacre-chat-toggle, .investor-chat, [data-gridacre-chat]') ||
    meetingLabel.test(label.trim()) || url?.hostname === 'meetings.hubspot.com';
  if (openSupport) {
    event.preventDefault();
    event.stopImmediatePropagation();
    openChat(control);
  } else if (url?.origin === currentDomain && webinarPath.test(url.pathname)) {
    event.preventDefault();
    event.stopImmediatePropagation();
    location.assign('/articles/');
  } else if (url?.origin === currentDomain && routesWithFullNavigation.test(url.pathname) &&
    event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey && !control.hasAttribute('download')) {
    event.preventDefault();
    event.stopImmediatePropagation();
    location.assign(url.pathname + url.search + url.hash);
  }
}, true);
