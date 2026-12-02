import { renderAdminNavigation } from './admin-shell.js';
import { groups, defaults } from './content.js';
import { home, portfolio, editor, referenceTemplate, referenceStylesheet, referenceScript, globeScript, builderScript, publicChartsScript, externalReferenceAssets, transitionScript, stylesheet, portfolioStylesheet, homepageScript, portfolioScript, editorScript, themeStylesheet, themeEditorScript, assets } from './compiled.js';

const secured = {
  'content-security-policy': "default-src 'self'; img-src 'self' data: https://res.cloudinary.com https://www.energea.com; style-src 'self'; script-src 'self'; font-src 'self' https://www.energea.com; frame-src 'self'; media-src 'self' https://res.cloudinary.com; base-uri 'none'; form-action 'self'; frame-ancestors 'self'",
  'x-content-type-options': 'nosniff',
  'referrer-policy': 'same-origin'
};

function respond(body, type, status = 200, extra = {}) {
  return new Response(body, { status, headers: { ...secured, 'content-type': type, ...extra } });
}

function json(value, status = 200) {
  return respond(JSON.stringify(value), 'application/json; charset=utf-8', status, { 'cache-control': 'no-store' });
}

async function getContent(db) {
  const row = await db.read();
  const stored = row ? JSON.parse(row.payload) : {};
  const { theme, ...content } = stored;
  if (content.footerNote === 'Gridacre is a portfolio demonstration. The projects and figures illustrate the design. The site does not accept investments or create accounts.') {
    content.footerNote = defaults.footerNote;
  }
  if (content.navAccount === 'Create Account') content.navAccount = defaults.navAccount;
  return { content: { ...defaults, ...content }, theme: validateTheme(theme) || themeDefaults(), revision: row?.revision ?? 0 };
}

function validate(content) {
  if (!content || typeof content !== 'object') return null;
  const result = {};
  for (const key of Object.keys(defaults)) {
    const value = content[key];
    if (typeof value !== 'string') return null;
    if (key === 'logo') {
      if (value && (value.length > 550000 || !/^data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(value))) return null;
    } else if (!value.trim() || value.length > 600) return null;
    result[key] = value.trim();
  }
  return result;
}

const pages = { '/': home, '/investment/9': portfolio };

