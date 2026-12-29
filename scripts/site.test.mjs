import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { DatabaseSync } from 'node:sqlite';
import { createLocalStore } from './local-store.mjs';
import { createLocalBucket } from './local-bucket.mjs';
import { allocateWeights, coreDollarAllocations } from '../src/builder.js';
import worker, { defaults } from '../dist/server/index.js';

test('homepage branding and copy can be previewed and saved through authenticated routes', async () => {
  const db = new DatabaseSync(':memory:');
  db.exec(await readFile(new URL('../drizzle/0000_content.sql', import.meta.url), 'utf8'));
  const env = { contentStore: createLocalStore(db) };
  const send = (path, { method = 'GET', editor = false, origin = 'https://test.invalid', payload } = {}) => {
    const headers = { origin, 'content-type': 'application/json' };
    const body = payload === undefined ? undefined : JSON.stringify(payload);
    return worker.fetch(new Request('https://test.invalid' + path, { method, headers, body }), { ...env, editorAuthorized: editor });
  };

  assert.equal((await send('/admin')).status, 403);
  assert.equal((await send('/api/editor')).status, 403);
  assert.match(await (await send('/')).text(), /Invest in <em>Energy<\/em>/);
  assert.equal((await send('/assets/hero.webp')).headers.get('content-type'), 'image/webp');
  const homepageBefore = await (await send('/')).text();
  assert.match(homepageBefore, /<title>Gridacre/);
  assert.match(homepageBefore, /gridacre-wordmark-light\.webp/);
  assert.match(homepageBefore, /gridacre-app-preview\.webp/);
  assert.equal((await send('/assets/gridacre-mark.png')).headers.get('content-type'), 'image/png');
  assert.match(await (await send('/product/1')).text(), /Gridacre Index/);
  assert.match(await (await send('/press-kits/gridacre')).text(), /gridacre-wordmark-dark\.webp/);
  const legacyPressKit = await send('/press-kits/energea');
  assert.equal(legacyPressKit.status, 308);
  assert.equal(legacyPressKit.headers.get('location'), 'https://test.invalid/press-kits/gridacre');
  assert.match(homepageBefore, /href="\/investment\/9" class="cta green">View Portfolio/);
  const portfolioPage = await send('/investment/9');
  assert.equal(portfolioPage.status, 200);
  assert.match(await portfolioPage.text(), /<h1>Solarize Africa<\/h1>/);
  assert.equal((await send('/assets/globe-land.json')).headers.get('content-type'), 'application/json; charset=utf-8');
  assert.equal((await send('/investment/8')).status, 404);
  for (const path of ['/mobile', '/preview/mobile']) {
    const retired = await send(path);
    assert.equal(retired.status, 302);
    assert.equal(retired.headers.get('location'), '/');
  }
  const retiredReferral = await send('/referral-program');
  assert.equal(retiredReferral.status, 302);
  assert.equal(retiredReferral.headers.get('location'), '/');
  assert.doesNotMatch(homepageBefore, /href="\/referral-program"/);
  assert.doesNotMatch(await (await send('/site-map')).text(), /href="\/referral-program"/);
  assert.match(homepageBefore, /href="\/assets\/site-icons.svg#menu"/);
  assert.equal((await send('/assets/site-icons.svg')).headers.get('content-type'), 'image/svg+xml');
  const getStarted = await send('/get-started');
  assert.equal(getStarted.status, 302);
  assert.equal(getStarted.headers.get('location'), '/investments');
  const investorStart = await worker.fetch(new Request('https://test.invalid/get-started'), { ...env, investorPortal: true });
  assert.equal(investorStart.headers.get('location'), '/dashboard');
  assert.doesNotMatch(homepageBefore, /View app preview|portfolio demonstration/i);
  const builderPage = await (await send('/product/1')).text();
  assert.equal((builderPage.match(/data-allocation>/g) || []).length, 4);
  assert.match(builderPage, /data-auto-rotate/);
  const usPage = await (await send('/investment/7')).text();
  assert.match(usPage, /Investment Allocations.*Historical Performance.*data-project-globe.*Sandlot.*Risk Management/s);
  assert.equal((await send('/public-charts.js')).status, 200);
  assert.equal((await send('/mobile-preview.js')).status, 404);

  for (const path of ['/', '/investment/9', '/investments', '/faq', '/about-us', '/privacy-policy', '/site-map']) {
    const response = await send(path);
    assert.equal(response.status, 200, path);
    const html = await response.text();
    assert.equal((html.match(/<footer class="footer pad">/g) || []).length, 1, path);
    assert.match(html, /<nav class="footer-grid" aria-label="Site footer">/, path);
  }

  const initial = await (await send('/api/editor', { editor: true })).json();
  const logo = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jc7sAAAAASUVORK5CYII=';
  const payload = { content: { ...initial.content, heroLead: 'Build & Test <script>', footerNote: 'Gridacre is a portfolio demonstration. The projects and figures illustrate the design. The site does not accept investments or create accounts.', africaTitle: 'Solarize <Africa>', logo }, revision: initial.revision };
  const preview = await send('/api/preview', { method: 'POST', editor: true, payload });
  assert.equal(preview.status, 200);
  assert.match(await preview.text(), /Build &amp; Test &lt;script&gt;/);
  const portfolioPreview = await send('/api/preview', { method: 'POST', editor: true, payload: { ...payload, page: '/investment/9' } });
  assert.equal(portfolioPreview.status, 200);
  assert.match(await portfolioPreview.text(), /<h1>Solarize &lt;Africa&gt;<\/h1>/);
  assert.equal((await send('/api/preview', { method: 'POST', editor: true, payload: { ...payload, page: '/unknown' } })).status, 400);
  assert.match(await (await send('/')).text(), /Invest in <em>Energy<\/em>/);

  assert.equal((await send('/api/editor', { method: 'PUT', payload })).status, 403);
  assert.equal((await send('/api/editor', { method: 'PUT', editor: true, origin: 'https://other.invalid', payload })).status, 403);
  const saved = await send('/api/editor', { method: 'PUT', editor: true, payload });
  assert.equal(saved.status, 200);
  assert.equal((await saved.json()).revision, 1);
  assert.equal((await send('/api/editor', { method: 'PUT', editor: true, payload })).status, 409);
  const homepage = await (await send('/')).text();
  assert.match(homepage, /Build &amp; Test &lt;script&gt;/);
  assert.ok(homepage.includes(logo));
  assert.doesNotMatch(homepage, /portfolio demonstration/i);
  const savedPortfolio = await (await send('/investment/9')).text();
  assert.match(savedPortfolio, /<h1>Solarize &lt;Africa&gt;<\/h1>/);
  assert.ok(savedPortfolio.includes(logo));

  const bad = { revision: 1, content: { ...defaults, logo: 'data:image/svg+xml;base64,AAAA' } };
  assert.equal((await send('/api/editor', { method: 'PUT', editor: true, payload: bad })).status, 400);

  const reset = { revision: 1, content: defaults };
  assert.equal((await send('/api/editor', { method: 'PUT', editor: true, payload: reset })).status, 200);
  assert.match(await (await send('/')).text(), /Invest in <em>Energy<\/em>/);
  db.close();
});

