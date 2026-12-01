import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { createHandler } from '../netlify/functions/gridacre.mjs';

test('the Netlify function fails closed without site configuration', async () => {
  const response = await createHandler({})(new Request('https://gridacre.example/admin'));
  assert.equal(response.status, 503);
  assert.equal(response.headers.get('cache-control'), 'no-store');
});

test('investor login forms retain the browser origin and reject cross-site submissions', async () => {
  const handler = createHandler({
    SUPABASE_URL: 'https://supabase.example',
    SUPABASE_PUBLISHABLE_KEY: 'test-key',
    SUPABASE_SECRET_KEY: 'test-secret',
    GRIDACRE_EDITOR_EMAIL: 'editor@example.com'
  });
  const origin = 'https://gridacre.example';
  for (const entry of ['/get-started', '/signup', '/sign-up', '/register', '/create-account', '/investor/signup', '/get-started?r=legacy']) {
    const start = await handler(new Request(origin + entry));
    assert.equal(start.status, 302);
    assert.equal(start.headers.get('location'), '/dashboard');
  }
  const operations = origin + '/admin/investors';
  const anonymous = await handler(new Request(operations));
  assert.equal(anonymous.headers.get('location'), '/admin');
  for (const [requestOrigin, status] of [[origin, 401], ['https://other.example', 403]]) {
    const review = await handler(new Request(operations + '?deposit=00000000-0000-0000-0000-000000000000', {
      method: 'POST', headers: { origin: requestOrigin },
      body: new URLSearchParams({ decision: 'approve', credit: '125.00', note: 'Verified payment' })
    }));
    assert.equal(review.status, status);
  }
  const dashboard = await handler(new Request(origin + '/dashboard'));
  assert.equal(dashboard.headers.get('location'), '/investor/login');
  const path = origin + '/investor/login';
  const form = await handler(new Request(path));
  assert.equal(form.status, 200);
  assert.equal(form.headers.get('referrer-policy'), 'same-origin');
  const html = await form.text();
  assert.match(html, /action="\/investor\/login"/);
  assert.doesNotMatch(html, /\b(?:simulation|demo|preview)\b/i);

  for (const [requestOrigin, status] of [[origin, 401], ['https://other.example', 403], ['null', 403]]) {
    const response = await handler(new Request(path, {
      method: 'POST', headers: { origin: requestOrigin }, body: new URLSearchParams({ email: 'test@example.com' })
    }));
    assert.equal(response.status, status);
  }
});

test('self-service signup is available only when enabled and requires same-origin forms', async () => {
  const handler = createHandler({
    SUPABASE_URL: 'https://supabase.example',
    SUPABASE_PUBLISHABLE_KEY: 'test-key',
    SUPABASE_SECRET_KEY: 'test-secret',
    GRIDACRE_EDITOR_EMAIL: 'editor@example.com',
    GRIDACRE_SELF_SIGNUP_ENABLED: 'true'
  });
  const origin = 'https://gridacre.example';
  const path = origin + '/investor/signup';
  const start = await handler(new Request(origin + '/get-started'));
  assert.equal(start.headers.get('location'), '/investor/signup');
  assert.match(await (await handler(new Request(path))).text(), /autocomplete="new-password"/);
  assert.match(await (await handler(new Request(origin + '/investor/verify-email'))).text(), /autocomplete="one-time-code"/);
  assert.match(await (await handler(new Request(origin + '/investor/login'))).text(), /href="\/investor\/signup"/);
  const post = requestOrigin => handler(new Request(path, {
    method: 'POST', headers: { origin: requestOrigin }, body: new URLSearchParams({ email: 'invalid' })
  }));
  assert.equal((await post('https://elsewhere.test')).status, 403);
  assert.equal((await post(origin)).status, 400);
});

test('passwordless login uses the configured origin and can display a recovery path for incomplete links', async () => {
  const origin = 'https://gridacre.example';
  const handler = createHandler({
    SUPABASE_URL: 'https://supabase.example',
    SUPABASE_PUBLISHABLE_KEY: 'test-key',
    SUPABASE_SECRET_KEY: 'test-secret',
    GRIDACRE_EDITOR_EMAIL: 'editor@example.com',
    GRIDACRE_PASSWORDLESS_ENABLED: 'true',
    GRIDACRE_SITE_URL: origin,
    GRIDACRE_SELF_SIGNUP_ENABLED: 'true'
  });
  const signIn = await handler(new Request(origin + '/investor/login'));
  const html = await signIn.text();
  assert.match(html, /Email me a link/);
  assert.doesNotMatch(html, /type="password"/);
  assert.equal((await handler(new Request('https://another.example/investor/login'))).status, 503);
  const incomplete = await handler(new Request(origin + '/investor/confirm'));
  assert.equal(incomplete.status, 400);
  assert.equal(incomplete.headers.get('referrer-policy'), 'no-referrer');
  assert.match(await incomplete.text(), /Request a new link/);
});
 
