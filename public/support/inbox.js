import { renderMessages, supportRequest } from './conversation.js';

const endpoint = '/admin/support/data';
const root = document.querySelector('.inbox');
const list = root.querySelector('[data-threads]');
const status = root.querySelector('[data-status]');
const transcript = root.querySelector('[data-messages]');
const older = root.querySelector('[data-older]');
const previous = root.querySelector('[data-prev]');
const next = root.querySelector('[data-next]');
const form = root.querySelector('[data-compose]');
const input = form.querySelector('textarea');
const send = form.querySelector('button');
const names = { visitor: 'Visitor', support: 'Gridacre Support' };
const date = new Intl.DateTimeFormat(undefined, { dateStyle: 'short', timeStyle: 'short' });
const drafts = new Map();
let selected = null;
let page = 0;
let cursor;
let timer;
let revision = 0;

function threadPath(thread) {
  return endpoint + '?thread=' + encodeURIComponent(thread);
}

function showThreads(threads) {
  const rows = document.createDocumentFragment();
  for (const thread of threads) {
    const item = document.createElement('li');
    const button = document.createElement('button');
    const label = document.createElement('strong');
    const time = document.createElement('small');
    button.type = 'button';
    button.dataset.thread = thread.id;
    if (thread.id === selected) button.setAttribute('aria-current', 'true');
    label.textContent = 'Visitor ' + thread.id.slice(0, 8).toUpperCase();
    time.textContent = (thread.awaiting_reply ? 'Needs reply · ' : 'Replied · ') + date.format(new Date(thread.updated_at));
    if (thread.awaiting_reply) button.classList.add('inbox-waiting');
    button.append(label, time);
    item.append(button);
    rows.append(item);
  }
  if (!threads.length) {
    const item = document.createElement('li');
    item.textContent = 'No conversations yet.';
    rows.append(item);
  }
  const focus = document.activeElement?.dataset.thread;
  list.replaceChildren(rows);
  if (focus) list.querySelector('[data-thread="' + focus + '"]')?.focus({ preventScroll: true });
}

function showMessages(result, earlier = false) {
  renderMessages(transcript, result, names, earlier);
  if (earlier || cursor === undefined) cursor = result.before;
  older.hidden = !cursor;
}

function schedule() {
  clearTimeout(timer);
  if (!document.hidden) timer = setTimeout(refresh, 60000);
}

async function refresh() {
  const version = ++revision;
  const path = (selected ? threadPath(selected) + '&' : endpoint + '?') + 'page=' + page;
  try {
    const result = await supportRequest(path);
    if (version !== revision) return;
    showThreads(result.threads);
    previous.hidden = page === 0;
    next.hidden = !result.more;
    if (selected) showMessages(result);
    status.textContent = '';
  } catch (error) {
    if (version === revision) status.textContent = error.message;
  } finally {
    if (version === revision) schedule();
  }
}

list.addEventListener('click', event => {
  const button = event.target.closest('[data-thread]');
  if (!button || button.dataset.thread === selected) return;
  if (selected && input.value.trim()) {
    const body = input.value.trim();
    if (drafts.get(selected)?.body !== body) drafts.set(selected, { body, requestId: crypto.randomUUID() });
  }
  selected = button.dataset.thread;
  cursor = undefined;
  root.classList.add('inbox-has-thread');
  transcript.replaceChildren();
  older.hidden = true;
  form.hidden = false;
  input.value = drafts.get(selected)?.body || '';
  transcript.focus({ preventScroll: true });
  refresh();
});

root.querySelector('[data-back]').addEventListener('click', () => {
  const body = input.value.trim();
  if (body && selected && drafts.get(selected)?.body !== body) drafts.set(selected, { body, requestId: crypto.randomUUID() });
  root.classList.remove('inbox-has-thread');
  list.querySelector('[aria-current="true"]')?.focus();
  selected = null;
  form.hidden = true;
  refresh();
});
previous.addEventListener('click', () => { page -= 1; refresh(); });
next.addEventListener('click', () => { page += 1; refresh(); });
older.addEventListener('click', async () => {
  const thread = selected;
  if (!thread || !cursor || older.disabled) return;
  older.disabled = true;
  try {
    const result = await supportRequest(threadPath(thread) + '&before=' + cursor);
    if (selected === thread) showMessages(result, true);
  } catch (error) {
    status.textContent = error.message;
  } finally {
    older.disabled = false;
  }
});

form.addEventListener('submit', async event => {
  event.preventDefault();
  const thread = selected;
  const body = input.value.trim();
  if (!thread || !body || send.disabled) return;
  let draft = drafts.get(thread);
  if (draft?.body !== body) draft = { body, requestId: crypto.randomUUID() };
  drafts.set(thread, draft);
  send.disabled = true;
  try {
    const result = await supportRequest(threadPath(thread), draft);
    if (drafts.get(thread) === draft) drafts.delete(thread);
    if (selected === thread) {
      if (input.value.trim() === body) input.value = '';
      showMessages(result);
    }
    await refresh();
  } catch (error) {
    status.textContent = error.message;
  } finally {
    send.disabled = false;
  }
});

document.addEventListener('visibilitychange', () => {
  if (document.hidden) clearTimeout(timer);
  else refresh();
});
refresh();