test('builder preserves the full allocation and respects locked positions', () => {
  assert.deepEqual(allocateWeights([25, 25, 25, 25], [false, true, false, false], 0, 60), [60, 25, 8, 7]);
  assert.deepEqual(allocateWeights([25, 25, 25, 25], [false, true, true, true], 0, 80), [25, 25, 25, 25]);
  assert.deepEqual(allocateWeights([100, 0, 0, 0], [false, false, false, false], 0, 10), [10, 30, 30, 30]);
});

test('fractional allocations retain locks and split the exact cent total', () => {
  assert.deepEqual(allocateWeights([25, 25, 25, 25], [false, true, false, false], 0, 49.7, 10), [49.7, 25, 12.7, 12.6]);
  const split = coreDollarAllocations(new URLSearchParams({
    total: '100.03', weight0: '50', weight1: '13.5', weight2: '13.5', weight3: '23'
  }));
  assert.deepEqual(split.amounts, {
    'solar-usa': '50.02', 'solarize-africa': '13.50', 'community-solar-brazil': '13.50', 'latam-energy': '23.01'
  });
});

test('theme uploads, draft previews and published media survive a storage restart', async t => {
  const directory = await mkdtemp(join(tmpdir(), 'gridacre-theme-test-'));
  t.after(() => rm(directory, { recursive: true, force: true }));
  let bucket = await createLocalBucket(pathToFileURL(directory + '/'));
  const db = new DatabaseSync(':memory:');
  db.exec(await readFile(new URL('../drizzle/0000_content.sql', import.meta.url), 'utf8'));
  t.after(() => db.close());
  const contentStore = createLocalStore(db);
  function send(path, { editor = true, method = 'GET', origin = 'https://theme.invalid', headers = {}, body } = {}) {
    return worker.fetch(new Request('https://theme.invalid' + path, {
      method, body, headers: { origin, ...headers }
    }), { contentStore, BUCKET: bucket, editorAuthorized: editor });
  }
  const upload = (body, type, filename, options = {}) => send('/api/theme/media', {
    ...options, method: 'POST', body, headers: { 'content-type': type, 'x-file-name': encodeURIComponent(filename) }
  });
  const png = await readFile(new URL('../public/assets/gridacre-mark.png', import.meta.url));
  assert.equal((await upload(png, 'image/png', 'replacement.png', { editor: false })).status, 403);
  assert.equal((await upload(png, 'image/png', 'replacement.png', { origin: 'https://elsewhere.invalid' })).status, 403);
  assert.equal((await upload(png, 'application/pdf', 'wrong.pdf')).status, 400);
  const uploaded = await upload(png, 'image/png', 'replacement.png');
  assert.equal(uploaded.status, 201);
  const image = await uploaded.json();
  const pdfBytes = Buffer.from('%PDF-1.7\n% Minimal test fixture\n%%EOF');
  const pdf = await (await upload(pdfBytes, 'application/pdf', 'Portfolio brief.pdf')).json();
  assert.equal((await send('/api/theme/media')).status, 200);
  const partial = await send(pdf.url, { headers: { range: 'bytes=0-4' } });
  assert.equal(partial.status, 206);
  assert.equal(await partial.text(), '%PDF-');

  const slots = await (await send('/api/theme/slots?page=%2F')).json();
  assert.ok(slots.some(slot => slot.label.startsWith('Retirement foreground person')));
  assert.ok(slots.some(slot => slot.label === 'Contact section background'));
  const faqSlots = await (await send('/api/theme/slots?page=%2Ffaq')).json();
  assert.ok(faqSlots.some(slot => slot.kind === 'text'));
  const title = faqSlots.find(slot => slot.kind === 'text' && slot.value === 'Frequently Asked Questions');
  const initial = await (await send('/api/editor')).json();
  const theme = {
    comparison: { headings: ['Year', '', 'Public REITs', 'S&P 500'], rows: [['2030', '15.4%', '-2.5%', '13%']] },
    pages: {
      '/': { media: Object.fromEntries(
        ['/assets/retirement-layer.webp', '/assets/contact.webp', '/assets/gridacre-app-preview.webp']
          .map(url => ['image:' + url, image.url])
      ), documents: [{ title: 'Updated portfolio brief', url: pdf.url }], copy: {} },
      '/faq': { media: {}, documents: [], copy: { [title.key]: 'Investor questions' } },
      '/annual-report': { media: {}, documents: [{ title: '2025 Annual Report', url: pdf.url }] }
    }
  };
  const data = {
    content: { ...initial.content, value1: '$620M', value2: '11.8%', value3: '701 MW', targetIrrLow: '8', targetIrrHigh: '15' },
    theme, revision: initial.revision
  };
  const save = (path, method, payload) => send(path, { method, headers: { 'content-type': 'application/json' }, body: JSON.stringify(payload) });
  const preview = await save('/api/preview', 'POST', { ...data, page: '/' });
  assert.equal(preview.status, 200);
  const draft = await preview.text();
  assert.ok(draft.includes(image.url));
  assert.ok(draft.includes('Updated portfolio brief'));
  assert.match(draft, /2030.*15.4%.*class="negative">-2.5%/s);
  assert.doesNotMatch(await (await send('/')).text(), /Updated portfolio brief/);

  const wrong = structuredClone(data);
  wrong.theme.pages['/'].media['image:/assets/contact.webp'] = pdf.url;
  assert.equal((await save('/api/editor', 'PUT', wrong)).status, 400);
  const wrongRange = { ...data, content: { ...data.content, targetIrrLow: '16' } };
  assert.equal((await save('/api/editor', 'PUT', wrongRange)).status, 400);
  assert.equal((await (await send('/api/public-settings', { editor: false })).json()).reports.length, 0);
  assert.equal((await save('/api/editor', 'PUT', data)).status, 200);
  assert.deepEqual(await (await send('/api/public-settings', { editor: false })).json(), {
    portfolioDetails: {},
    presentation: { visiblePortfolioIds: null, jobs: [], reviews: [] },
    figures: { totalInvested: 620000000, realizedIrr: 11.8, megawatts: 701, targetIrrLow: 8, targetIrrHigh: 15 },
    heroCopy: { heroLead: 'Invest in', heroAccent: 'Energy', heroLine: 'Infrastructure', heroSubtitle: 'Diversify with direct access to private markets' },
    reports: [{ title: '2025 Annual Report', url: pdf.url }]
  });
  const detailsPath = '/api/editor/portfolio-details';
  const current = await (await send(detailsPath)).json();
  const portfolioDetails = { '5': { liquidity: { value: '36 months', note: 'See the offering terms.' } } };
  assert.equal((await send('/admin/visual', { editor: false })).status, 403);
  assert.equal((await send(detailsPath, { editor: false })).status, 403);
  assert.match(await (await send('/admin/visual')).text(), /Public page with editable details/);
  assert.equal((await save(detailsPath, 'PUT', { revision: current.revision, portfolioDetails: { '5': { invalid: {} } } })).status, 400);
  assert.equal((await save(detailsPath, 'PUT', { revision: current.revision, portfolioDetails, heroCopy: { ...current.heroCopy, heroLead: 'Invest directly in' } })).status, 200);
  assert.equal((await save(detailsPath, 'PUT', { revision: current.revision, portfolioDetails })).status, 409);
  const savedEditor = await (await send('/api/editor')).json();
  assert.equal((await save('/api/editor', 'PUT', savedEditor)).status, 200);
  assert.deepEqual((await (await send('/api/public-settings', { editor: false })).json()).portfolioDetails, portfolioDetails);
  bucket = await createLocalBucket(pathToFileURL(directory + '/'));
  const homepage = await (await send('/')).text();
  assert.ok(homepage.includes('Updated portfolio brief'));
  assert.equal((await (await send('/api/public-settings')).json()).heroCopy.heroLead, 'Invest directly in');
  assert.ok(homepage.includes('class="contact-scene" src="' + image.url));
  assert.ok(homepage.includes('class="parallax" src="' + image.url));
  assert.match(await (await send('/faq')).text(), /Investor questions/);
  assert.equal((await send(pdf.url, { method: 'HEAD' })).headers.get('content-type'), 'application/pdf');
  assert.equal((await (await send('/api/theme/media')).json()).items.length, 2);
});