const origin = process.env.GRIDACRE_TEST_URL;
const email = process.env.GRIDACRE_TEST_EDITOR_EMAIL;
const password = process.env.GRIDACRE_TEST_EDITOR_PASSWORD;
test('Netlify and Supabase sign in, transfer images and PDFs, and save a page', { skip: !(origin && email && password) }, async () => {
  let cookies = new Map();
  async function send(path, { method = 'GET', body, contentType, signedIn = true, headers = {} } = {}) {
    const init = { method, redirect: 'manual', body, headers: { ...headers } };
    if (process.env.GRIDACRE_TEST_NETLIFY_DEV) init.headers['x-nf-passthrough'] = 'passthrough';
    if (contentType) init.headers['content-type'] = contentType;
    if (method !== 'GET' && method !== 'HEAD') init.headers.origin = origin;
    if (signedIn && cookies.size) init.headers.cookie = [...cookies.values()].join('; ');
    const response = await fetch(origin + path, init);
    for (const header of response.headers.getSetCookie()) {
      const pair = header.split(';', 1)[0];
      cookies.set(pair.split('=', 1)[0], pair);
    }
    return response;
  }
  const json = (path, body, method = 'POST', signedIn = true) => send(path, {
    method, body: JSON.stringify(body), contentType: 'application/json', signedIn
  });

  assert.match(await (await send('/admin')).text(), /Sign in to Gridacre/);
  assert.equal((await send('/api/editor')).status, 401);
  assert.equal((await send('/api/editor', { headers: { 'oai-authenticated-user-id': 'owner' } })).status, 401);
  const asset = await send('/assets/gridacre-mark.png');
  assert.equal(asset.headers.get('content-type'), 'image/png');
  const login = await send('/admin/login', {
    method: 'POST', body: new URLSearchParams({ email, password }),
    contentType: 'application/x-www-form-urlencoded'
  });
  assert.equal(login.status, 303);
  assert.equal(login.headers.getSetCookie().length, 2);
  assert.ok(login.headers.getSetCookie().every(value => /HttpOnly; Secure; SameSite=Lax/.test(value)));

  const admin = await send('/admin');
  assert.match(await admin.text(), /gridacre-upload/);
  assert.match(admin.headers.get('content-security-policy'), /connect-src 'self'/);

  const initialResponse = await send('/api/editor');
  assert.equal(initialResponse.status, 200);
  const { content, theme, revision } = await initialResponse.json();
  const slots = await (await send('/api/theme/slots?page=%2F')).json();
  const retirement = slots.find(slot => slot.label.startsWith('Retirement foreground person'));
  assert.ok(retirement);
  assert.equal((await json('/api/theme/upload', { name: 'private.pdf', type: 'application/pdf', size: 7 }, 'POST', false)).status, 401);
  assert.equal((await json('/api/theme/upload', { name: 'too-large.pdf', type: 'application/pdf', size: 26214401 })).status, 413);

  async function upload(name, type, bytes, expectedFinish = 201) {
    const started = await json('/api/theme/upload', { name, type, size: bytes.length });
    assert.equal(started.status, 201);
    const { id, uploadUrl } = await started.json();
    assert.equal((await send('/media/' + id)).status, 404);
    assert.equal((await json('/api/theme/upload/finish', { id })).status, 409);
    const cors = await fetch(uploadUrl, { method: 'OPTIONS', headers: {
      origin, 'access-control-request-method': 'PUT', 'access-control-request-headers': 'content-type,x-upsert'
    } });
    assert.ok(cors.ok);
    assert.ok(['*', origin].includes(cors.headers.get('access-control-allow-origin')));
    const uploaded = await fetch(uploadUrl, { method: 'PUT', body: bytes, headers: {
      'content-type': type, 'x-upsert': 'false', origin
    } });
    assert.ok(uploaded.ok, 'The signed transfer returns status ' + uploaded.status);
    const finish = await json('/api/theme/upload/finish', { id });
    assert.equal(finish.status, expectedFinish, 'Upload finalization: ' + await finish.clone().text());
    return { ...(await finish.json()), id, uploadUrl };
  }

  const png = await readFile(new URL('../public/assets/gridacre-mark.png', import.meta.url));
  const image = await upload('test.png', 'image/png', png);
  assert.equal(image.kind, 'image');
  const rejected = await upload('false.pdf', 'application/pdf', png, 400);
  assert.equal((await send('/media/' + rejected.id)).status, 404);

  const pdf = Buffer.alloc(25 * 1024 * 1024, 0x20);
  pdf.write('%PDF-1.7\n', 0);
  pdf.write('%%EOF\n', pdf.length - 6);
  const document = await upload('test.pdf', 'application/pdf', pdf);
  assert.equal(document.kind, 'pdf');
  const media = await (await send('/api/theme/media')).json();
  assert.ok(media.items.some(file => file.url === document.url));
  const download = await send(document.url, { signedIn: false });
  assert.equal(download.status, 307);
  const partial = await fetch(download.headers.get('location'), { headers: { range: 'bytes=0-4' } });
  assert.equal(partial.status, 206);
  assert.equal(await partial.text(), '%PDF-');
  assert.equal((await fetch(image.uploadUrl, { method: 'PUT', body: png, headers: {
    'content-type': 'image/png', 'x-upsert': 'true', origin
  } })).ok, false);

  const title = 'Gridacre ' + randomUUID();
  content.heroLead = title;
  theme.pages['/'] = { media: { [retirement.key]: image.url }, documents: [{ title: 'Test PDF', url: document.url }], copy: {} };
  theme.comparison.rows[0][2] = '42.0%';
  const draft = { page: '/', content, theme, revision };
  const preview = await json('/api/preview', draft);
  assert.equal(preview.status, 200);
  const previewHtml = await preview.text();
  for (const value of [title, image.url, document.url, '42.0%']) assert.ok(previewHtml.includes(value));
  assert.ok(!(await (await send('/')).text()).includes(title));
  const saved = await json('/api/editor', draft, 'PUT');
  assert.equal(saved.status, 200);
  assert.equal((await json('/api/editor', draft, 'PUT')).status, 409);
  const published = await (await send('/', { signedIn: false })).text();
  for (const value of [title, image.url, document.url, '42.0%']) assert.ok(published.includes(value));

  cookies.delete('__Host-gridacre-access');
  assert.equal((await send('/api/editor')).headers.getSetCookie().length, 2);
  assert.equal((await send('/admin/logout', { method: 'POST' })).status, 303);
  assert.match(await (await send('/admin')).text(), /Sign in to Gridacre/);
});
