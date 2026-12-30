import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { canIndexPublicPages, preservePublicPageDiscovery, publicGuides, renderGuide, robotsTxt, sitemapXml } from './public-discovery.mjs';

test('only the homepage and original guides are in the sitemap and preview guides are noindex', () => {
  assert.equal(canIndexPublicPages('production','https://gridacre.xyz/'), true);
  assert.equal(canIndexPublicPages('production','https://www.gridacre.xyz/'), true);
  assert.equal(canIndexPublicPages('production','https://gridacre-test.netlify.app'), false);
  assert.equal(canIndexPublicPages('deploy-preview','https://gridacre.xyz'), false);
  assert.equal(canIndexPublicPages(undefined,undefined), false);
  assert.equal((sitemapXml.match(/<loc>/g) || []).length, publicGuides.length + 1);
  assert.ok(sitemapXml.includes('<loc>https://gridacre.xyz/</loc>'));
  assert.doesNotMatch(sitemapXml, /\/(?:admin|dashboard|investor|investment)\//);
  assert.match(robotsTxt, /Sitemap: https:\/\/gridacre\.xyz\/sitemap\.xml/);
  for (const guide of publicGuides) {
    assert.ok(sitemapXml.includes('https://gridacre.xyz' + guide.path));
    const production = renderGuide(guide);
    assert.ok(production.includes('rel="canonical" href="https://gridacre.xyz' + guide.path + '"'));
    assert.match(production, /name="robots" content="index,follow"/);
    assert.match(renderGuide(guide, {preview:true}), /name="robots" content="noindex,nofollow"/);
  }
});

test('the no-JavaScript fallback preserves legacy indexing metadata and repairs the FAQ contact link', () => {
  const head = '<meta name="robots" content="noindex, nofollow"><link rel="canonical" href="https://preview.chatgpt.site/">';
  const legacy = head + '<noscript>You need to enable JavaScript to run this app.</noscript>';
  const homepage = preservePublicPageDiscovery('index.html', legacy);
  assert.ok(homepage.startsWith(head));
  assert.match(homepage, /<noscript><main><h1>Invest in Energy Infrastructure/);
  assert.equal(preservePublicPageDiscovery('dashboard/index.html', legacy), legacy);
  const faq = preservePublicPageDiscovery('faq/index.html', '<a href="/cdn-cgi/l/email-protection">[email&#160;protected]</a>');
  assert.equal(faq, '<a href="mailto:support@gridacre.xyz">support@gridacre.xyz</a>');
});

test('only the production homepage receives updated indexing metadata', () => {
  const source = readFileSync(new URL('../public-handoff/index.html', import.meta.url), 'utf8');
  const staging = preservePublicPageDiscovery('index.html', source);
  const production = preservePublicPageDiscovery('index.html', source, { indexPublicPages: true });
  const headEnd = '</head>';
  const renderedHead = production.slice(0, production.indexOf(headEnd));
  assert.match(staging, /name="robots" content="noindex, nofollow"/);
  assert.match(renderedHead, /name="robots" content="index,follow"/);
  assert.match(renderedHead, /rel="canonical" href="https:\/\/gridacre\.xyz\/"/);
  assert.match(renderedHead, /property="og:url" content="https:\/\/gridacre\.xyz\/"/);
  assert.doesNotMatch(renderedHead, /Earn up to 14% returns/);
  const schema = JSON.parse(renderedHead.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
  assert.equal(schema.url, 'https://gridacre.xyz/');
  assert.equal(schema.logo, 'https://gridacre.xyz/branding/gridacre-wordmark-dark.png');
  assert.equal(production.slice(production.indexOf(headEnd)), staging.slice(staging.indexOf(headEnd)));
  assert.equal(preservePublicPageDiscovery('dashboard/index.html', staging, { indexPublicPages: true }), staging);
});
