import { cp, mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import worker from '../dist/server/index.js';
import { investorChat, investorControls, investorOverlays, publicPreviewSite } from '../netlify/lib/investor-navigation.mjs';

const output = resolve(process.argv[2] || 'dist/mobile-reference');
const routes = new Map(Object.entries({
  '/': '/mobile-reference.html',
  '/investments': '/mobile-reference-investments.html',
  '/performance': '/mobile-reference-performance.html',
  '/referral-program': '/mobile-reference-referrals.html',
  '/energy-infrastructure-investing': '/mobile-reference-energy.html',
  '/annual-report': '/mobile-reference-annual-reports.html',
  '/account/dividend-reinvestment': '/mobile-reference-reinvestment.html',
  '/dashboard': '/dashboard-phone.html',
  '/dashboard/deposits': '/dashboard-deposits.html',
  '/dashboard/wallet': '/dashboard-wallet.html'
}));
const environment = {
  contentStore: { read: async () => null },
  investorPortal: true,
  investorSignedIn: true,
  investorPreview: true,
  investorNavigation: {
    controls: investorControls,
    overlays: investorOverlays({ preview: true, site: '', dashboard: '/dashboard', walletPage: '/dashboard/wallet', logo: '/assets/gridacre-wordmark-light.webp' }),
    chat: investorChat
  }
};
const externalAssets = JSON.parse(await readFile(new URL('../src/reference-assets.json', import.meta.url), 'utf8'));
function resolveLinks(html) {
  const links = html.replace(/\bhref="(\/[^"?#]*)([^"]*)"/g, (attribute, path, suffix) => {
    if (attribute === 'href="/"') return attribute;
    if (routes.has(path)) return 'href="' + routes.get(path) + suffix + '"';
    if (/^\/(assets\/|mobile-reference|dashboard-[\w-]+\.html|[\w-]+\.css)/.test(path)) return attribute;
    return 'href="' + publicPreviewSite + path + suffix + '"';
  });
  return links
    .replace(/\/assets\/[\w.-]+(?=[\s"'()<>])/g, path =>
      externalAssets[path]?.replaceAll('&', '&amp;') || path)
    .replace(/href="\/"(?! data-preview-logout)/g, 'href="/mobile-reference.html"');
}
await mkdir(output, { recursive: true });
await cp(new URL('../dist/public/', import.meta.url), output, { recursive: true });
const styles = ['style.css', 'theme.css', 'reference.css', 'portfolio.css'];
await Promise.all(styles.map(async name => {
  const path = resolve(output, name);
  const css = await readFile(path, 'utf8');
  await writeFile(path, css.replace(/\/assets\/[\w.-]+/g, path => externalAssets[path] || path));
}));
for (const [path, filename] of routes) {
  if (path.startsWith('/dashboard')) continue;
  const response = await worker.fetch(new Request('https://preview.invalid' + path), environment);
  if (!response.ok) throw new Error('Preview build failed for ' + path + ' (' + response.status + ')');
  await writeFile(resolve(output, filename.slice(1)), resolveLinks(await response.text()));
}