function renderPage(template, content) {
  const titleEnd = content.iraTitle.lastIndexOf(' ');
  const values = {
    iraLead: titleEnd < 0 ? content.iraTitle : content.iraTitle.slice(0, titleEnd),
    iraAccent: titleEnd < 0 ? '' : content.iraTitle.slice(titleEnd + 1),
    ...content,
    lightLogo: content.logo || '/assets/gridacre-wordmark-light.webp',
    darkLogo: content.logo || '/assets/gridacre-wordmark-dark.webp'
  };
  return template.replace(/\{\{(\w+)\}\}/g, (_, key) => String(values[key] ?? '').replace(/[&<>"']/g, character => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[character]));
}

async function buildPage(path, content, theme, { signedIn, preview } = {}) {
  const template = Object.hasOwn(pages, path) ? pages[path] : null;
  if (template) {
    const html = renderPage(template, content).replace('<!-- COMPARISON TABLE -->', () =>
      renderComparison(theme, content, content.logo || '/assets/gridacre-wordmark-dark.webp'));
    return { html: applyTheme(html, theme.pages[path]), usesInlineStyles: false };
  }
  if (path === '/site-map' || !path.startsWith('/assets/') && !path.startsWith('/api/')) {
    const reference = path === '/account/dividend-reinvestment' && signedIn
      ? { title: 'Dividend Reinvestment', html: renderDividendReinvestment(preview), css: '' }
      : await getReferencePage(path, content.logo, content.brand);
    if (reference) {
      const html = renderPage(referenceTemplate, { ...content, referenceTitle: reference.title, referencePath: path })
        .replace('/* REFERENCE STYLES */', () => reference.css)
        .replace('<!-- REFERENCE BODY -->', () => reference.html);
      return { html: applyTheme(html, theme.pages[path]), usesInlineStyles: true };
    }
  }
  return null;
}

function addInvestorLinks(html, signedIn, navigation, signup) {
  const linked = html.replace(investorLoginMarkup,
    (_, classes, label) => '<a class="' + classes + '" href="/dashboard">' + (signedIn ? 'My Dashboard' : label) + '</a>')
    .replace(/<!-- INVESTOR CTA -->(.*?)<!-- \/INVESTOR CTA -->/g,
      (_, original) => signedIn ? '<a class="cta green" href="/dashboard">My Dashboard <i>→</i></a>' : original);
  const accountLinks = signedIn || signup ? linked.replace(
    /href="\/get-started" data-investor-account>[^<]*<\/a>/g,
    signedIn ? 'href="/dashboard">My Dashboard</a>' : 'href="/investor/signup">Create Account</a>'
  ) : linked;
  if (!signedIn || !navigation) return accountLinks;
  return accountLinks.replace('<header class="topbar"', '<header data-investor-header class="topbar"')
    .replace('<!-- INVESTOR CONTROLS -->', () => navigation.controls)
    .replace('<!-- INVESTOR OVERLAYS -->', () => navigation.overlays + (navigation.chat || ''))
    .replace('</head>', '<link rel="stylesheet" href="/investor-navigation.css"><script src="/investor-navigation.js" defer></script></head>');
}

const investorLoginMarkup = /<!-- INVESTOR LOGIN --><button class="([^"]+)" data-modal="login">([^<]*)<\/button><!-- \/INVESTOR LOGIN -->/g;

const moneyDisplayAssets = '<link rel="stylesheet" href="/money-display.css"><script src="/money-display.js" defer></script>';

const sources = {
  '/money-display.css': [moneyDisplayStyles, 'text/css; charset=utf-8'],
  '/money-display.js': [moneyDisplayScript, 'text/javascript; charset=utf-8'],
  '/theme.css': [themeStylesheet, 'text/css; charset=utf-8'],
  '/theme-editor.js': [themeEditorScript, 'text/javascript; charset=utf-8'],
  '/globe.js': [globeScript, 'text/javascript; charset=utf-8'],
  '/builder.js': [builderScript, 'text/javascript; charset=utf-8'],
  '/public-charts.js': [publicChartsScript, 'text/javascript; charset=utf-8'],
  '/reference.css': [referenceStylesheet, 'text/css; charset=utf-8'],
  '/reference.js': [referenceScript, 'text/javascript; charset=utf-8'],
  '/page-loader.css': [pageLoaderStyles, 'text/css; charset=utf-8'],
  '/transitions.js': [transitionScript, 'text/javascript; charset=utf-8'],
  '/admin': [editor, 'text/html; charset=utf-8'],
  '/style.css': [stylesheet, 'text/css; charset=utf-8'],
  '/portfolio.css': [portfolioStylesheet, 'text/css; charset=utf-8'],
  '/portfolio.js': [portfolioScript, 'text/javascript; charset=utf-8'],
  '/home.js': [homepageScript, 'text/javascript; charset=utf-8'],
  '/admin.js': [editorScript, 'text/javascript; charset=utf-8']
};

export { fileSignature, filePattern, imageTypes, imageLimit, pdfLimit, publicFilename, mediaPrefix, isEditorPath };

function isEditorPath(path) {
  return path === '/admin' || path === '/api/editor' || path === '/api/preview' || path.startsWith('/api/theme/');
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname.replace(/\/$/, '') || '/';
    if (isEditorPath(path) && !env.editorAuthorized) return respond('Sign in to access the editor.', 'text/plain; charset=utf-8', 403);
    try {
      if (path === '/api/content' && request.method === 'GET') {
        const { content } = await getContent(env.contentStore);
        return json(content);
      }
      if (path === '/api/editor' && request.method === 'GET') {
        return json({ ...(await getContent(env.contentStore)), groups, defaults });
      }
      if (path === '/api/theme/pages' && request.method === 'GET') {
        const { routes } = await getReferenceData();
        return json(Object.entries(routes).filter(([value]) => !retiredPages.has(value)).map(([value, entry]) => ({ value, label: value === '/' ? 'Homepage' : entry.title })));
      }
      if (path === '/api/theme/slots' && request.method === 'GET') {
        const route = url.searchParams.get('page') || '/';
        const page = await buildPage(route, defaults, themeDefaults());
        if (!page) return json({ error: 'Page not found.' }, 404);
        const slots = new Map();
        const addSlot = item => { if (!slots.has(item.key)) slots.set(item.key, item); };
        transformThemeMedia(page.html, {}, addSlot);
        transformThemeCopy(page.html, {}, addSlot);
        return json([...slots.values()]);
      }
      if (path === '/api/theme/media' && request.method === 'GET') return listMedia(env.BUCKET, url.searchParams.get('cursor'));
      if (path === '/api/theme/media' && request.method === 'POST') {
        if (request.headers.get('origin') !== url.origin) return json({ error: 'Open the editor on this site to upload files.' }, 403);
        return uploadMedia(request, env.BUCKET);
      }
      if ((path === '/api/editor' && request.method === 'PUT') || (path === '/api/preview' && request.method === 'POST')) {
        if (request.headers.get('origin') !== url.origin || !request.headers.get('content-type')?.startsWith('application/json')) {
          return json({ error: 'Open the editor on this site to save changes.' }, 403);
        }
        const body = await request.text();
        if (body.length > 600000) return json({ error: 'The content exceeds the upload limit.' }, 413);
        let data;
        try { data = JSON.parse(body); } catch { return json({ error: 'Invalid JSON.' }, 400); }
        const content = validate(data?.content);
        const stored = await getContent(env.contentStore);
        const theme = data?.theme === undefined ? stored.theme : validateTheme(data.theme);
        if (!content || !theme) return json({ error: 'Check the text, comparison table and media fields.' }, 400);
        if (!await validateMediaReferences(theme, stored.theme, env.BUCKET)) {
          return json({ error: 'One or more selected files are unavailable or have the wrong type.' }, 400);
        }
        if (path === '/api/preview') {
          const page = await buildPage(data?.page ?? '/', content, theme);
          if (!page) return json({ error: 'Choose a valid preview page.' }, 400);
          return respond(page.html, 'text/html; charset=utf-8', 200, { 'cache-control': 'no-store' });
        }
        const revision = data?.revision;
        if (!Number.isSafeInteger(revision) || revision < 0) {
          return json({ error: 'Check the copy fields and upload a PNG, JPEG, or WebP logo under 400 KB.' }, 400);
        }
        const payload = JSON.stringify({ ...content, theme });
        if (!await env.contentStore.save(payload, revision)) return json({ error: 'This page changed in another tab. Reload the editor before saving again.' }, 409);
        return json({ content, theme, revision: revision + 1 });
      }
      if (request.method !== 'GET' && request.method !== 'HEAD') return json({ error: 'Method not allowed.' }, 405);
      if (retiredPages.has(path)) {
        const destination = investorEntryPaths.has(path) ? (env.investorPortal ? (env.investorSignup && !env.investorSignedIn ? '/investor/signup' : '/dashboard') : '/investments') : '/';
        return new Response(null, { status: 302, headers: { location: destination, 'cache-control': 'no-store' } });
      }
      const file = filePattern.exec(path);
      if (file) return serveMedia(request, env.BUCKET, file[1]);
      if (Object.hasOwn(sources, path)) {
        const [source, mime] = sources[path];
        const body = path === '/admin' && env.directUploads
          ? source.replace('<!-- HOST SETTINGS -->', '<meta name="gridacre-upload" content="direct">')
            .replace('<body class="editor theme-editor">', '<body class="editor theme-editor crm-shell crm-site-editor">' + renderAdminNavigation('editor'))
            .replace('<!-- EDITOR SESSION -->', '<form class="crm-mobile-signout" action="/admin/logout" method="post"><button class="text-link">Sign out</button></form>')
          : source;
        const extra = path === '/admin'
          ? { 'content-security-policy': secured['content-security-policy'].replace("style-src 'self'", "style-src 'self' 'unsafe-inline'") }
          : undefined;
        return respond(request.method === 'HEAD' ? null : body, mime, 200, path === '/admin' ? { ...extra, 'cache-control': 'no-store' } : extra);
      }
      if (Object.hasOwn(externalReferenceAssets, path)) {
        return new Response(null, { status: 302, headers: { location: externalReferenceAssets[path], 'cache-control': 'public, max-age=3600' } });
      }
      if (!path.startsWith('/assets/') && !path.startsWith('/api/')) {
        const brandedPath = path.replace(/energea/gi, 'gridacre');
        const { content, theme } = await getContent(env.contentStore);
        const page = await buildPage(brandedPath, content, theme, { signedIn: env.investorSignedIn, preview: env.investorPreview });
        if (page) {
          if (brandedPath !== path) {
            url.pathname = brandedPath;
            return Response.redirect(url, 308);
          }
          const headers = { 'cache-control': 'no-store' };
          if (page.usesInlineStyles) headers['content-security-policy'] = secured['content-security-policy'].replace("style-src 'self'", "style-src 'self' 'unsafe-inline'");
          const html = env.investorPortal ? addInvestorLinks(page.html, env.investorSignedIn, env.investorNavigation, env.investorSignup) : page.html.replace(investorLoginMarkup, '');
          return respond(request.method === 'HEAD' ? null : html.replace('</head>', moneyDisplayAssets + '</head>'), 'text/html; charset=utf-8', 200, headers);
        }
      }
      if (Object.hasOwn(assets, path)) {
        const [encoded, mime] = assets[path];
        return respond(request.method === 'HEAD' ? null : Uint8Array.from(atob(encoded), byte => byte.charCodeAt(0)), mime, 200, { 'cache-control': 'public, max-age=86400' });
      }
      return respond('Page not found.', 'text/plain; charset=utf-8', 404);
    } catch (error) {
      console.error('Gridacre content request failed:', error?.code || error?.status || error?.name || 'unknown');
      return json({ error: 'Unable to read or save site content.' }, 500);
    }
  }
};
