import { createHash, createHmac, randomBytes } from 'node:crypto';
import { cookieSecurity, readCookie } from './session.mjs';
import { renderAdminNavigation } from '../../src/admin-shell.js';

export const supportVisitorPath = '/api/support/conversation';
export const supportInboxPath = '/admin/support';
export const supportInboxDataPath = '/admin/support/data';

const cookieName = '__Host-gridacre-support';
const uuid = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
const tokenPattern = /^[a-f0-9]{64}$/;
const headers = { 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' };
const threadLimit = 40;
const messageLimit = 60;

function json(data, status = 200) {
  return Response.json(data, { status, headers });
}

async function readMessage(request) {
  if (request.headers.get('origin') !== new URL(request.url).origin) {
    return { error: json({ error: 'Open chat on the Gridacre website to send a message.' }, 403) };
  }
  if (request.headers.get('content-type')?.split(';', 1)[0] !== 'application/json' || !request.body) {
    return { error: json({ error: 'Invalid message format.' }, 415) };
  }

  const reader = request.body.getReader();
  const decoder = new TextDecoder();
  let length = 0;
  let text = '';
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    length += value.byteLength;
    if (length > 12000) {
      await reader.cancel();
      return { error: json({ error: 'This message is too large.' }, 413) };
    }
    text += decoder.decode(value, { stream: true });
  }
  text += decoder.decode();

  let input;
  try { input = JSON.parse(text); } catch { return { error: json({ error: 'Invalid message.' }, 400) }; }
  const body = typeof input?.body === 'string' ? input.body.trim() : '';
  if (!body || [...body].length > 1600 || /\u0000/.test(body) ||
      typeof input?.requestId !== 'string' || !uuid.test(input.requestId)) {
    return { error: json({ error: 'Enter a message of up to 1,600 characters.' }, 400) };
  }
  return { body, requestId: input.requestId };
}

async function messages(client, threadId, before) {
  let query = client.from('gridacre_support_messages').select('id,sender,body,created_at')
    .eq('thread_id', threadId).order('id', { ascending: false }).limit(messageLimit + 1);
  if (before) query = query.lt('id', before);
  const { data, error } = await query;
  if (error) throw error;
  const page = data.slice(0, messageLimit).reverse();
  return { messages: page, before: data.length > messageLimit ? String(page[0].id) : null };
}

async function send(client, input, visitor, address, thread) {
  const { data, error } = await client.rpc('gridacre_support_send', {
    p_visitor: visitor, p_address: address, p_thread: thread, p_request: input.requestId, p_body: input.body
  });
  if (error?.code === 'PT429') return json({ error: 'Please wait a minute before sending another message.' }, 429);
  if (error?.code === 'PT404') return json({ error: 'Conversation no longer available.' }, 404);
  if (error) throw error;
  return json({ active: true, ...await messages(client, data) }, 201);
}

function messageCursor(url) {
  const before = url.searchParams.get('before');
  return /^\d{1,18}$/.test(before || '') ? before : null;
}

export async function visitorSupport(request, client, address, secret) {
  const method = request.method;
  if (!['GET', 'POST'].includes(method)) return json({ error: 'Method not allowed.' }, 405);
  let token = readCookie(request, cookieName);
  if (!tokenPattern.test(token || '')) {
    if (method === 'POST') return json({ error: 'Enable cookies and reopen chat to send a message.' }, 409);
    token = randomBytes(32).toString('hex');
    const response = json({ active: false, messages: [], before: null });
    response.headers.set('set-cookie', cookieName + '=' + token + '; Max-Age=2592000' + cookieSecurity);
    return response;
  }
  const visitor = createHash('sha256').update(token).digest('hex');
  if (method === 'POST') {
    const input = await readMessage(request);
    if (input.error) return input.error;
    const fingerprint = address ? createHmac('sha256', secret).update('support:' + address).digest('hex') : null;
    return send(client, input, visitor, fingerprint, null);
  }

  const { data, error } = await client.from('gridacre_support_threads').select('id').eq('visitor_hash', visitor).maybeSingle();
  if (error) throw error;
  return json(data ? { active: true, ...await messages(client, data.id, messageCursor(new URL(request.url))) }
    : { active: false, messages: [], before: null });
}

export async function supportInboxData(request, client) {
  const url = new URL(request.url);
  const thread = url.searchParams.get('thread');
  if (thread !== null && !uuid.test(thread)) return json({ error: 'Invalid conversation.' }, 400);
  if (request.method === 'POST' && thread) {
    const input = await readMessage(request);
    return input.error || send(client, input, null, null, thread);
  }
  if (request.method !== 'GET') return json({ error: 'Method not allowed.' }, 405);

  const rawPage = url.searchParams.get('page');
  const page = /^\d{1,5}$/.test(rawPage || '') ? Number(rawPage) : 0;
  const before = messageCursor(url);
  const [inbox, conversation] = await Promise.all([
    before ? null : client.from('gridacre_support_threads').select('id,created_at,updated_at,awaiting_reply')
      .order('awaiting_reply', { ascending: false }).order('updated_at', { ascending: false })
      .order('id', { ascending: false }).range(page * threadLimit, (page + 1) * threadLimit),
    thread ? messages(client, thread, before) : { messages: [], before: null }
  ]);
  if (inbox?.error) throw inbox.error;
  return json({ ...conversation, threads: inbox?.data.slice(0, threadLimit), more: inbox?.data.length > threadLimit });
}

export function supportInboxPage(request) {
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex,nofollow">
<title>Gridacre Support Inbox</title><link rel="icon" href="/assets/gridacre-mark.png">
<link rel="stylesheet" href="/support/inbox.css"><link rel="stylesheet" href="/support/admin-workspace.css?v=withdrawal-theme"><script type="module" src="/support/inbox.js"></script></head>
<body class="crm-shell admin-workspace">${renderAdminNavigation('support')}<main class="inbox">
<header class="inbox-header"><img src="/assets/gridacre-mark.png" width="36" height="36" alt=""><h1>Support inbox</h1></header>
<p class="inbox-status" role="status" data-status></p>
<div class="inbox-layout">
<section class="inbox-list" aria-label="Conversations">
<h2>Conversations</h2><ul data-threads></ul>
<div class="inbox-pagination"><button type="button" data-prev hidden>Newer</button><button type="button" data-next hidden>Older</button></div>
</section>
<section class="inbox-thread" aria-labelledby="conversation">
<button class="inbox-mobile-back" type="button" data-back>← Conversations</button>
<h2 id="conversation">Conversation</h2>
<button type="button" data-older hidden>Load earlier messages</button>
<div class="inbox-messages" data-messages aria-label="Messages" tabindex="0"></div>
<form data-compose hidden><label for="reply">Reply as Gridacre Support</label><textarea id="reply" required maxlength="1600" rows="2"></textarea>
<button type="submit">Send reply</button></form>
</section>
</div></main></body></html>`;
  return new Response(request.method === 'HEAD' ? null : html, { headers: {
    ...headers, 'content-type': 'text/html; charset=utf-8',
    'content-security-policy': "default-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'"
  } });
}
