import { renderMessages, supportRequest } from './conversation.js';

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
  <div class="gridacre-chat-transcript" data-chat-content role="log" aria-label="Conversation" tabindex="0">
    <p class="gridacre-chat-intro" data-empty>Send a message and our support team will reply here. Please keep passwords and wallet recovery phrases private.</p>
  </div>
  <div class="gridacre-chat-status" role="status" data-status></div>
  <button type="button" class="gridacre-chat-earlier" data-older hidden>Load earlier messages</button>
  <form class="gridacre-chat-compose">
    <textarea aria-label="Message" placeholder="Write a message…" maxlength="1600" rows="1" required></textarea>
    <button type="submit" aria-label="Send message"><svg aria-hidden="true" viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="m12 19 0-14m-6 6 6-6 6 6"/></svg></button>
  </form>
</dialog>`;
document.body.append(support);

const endpoint = '/api/support/conversation';
const names = { visitor: 'You', support: 'Gridacre Support' };
const panel = support.querySelector('dialog');
const content = support.querySelector('[data-chat-content]');
const status = support.querySelector('[data-status]');
const older = support.querySelector('[data-older]');
const form = support.querySelector('form');
const input = form.querySelector('textarea');
const submit = form.querySelector('button');
let returnFocus;
let active = false;
let timer;
let pending;
let cursor;
let draft;
let ready = false;
let sending = false;

function schedule() {
  clearTimeout(timer);
  if (active && panel.open && !document.hidden) timer = setTimeout(refresh, 45000);
}

function apply(result, earlier = false) {
  active = result.active;
  renderMessages(content, result, names, earlier);
  if (earlier || cursor === undefined) cursor = result.before;
  older.hidden = !cursor;
}

async function refresh() {
  if (pending || sending || !panel.open || document.hidden) return;
  pending = supportRequest(endpoint);
  try {
    apply(await pending);
    ready = true;
    status.textContent = '';
  } catch {
    status.textContent = 'Chat could not connect. Close and reopen to retry.';
  } finally {
    pending = null;
    schedule();
  }
}

function openChat(trigger) {
  if (panel.open) return;
  returnFocus = trigger;
  panel.show();
  panel.querySelector('[data-close]').focus({ preventScroll: true });
  syncViewport();
  refresh();
}

function syncViewport() {
  if (!panel.open || !window.visualViewport) return;
  const { height, offsetTop } = window.visualViewport;
  support.style.setProperty('--chat-visible-height', height + 'px');
  support.style.setProperty('--chat-viewport-inset', Math.max(0, innerHeight - height - offsetTop) + 'px');
}

support.querySelector('[data-close]').addEventListener('click', () => panel.close());
panel.addEventListener('keydown', event => {
  if (event.key === 'Escape') panel.close();
});
panel.addEventListener('close', () => {
  clearTimeout(timer);
  returnFocus?.focus({ preventScroll: true });
});
window.visualViewport?.addEventListener('resize', syncViewport);
window.visualViewport?.addEventListener('scroll', syncViewport);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) clearTimeout(timer);
  else if (active) refresh();
});
older.addEventListener('click', async () => {
  if (!cursor || older.disabled) return;
  older.disabled = true;
  try {
    apply(await supportRequest(endpoint + '?before=' + cursor), true);
  } catch {
    status.textContent = 'Earlier messages could not load. Please try again.';
  } finally {
    older.disabled = false;
  }
});
form.addEventListener('submit', async event => {
  event.preventDefault();
  const body = input.value.trim();
  if (!body || sending) return;
  sending = true;
  submit.disabled = true;
  if (draft?.body !== body) draft = { body, requestId: crypto.randomUUID() };
  try {
    if (pending) await pending;
    if (!ready) {
      apply(await supportRequest(endpoint));
      ready = true;
    }
    const result = await supportRequest(endpoint, draft);
    apply(result);
    if (input.value.trim() === body) input.value = '';
    draft = null;
    status.textContent = 'Message sent.';
  } catch (error) {
    status.textContent = error.message || 'Message could not be sent. Please try again.';
  } finally {
    sending = false;
    submit.disabled = false;
    schedule();
  }
});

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
