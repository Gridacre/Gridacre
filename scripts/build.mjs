import { corePortfolios, investmentAllocationPaths, investmentBlendedTarget } from '../src/builder.js';
import { renderSiteIcons } from '../src/site-icons.js';
import { productionBars } from '../netlify/lib/investor-catalog.mjs';
import referenceCatalog from '../netlify/lib/investor-catalog-data.mjs';
import { dashboardRedirects } from '../netlify/lib/dashboard-paths.mjs';
import { canIndexPublicPages, preservePublicPageDiscovery, publicGuides, renderGuide, robotsTxt, sitemapXml, updateHomepageMetadataInBundle } from './public-discovery.mjs';
import { cp, mkdir, readFile, readdir, rename, rm, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { gzipSync } from 'node:zlib';

const root = new URL('../', import.meta.url);
const file = relative => new URL(relative, root);
const read = relative => readFile(file(relative), 'utf8');
const netlify = process.argv.includes('--netlify');
const indexPublicPages = netlify && canIndexPublicPages(process.env.CONTEXT, process.env.URL);
const maintenanceMode = netlify && process.env.GRIDACRE_MAINTENANCE_MODE === 'true';
const digest = bytes => createHash('sha256').update(bytes).digest('hex').slice(0, 20);

await mkdir(file('dist/server/'), { recursive: true });
await mkdir(file('dist/public/assets/'), { recursive: true });
const retiredHandoffDirectories = new Set(['quarterly-webinars', '2024-q3-investor-webinar-recap', 'films']);
for (const directory of retiredHandoffDirectories) {
  await rm(file('dist/public/' + directory), { recursive: true, force: true });
}
await cp(file('public-handoff/'), file('dist/public/'), {
  recursive: true,
  filter: path => !retiredHandoffDirectories.has(path.split('/').at(-1))
});
// The handoff HTML references the original hashed bundle name. Re-fingerprint the
// locally patched entry so browsers fetch the updated loader after a deployment.
const handoffEntry = 'index_143a2918edc47b158957.js';
const handoffEntryPath = file('dist/public/' + handoffEntry);
const homepageOfferings = '(0,R.jsx)(me,{fallback:(0,R.jsx)("div",{}),children:(0,R.jsx)(u.Ay,{container:!0,justifyContent:"center",style:{background:L.palette.white.main,paddingTop:z?"1rem":"3rem"}';
const originalHandoffEntry = await readFile(handoffEntryPath, 'utf8');
if (!originalHandoffEntry.includes(homepageOfferings)) throw new Error('Cannot find the homepage offerings section');
let handoffSource = originalHandoffEntry.replace(homepageOfferings, 'location.pathname!=="/"&&' + homepageOfferings);
if (indexPublicPages) handoffSource = updateHomepageMetadataInBundle(handoffSource);
await writeFile(handoffEntryPath, handoffSource);
const handoffEntryHash = digest(handoffSource).slice(0, 16);
const versionedHandoffEntry = 'index_gridacre_' + handoffEntryHash + '.js';
await rename(handoffEntryPath, file('dist/public/' + versionedHandoffEntry));
// Fingerprint locally changed webpack chunks and the runtime that points to them.
const patchedChunks = {
  9863: 'd31cd54d50e44795c5ae',
  8358: 'bf1d5653bc72ffc67aee',
  77: '774c0cfde83f1f809574',
  2707: '98d64d6ec5f6bcdc80c1',
  3794: 'ca4fd8ddac8a69a552f2',
  7942: 'f7ecdc596c9603ec0ac5',
  4674: '9d6faf92790cfe2cc708',
  5545: 'e25e8bff04999e0af482',
  7060: '47b6cef02cd8037faf69',
  9934: 'a1e767ed39dbd433638a',
  8253: 'c39a068fd6972d9f3444',
  8353: '0dbb1c1b3ca1334d5099',
  8936: '9de14bbc743cab963e06',
  9776: '3896115afa27e1b5642b'
};
const handoffRuntime = 'runtime_dfb5fe8b56dadbd6759b.js';
let runtime = await read('dist/public/' + handoffRuntime);
for (const [id, hash] of Object.entries(patchedChunks)) {
  const prefix = 'dist/public/' + id + '.' + id + '.';
  const chunk = prefix + hash + '.js';
  // Keep the Index builder on public Investments. Only the authenticated
  // editor iframe still needs the original portfolio editing controls.
  if (['9934','7060','9863'].includes(id)) {
    const source = await read(chunk);
    const editor = '(window.parent!==window&&new URLSearchParams(location.search).get("gridacre-edit")==="1")';
    const anchor = {
      9934: '(0,C.jsxs)("section",{className:"".concat(d.section," ").concat(d.portfoliosSection)',
      7060: 'const ee=J}',
      9863: '(0,L.jsx)("section",{id:"explore",className:a.constrained,ref:ne,'
    }[id];
    if (source.split(anchor).length !== 2) throw Error('Public portfolio section changed in ' + chunk);
    const replacement = id === '7060' ? 'const ee=' + editor + '?J:()=>null}' : editor + '&&' + anchor;
    await writeFile(file(chunk),source.replace(anchor,replacement));
  }
  if (id === '8358') {
    // Suppress only the energy landing page instance of this shared section.
    const source = await read(chunk);
    const signature = ',(0,j.jsx)(o.Ay,{container:!0,justifyContent:"center",className:t.sectionPadding,children:(0,j.jsx)(o.Ay,S(S({item:!0},M),{},{style:{maxWidth:h.A.custom.maxContentWidth},children:(0,j.jsx)(n.Suspense,{fallback:(0,j.jsx)("div",{}),children:(0,j.jsx)(T,{hideDivider:!0})})}))})';
    if (!source.includes(signature)) throw Error('Energy offerings section changed');
    await writeFile(file(chunk),source.replace(signature,''));
  }
  if (id === '4674'  || id === '8253') {
    const source = await read(chunk);
    const clean = source.replace(/return this\.state\.webglNotSupported\?.{1,350}?"Map unavailable".{1,160}?\):\(0,/, 'return this.state.webglNotSupported?null:(0,');
    if (clean === source) throw new Error('Map placeholder changed in ' + chunk);
    await writeFile(file(chunk), clean);
  }
  const versionedHash = digest(await readFile(file(chunk)));
  await rename(file(chunk), file(prefix + versionedHash + '.js'));
  runtime = runtime.replace(id + ':"' + hash + '"', id + ':"' + versionedHash + '"');
}
const versionedRuntime = 'runtime_' + digest(runtime) + '.js';
await writeFile(file('dist/public/' + versionedRuntime), runtime);
await rm(file('dist/public/' + handoffRuntime));
const navigationHead = '<link rel="stylesheet" href="/page-loader.css?v=logo-only"><script src="/transitions.js?v=route-motion"></script>';
const handoffPages = (await readdir(file('public-handoff/'), { recursive: true }))
  .filter(path => path.endsWith('.html') && !retiredHandoffDirectories.has(path.split('/')[0]));
await Promise.all(handoffPages.map(async path => {
  const html = await read('dist/public/' + path);
  let updated = html.replaceAll(handoffEntry, versionedHandoffEntry).replaceAll(handoffRuntime, versionedRuntime);
  updated = updated.replace('</head>', navigationHead + '</head>').replace('src="/private-site.js"', 'src="/private-site.js?v=route-motion"');
  updated = preservePublicPageDiscovery(path, updated, { indexPublicPages });
  // The navigation can mount before the article loads. Keep the static
  // content and its anchors until the client has rendered an article title.
  if (updated.includes('id="article-post-static-fallback"')) {
    updated = updated.replace('if (root.childElementCount > 0) {', "if (root.querySelector('main h1')) {");
  }
  if (updated !== html) await writeFile(file('dist/public/' + path), updated);
}));
// Keep large captured query results off pages that never request them.
const publicFixtureRows = JSON.parse(await read('public-handoff/public-data.json'));
const homepagePortfolioData = publicFixtureRows.find(({ response }) =>
  response?.data?.getBlendedProduct && Array.isArray(response.data.allHomePagePortfolios))?.response.data;
if (!homepagePortfolioData) throw new Error('Missing homepage portfolio catalog');
await writeFile(file('dist/server/open-portfolios.js'), 'export default ' + JSON.stringify({
  portfolios: homepagePortfolioData.allHomePagePortfolios,
  indexYield: homepagePortfolioData.getBlendedProduct.projectedCOCYield
}) + ';\n');

const fixturesByOperation = new Map();
for (const row of publicFixtureRows) {
  const name = /^\s*query\s+([_A-Za-z]\w*)/.exec(row.query)?.[1] || 'anonymous';
  if (!fixturesByOperation.has(name)) fixturesByOperation.set(name, []);
  fixturesByOperation.get(name).push(row);
}
await mkdir(file('dist/public/public-queries/'), { recursive: true });
await Promise.all([...fixturesByOperation].map(([name, rows]) =>
  writeFile(file('dist/public/public-queries/' + name + '.json'), JSON.stringify(rows))));
const handoffSupport = await read('dist/public/private-site.js');
await writeFile(file('dist/public/private-site.js'), handoffSupport.replace(
  'const fixtureNames = null;', 'const fixtureNames = new Set(' + JSON.stringify([...fixturesByOperation.keys()]) + ');'
));
await writeFile(file('dist/public/public-portfolio-returns.json'), JSON.stringify(Object.fromEntries(
  (publicFixtureRows.find(row => row.response?.data?.allPublicNonClosedPortfolios)?.response.data.allPublicNonClosedPortfolios ?? [])
    .map(({ id, realizedIRR }) => [id, realizedIRR])
)));
await writeFile(file('dist/public/_headers'), `/${versionedHandoffEntry}
  Cache-Control: public, max-age=31536000, immutable
/assets/*
  Cache-Control: public, max-age=3600
/public-queries/*
  Cache-Control: public, max-age=3600
`);
await cp(file('public/support/'), file('dist/public/support/'), { recursive: true });
await cp(file('public/dashboard-design/'), file('dist/public/dashboard-design/'), { recursive: true });
await cp(file('public/seo-guide.css'), file('dist/public/seo-guide.css'));
await Promise.all(publicGuides.map(async guide => {
  const path = file('dist/public' + guide.path);
  await mkdir(path, { recursive: true });
  await writeFile(new URL('index.html', path), renderGuide(guide, { preview: !indexPublicPages }).replace('</head>', navigationHead + '</head>'));
}));
if (netlify) {
  if (indexPublicPages) {
    await writeFile(file('dist/public/robots.txt'), robotsTxt);
    await writeFile(file('dist/public/sitemap.xml'), sitemapXml);
  } else {
    await rm(file('dist/public/robots.txt'), { force: true });
    await rm(file('dist/public/sitemap.xml'), { force: true });
  }
  await writeFile(file('dist/public/_redirects'), [...dashboardRedirects]
    .map(([from, to]) => `${from} ${to} 302!`).join('\n') + '\n');
}
const media = { webp: 'image/webp', png: 'image/png', svg: 'image/svg+xml', ttf: 'font/ttf', json: 'application/json; charset=utf-8' };
const assets = {};
const externalReferenceAssets = await read('src/reference-assets.json');
const externalAssetPaths = JSON.parse(externalReferenceAssets);
for (const name of (await readdir(file('public/assets/'))).sort()) {
  if (Object.hasOwn(externalAssetPaths, '/assets/' + name)) continue;
  const mime = media[name.split('.').at(-1)];
  if (!mime) throw new Error('Unsupported asset: ' + name);
  await cp(file('public/assets/' + name), file('dist/public/assets/' + name));
  if (netlify) continue;
  assets['/assets/' + name] = [(await readFile(file('public/assets/' + name))).toString('base64'), mime];
}

const components = {
  home: 'home.html', portfolio: 'portfolio.html', editor: 'admin.html', visualEditor: 'visual-editor.html', stylesheet: 'style.css',
  referenceTemplate: 'reference.html', referenceStylesheet: 'reference.css', referenceScript: 'reference.js',
  globeScript: 'globe.js', builderScript: 'builder.js', publicChartsScript: 'public-charts.js',
  themeStylesheet: 'theme.css', themeEditorScript: 'theme-editor.js',
  transitionScript: 'transitions.js', pageLoaderStyles: 'page-loader.css', moneyDisplayStyles: 'money-display.css', moneyDisplayScript: 'money-display.js',
  portfolioStylesheet: 'portfolio.css', homepageScript: 'home.js', siteIconScript: 'site-icons.js', portfolioScript: 'portfolio.js', editorScript: 'admin.js'
};
const partials = Object.fromEntries(await Promise.all(['header', 'footer', 'dialog'].map(async name => [name, await read('src/' + name + '.html')])));
const declarations = await Promise.all(Object.entries(components).map(async ([name, path]) => {
  const source = (await read('src/' + path)).replace(/\{\{>(\w+)\}\}/g, (_, partial) => {
    if (!Object.hasOwn(partials, partial)) throw new Error('Unknown template partial ' + partial);
    return partials[partial];
  });
  return 'const ' + name + ' = ' + JSON.stringify(renderSiteIcons(source)) + ';';
}));
const worker = await read('src/worker.js');
const portfolioData = JSON.parse(await read('src/reference-portfolios.json'));
const investmentPortfolioColors = { 9: 'africa', 5: 'brazil', 48: 'latam', 7: 'us' };
const investmentPositions = portfolioData.index.positions;
const investmentWeights = investmentPositions.map(position => position.weight);
const investmentRanges = investmentPositions.map(position =>
  corePortfolios.find(portfolio => portfolio.color === investmentPortfolioColors[position.id])?.range);
const investmentInitial = {
  paths: investmentAllocationPaths(investmentWeights),
  target: investmentBlendedTarget(investmentWeights, investmentRanges)
};
const impactProjects = referenceCatalog.portfolios.flatMap(portfolio => portfolio.assets)
  .filter(project => project.monthly?.length && Number.isFinite(project.latitude) && Number.isFinite(project.longitude));
const uniqueImpactProjects = [...new Map(impactProjects.map(project => [project.id, project])).values()];
const portfolioRoutes = { 'community-solar-brazil': 5, 'solar-usa': 7, 'solarize-africa': 9, 'latam-energy': 48 };
const { total, annual, operating, reporting, updatedThrough, monthly } = referenceCatalog.publicImpact;
const productionMonths = months => months.map(([month, mwh]) => ({ month, mwh }));
const referenceProduction = {
  generatedMWh: total,
  trailingTwelveMonthMWh: annual,
  operatingProjectCount: operating,
  reportingProjectCount: reporting,
  reportingCoveragePercent: operating ? reporting * 100 / operating : 0,
  reportingWindowDays: 30,
  countryCount: new Set(uniqueImpactProjects.map(project => project.country)).size,
  updatedThrough,
  monthlyProduction: productionMonths(monthly),
  projectProduction: uniqueImpactProjects.map(project => {
    const portfolio = referenceCatalog.portfolios.find(item => item.assets.some(asset => asset.id === project.id));
    return {
      id: project.id, name: project.name, country: project.country, latitude: project.latitude, longitude: project.longitude,
      systemSizeAC: null, systemSizeDC: null, imagePublicId: null, imageUrl: null, imageLargeUrl: null,
      portfolioId: portfolioRoutes[portfolio?.id] ?? null, portfolioName: portfolio?.title ?? null,
      generatedMWh: project.generated, trailingTwelveMonthMWh: project.monthly.slice(-12).reduce((sum, [, mwh]) => sum + mwh, 0),
      updatedThrough: project.updatedThrough, monthlyProduction: productionMonths(project.monthly)
    };
  })
};
await writeFile(file('dist/public/reference-production.json'), JSON.stringify(referenceProduction));

await writeFile(file('dist/server/index.js'), [
  await read('src/content.js'),
  ...declarations,
  'const externalReferenceAssets = ' + externalReferenceAssets + ';',
  'const referencePortfolioData = ' + JSON.stringify(portfolioData) + ';',
  'const investmentInitial = ' + JSON.stringify(investmentInitial) + ';',
  'const referenceDataEncoded = ' + JSON.stringify(gzipSync(await read('src/reference-data.json'), { level: 9 }).toString('base64')) + ';',
  'const referenceImpactData = ' + JSON.stringify(referenceCatalog.publicImpact) + ';',
  'const referenceImpactChart = ' + JSON.stringify(productionBars(referenceCatalog.publicImpact.monthly)) + ';',
  await read('src/site-icons.js'),
  'const referenceFeatures = ' + await read('src/reference-feature-data.json') + ';',
  'const referenceImpactProjects = ' + JSON.stringify(uniqueImpactProjects) + ';',
  'const referenceImpactMarkets = ' + new Set(uniqueImpactProjects.map(project => project.country)).size + ';',
  await read('src/reference-routes.js'),
  await read('src/reference-features.js'),
  await read('src/reference-faq.js'),
  await read('src/theme.js'),
  await read('src/admin-shell.js'),
  await read('src/portfolio-editor-settings.js'),
  'const assets = ' + JSON.stringify(assets) + ';',
  worker.replace(/^import .+\n/gm, '')
].join('\n'));
for (const path of Object.values(components).filter(path => /\.(js|css)$/.test(path))) {
  await cp(file('src/' + path), file('dist/public/' + path));
}
await cp(file('src/investor-dashboard.css'), file('dist/public/investor-dashboard.css'));
await Promise.all(['investor-navigation.css', 'investor-navigation.js', 'investor-dashboard.js', 'investor-light-dashboard.css', 'investor-light-dashboard.js', 'dividend-preferences.js', 'investor-crypto.js', 'investor-magic.js'].map(name =>
  cp(file('src/' + name), file('dist/public/' + name))));

// Inline the logo so these pages can render independently of app assets and data.
const statusTemplate = await read('src/status-page.html');
const statusLogo = 'data:image/webp;base64,' + (await readFile(file('public/assets/gridacre-wordmark-dark.webp'))).toString('base64');
const statusPage = values => statusTemplate.replace(/\{\{(\w+)\}\}/g, (_, key) => ({ ...values, logo: statusLogo })[key]);
const notFoundPage = statusPage({
  status: 'Error 404', title: 'Page not found', message: 'The page may have moved, or the address may be incorrect.',
  target: '/', action: 'Back to homepage'
});
const unavailablePage = statusPage({
  status: 'Temporarily unavailable', title: 'We’ll be back soon',
  message: 'We’re working to get Gridacre back online. Thank you for your patience.',
  target: '', action: 'Try again'
});
if (maintenanceMode) {
  await rm(file('dist/public/'), { recursive: true, force: true });
  await mkdir(file('dist/public/'), { recursive: true });
}
await Promise.all([
  writeFile(file('dist/public/404.html'), notFoundPage),
  writeFile(file('dist/public/maintenance.html'), unavailablePage),
  writeFile(file('dist/server/status-pages.js'), `export const maintenanceMode = ${maintenanceMode};\nexport const notFoundPage = ${JSON.stringify(notFoundPage)};\nexport const unavailablePage = ${JSON.stringify(unavailablePage)};\n`)
]);
