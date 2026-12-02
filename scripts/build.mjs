import { productionBars } from '../netlify/lib/investor-catalog.mjs';
import referenceCatalog from '../netlify/lib/investor-catalog-data.mjs';
import { cp, mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { gzipSync } from 'node:zlib';

const root = new URL('../', import.meta.url);
const file = relative => new URL(relative, root);
const read = relative => readFile(file(relative), 'utf8');

await mkdir(file('dist/server/'), { recursive: true });
await mkdir(file('dist/public/assets/'), { recursive: true });
const media = { webp: 'image/webp', png: 'image/png', svg: 'image/svg+xml', ttf: 'font/ttf', json: 'application/json; charset=utf-8' };
const assets = {};
const externalReferenceAssets = await read('src/reference-assets.json');
const externalAssetPaths = JSON.parse(externalReferenceAssets);
for (const name of (await readdir(file('public/assets/'))).sort()) {
  if (Object.hasOwn(externalAssetPaths, '/assets/' + name)) continue;
  const mime = media[name.split('.').at(-1)];
  if (!mime) throw new Error('Unsupported asset: ' + name);
  await cp(file('public/assets/' + name), file('dist/public/assets/' + name));
  if (process.argv.includes('--netlify')) continue;
  assets['/assets/' + name] = [(await readFile(file('public/assets/' + name))).toString('base64'), mime];
}

const components = {
  home: 'home.html', portfolio: 'portfolio.html', editor: 'admin.html', stylesheet: 'style.css',
  referenceTemplate: 'reference.html', referenceStylesheet: 'reference.css', referenceScript: 'reference.js',
  globeScript: 'globe.js', builderScript: 'builder.js', publicChartsScript: 'public-charts.js',
  themeStylesheet: 'theme.css', themeEditorScript: 'theme-editor.js',
  transitionScript: 'transitions.js', pageLoaderStyles: 'page-loader.css', moneyDisplayStyles: 'money-display.css', moneyDisplayScript: 'money-display.js',
  portfolioStylesheet: 'portfolio.css', homepageScript: 'home.js', portfolioScript: 'portfolio.js', editorScript: 'admin.js'
};
const partials = Object.fromEntries(await Promise.all(['header', 'footer', 'dialog'].map(async name => [name, await read('src/' + name + '.html')])));
const declarations = await Promise.all(Object.entries(components).map(async ([name, path]) => {
  const source = (await read('src/' + path)).replace(/\{\{>(\w+)\}\}/g, (_, partial) => {
    if (!Object.hasOwn(partials, partial)) throw new Error('Unknown template partial ' + partial);
    return partials[partial];
  });
  return 'const ' + name + ' = ' + JSON.stringify(source) + ';';
}));
const worker = await read('src/worker.js');
await writeFile(file('dist/server/index.js'), [
  await read('src/content.js'),
  ...declarations,
  'const externalReferenceAssets = ' + externalReferenceAssets + ';',
  'const referencePortfolioData = ' + await read('src/reference-portfolios.json') + ';',
  'const referenceDataEncoded = ' + JSON.stringify(gzipSync(await read('src/reference-data.json'), { level: 9 }).toString('base64')) + ';',
  'const referenceImpactData = ' + JSON.stringify(referenceCatalog.publicImpact) + ';',
  'const referenceImpactChart = ' + JSON.stringify(productionBars(referenceCatalog.publicImpact.monthly)) + ';',
  await read('src/reference-routes.js'),
  await read('src/reference-faq.js'),
  await read('src/theme.js'),
  await read('src/admin-shell.js'),
  'const assets = ' + JSON.stringify(assets) + ';',
  worker.replace(/^import .+\n/gm, '')
].join('\n'));
for (const path of Object.values(components).filter(path => /\.(js|css)$/.test(path))) {
  await cp(file('src/' + path), file('dist/public/' + path));
}
await cp(file('src/investor-dashboard.css'), file('dist/public/investor-dashboard.css'));
await Promise.all(['investor-navigation.css', 'investor-navigation.js', 'investor-dashboard.js', 'investor-light-dashboard.css', 'investor-light-dashboard.js', 'investor-crypto.js', 'investor-magic.js'].map(name =>
  cp(file('src/' + name), file('dist/public/' + name))));
